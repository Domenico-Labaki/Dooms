"""Offline Windows comparison. Run with Python 3.11+ from the repository root.

python benchmarks/axis_windows.py target/reference/gunwale.exe target/release/axis.exe --runs 10
Each launch has a new profile. Cold here means process/profile cold, not OS cache cold.
No browser debug port or foreground input needed. Only the test window receives WM_CLOSE.
"""
import argparse
import ctypes as c
from ctypes import wintypes as w
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import platform
import queue
import statistics
import subprocess
import threading
import time
import uuid
import bench
from urllib.parse import parse_qs

kernel, user, psapi = c.windll.kernel32, c.windll.user32, c.windll.psapi
kernel.CreateToolhelp32Snapshot.restype = kernel.OpenProcess.restype = w.HANDLE
kernel.CloseHandle.argtypes = [w.HANDLE]
user.SetProcessDPIAware()
pages = Path(__file__).resolve().parent / "pages"
clock = time.perf_counter
class Process(c.Structure):
    _fields_ = [
        ("size", w.DWORD), ("usage", w.DWORD), ("pid", w.DWORD), ("heap", c.c_size_t),
        ("module", w.DWORD), ("threads", w.DWORD), ("parent", w.DWORD),
        ("priority", w.LONG), ("flags", w.DWORD), ("name", w.WCHAR * 260)
    ]

class Memory(c.Structure):
    _fields_ = [("size", w.DWORD), ("faults", w.DWORD)] + [
        (k, c.c_size_t) for k in "peak working pool paged nonpool nonpaged pagefile maxfile private".split()
    ]

def snapshot(pid, births=None):
    h = w.HANDLE(kernel.CreateToolhelp32Snapshot(2, 0))
    entry = Process(c.sizeof(Process))
    children = {}
    try:
        more = kernel.Process32FirstW(h, c.byref(entry))
        while more:
            children.setdefault(entry.parent, []).append((entry.pid, entry.name))
            more = kernel.Process32NextW(h, c.byref(entry))
    finally:
        kernel.CloseHandle(h)
    ids, names, samples = [(pid, "", 0)], [], {}
    for p, name, parent_birth in ids:
        if p in samples:
            continue
        handle = w.HANDLE(kernel.OpenProcess(0x410, False, p))
        if not handle:
            raise RuntimeError(f"could not measure descendant {p}")
        try:
            m = Memory(c.sizeof(Memory))
            times = [c.c_ulonglong() for _ in range(4)]
            if not psapi.GetProcessMemoryInfo(handle, c.byref(m), m.size):
                raise RuntimeError("GetProcessMemoryInfo")
            if not kernel.GetProcessTimes(handle, *(c.byref(t) for t in times)):
                raise RuntimeError("GetProcessTimes")
            if times[0].value < parent_birth:
                continue  # PID reused after the old parent exited.
            if name:
                names.append(name.lower())
                if births is not None:
                    births.append((times[0].value - 116444736000000000) / 10000)
            for child, child_name in children.get(p, []):
                ids.append((child, child_name, times[0].value))
            samples[p] = (m.private, (times[2].value + times[3].value) / 1e7)
        finally:
            kernel.CloseHandle(handle)
    if "msedgewebview2.exe" not in names:
        raise RuntimeError("no WebView2 processes found")
    return samples, sorted(names)

def window(pid):
    result = []
    @c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
    def visit(hwnd, _):
        owner = w.DWORD()
        user.GetWindowThreadProcessId(w.HWND(hwnd), c.byref(owner))
        if owner.value == pid and user.IsWindowVisible(w.HWND(hwnd)):
            rect = w.RECT()
            user.GetWindowRect(w.HWND(hwnd), c.byref(rect))
            if rect.right - rect.left >= 400 and rect.bottom - rect.top >= 300:
                result.append(hwnd)
        return True
    user.EnumWindows(visit, 0)
    return result[0] if result else None

class FixtureServer(ThreadingHTTPServer):
    # The default listen backlog can be smaller than Chromium's parallel connections.
    request_queue_size = 128


class Local(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path, _, query = self.path.partition("?")
        args = parse_qs(query)
        def number(key, default):
            raw = args.get(key, [str(default)])[0]
            return min(int(raw), 4096) if raw.isdecimal() and len(raw)<6 else default
        time.sleep(number("delay", 0) / 1000)
        mime = {".js":"text/javascript", ".css":"text/css"}.get(Path(path).suffix,"text/html")
        if path.startswith("/img/"):
            data, mime = bench.svg_image(path, number("w",64), number("h",64)), "image/svg+xml"
        elif path.startswith(("/pagead/", "/gtag/")) or path == "/analytics.js":
            data, mime = bench.AD_SCRIPT, "text/javascript"
        elif path.startswith("/ads/"):
            data = bench.AD_FRAME
        elif path.startswith("/track/"):
            data, mime = bench.PIXEL_GIF, "image/gif"
        elif path == "/parsed.js" and self.server.many:
            # The last parser-blocking script runs after app.js. Background views can
            # suspend JavaScript timers before load callbacks get a chance to report.
            self.server.reports.put({"id": "?" + query})
            data = b""
        elif path in ("/simple.html", "/heavy.html", "/report.js", "/app.js", "/site.css"):
            data = (pages / path[1:]).read_bytes().replace(b"{PORT}", str(self.server.server_port).encode())
            if self.server.many and path == "/simple.html" and query.isdecimal():
                data = data.replace(b'/report.js',b'/parsed.js?' + query.encode("ascii"))
        else:
            self.send_error(404)
            return
        if path == "/report.js":
            data = b"""window.addEventListener('load', () => {
              const report = () => {
                const nav = performance.getEntriesByType('navigation')[0];
                const fcp = performance.getEntriesByName('first-contentful-paint')[0];
                if (!nav.loadEventEnd || (!fcp && !document.hidden && performance.now()<5000))
                  return setTimeout(report, 16);
                fetch('/report', {method:'POST', body:JSON.stringify({id: location.search,
                  load:nav.loadEventEnd, fcp:fcp?.startTime, origin:performance.timeOrigin})});
              };
              setTimeout(report, 0);
            });"""
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != "/report":
            self.send_error(404)
            return
        self.server.reports.put(json.loads(self.rfile.read(min(2048, int(self.headers['Content-Length'])))))
        self.send_response(204)
        self.end_headers()

def measure(exe, case, dest, settle, timing_only=False, phases=False):
    profile = dest / uuid.uuid4().hex
    cfg = profile / "config"
    cfg.mkdir(parents=True)
    prefs = dict(version=2, language="en", onboardingCompleted=True,
                 updates=dict(autoCheck=False,autoInstall=False),
                 adblock=dict(enabled=True,autoUpdateLists=False),
                 performance=dict(hardwareAcceleration=True,restoreTabs=True))
    (cfg / "config.json").write_text(json.dumps(prefs))
    env = dict(os.environ, MB_PROFILE_DIR=str(profile), AXIS_PROFILE_DIR=str(profile))
    count, awake = {"idle":(0,0), "simple":(1,1), "heavy":(1,1), "ten":(10,10), "saved":(50,5), "wake":(2,1)}[case]
    with FixtureServer(("127.0.0.1",0), Local) as server:
        server.reports = queue.Queue()
        server.many = awake > 1
        threading.Thread(target=server.serve_forever,daemon=True).start()
        kind = "heavy" if case == "heavy" else "simple"
        urls = [f"http://127.0.0.1:{server.server_port}/{kind}.html?{i}" for i in range(count)]
        if case == "wake":
            (cfg/"session.json").write_text(json.dumps({"tabs":[{"url":urls[1], "title":"Wake probe"}]}))
        elif count > awake:
            (cfg/"session.json").write_text(json.dumps({"tabs":[{"url":u} for u in urls[awake:]]}))
        start_utc = time.time_ns() / 1e6
        start = clock()
        proc = subprocess.Popen([exe,*urls[:min(awake,5)]],env=env)
        hwnd = None
        try:
            while not hwnd and clock()-start < 25 and proc.poll() is None:
                hwnd = window(proc.pid)
                if not hwnd:
                    time.sleep(.005)
            if not hwnd:
                raise RuntimeError(f"no browser window, exit {proc.poll()}")
            row = dict(window_ms=round(1000*(clock()-start),2),case=case,exe=exe.name)
            reports = []
            while len(reports)<awake:
                try:
                    reports.append(server.reports.get(timeout=30))
                except queue.Empty as error:
                    raise RuntimeError(f"{exe.name} {case} received {len(reports)} of {awake} page reports, exit={proc.poll()}") from error
                if awake>5 and len(reports)==5:
                    subprocess.run([exe,*urls[5:awake]],env=env,timeout=20,check=True)
            if awake == 1:
                item = reports[0]
                row.update(page_ms=item["load"], startup_to_fcp_ms=round(item["origin"]+item["fcp"]-start_utc,2))
                if phases:
                    # Read OS creation times after first paint, without instrumenting either browser.
                    births = []
                    snapshot(proc.pid, births)
                    stamps = sorted(t - start_utc for t in births)
                    row.update(engine_ms=round(stamps[0], 2), last_child_ms=round(stamps[-1], 2),
                               navigation_ms=round(item["origin"] - start_utc, 2), paint_ms=item["fcp"],
                               child_starts_ms=[round(t, 2) for t in stamps])
            row.update(loaded=len(reports), expected_tabs=count)
            if case == "wake":
                time.sleep(1.2)
                if not server.reports.empty():
                    raise RuntimeError("The saved page loaded before activation")
                cmd=["pwsh", "-NoProfile", "-File", str(Path(__file__).with_name("axis_activate.ps1")), str(hwnd)]
                invoked=int(subprocess.check_output(cmd,timeout=20).decode().strip())
                report=server.reports.get(timeout=15)
                if report["id"] != "?1" or "fcp" not in report or report["origin"] < invoked - 2:
                    raise RuntimeError("Invalid wake timing")
                row["wake_ms"]=round(report["origin"]+report["fcp"]-invoked,2)
                row["activation_to_navigation_ms"]=round(report["origin"]-invoked,2)
                row["navigation_to_paint_ms"]=round(report["fcp"],2)
                row["loaded"]=awake=2
                reports.append(report)
                time.sleep(1)
            elif not timing_only:
                time.sleep(settle)
                before,_ = snapshot(proc.pid)
                t = clock()
                time.sleep(3)
                after,names = snapshot(proc.pid)
                if set(after) != set(before):
                    raise RuntimeError("process tree changed during sampling")
                row.update(private_mib=round(sum(v[0] for v in after.values())/1048576,2),
                           cpu_pct_core=round(100*sum(after[k][1]-v[1] for k,v in before.items())/(clock()-t),3),
                           children=names)
            else:
                time.sleep(1)  # let the browser save its session, no memory sample
            if not server.reports.empty() or {r["id"] for r in reports} != {f"?{i}" for i in range(awake)}:
                raise RuntimeError("unexpected loaded pages")
        finally:
            if hwnd:
                user.PostMessageW(w.HWND(hwnd),0x10,0,0)
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.terminate()
                raise
            server.shutdown()
        session = json.loads((cfg/"session.json").read_text())
        actual = [t["url"] for t in session["tabs"]]
        if server.many and sum(t.get("title") == "Simple article" for t in session["tabs"]) != awake:
            raise RuntimeError("Saved titles do not match the loaded pages")
        if (count and sorted(actual) != sorted(urls)) or (not count and
                actual not in ([], ["gunwale://newtab"], ["axis://newtab"])):
            raise RuntimeError(f"unexpected session, saved {len(actual)} for {count} test pages")
        return row

def run():
    parser=argparse.ArgumentParser()
    parser.add_argument("binaries",nargs="+",type=Path)
    parser.add_argument("--cases",default="idle,simple,heavy,ten,saved")
    parser.add_argument("--runs",type=int,default=1)
    parser.add_argument("--settle",type=int,default=22)
    parser.add_argument("--timing-only",action="store_true",help="Page-load series without idle or memory collection")
    parser.add_argument("--phases",action="store_true",help="Record child startup, navigation and paint separately")
    args=parser.parse_args()
    if args.timing_only and not set(args.cases.split(",")) <= {"simple","heavy"}:
        parser.error("--timing-only requires --cases simple,heavy or one of these")
    dest=Path("target/measurements").resolve()/time.strftime("%Y%m%d-%H%M%S")
    dest.mkdir(parents=True)
    print(dest,flush=True)
    meta=dict(os=platform.platform(),cpu=platform.processor(),power=subprocess.check_output(
        ["powercfg","/getactivescheme"]).decode(errors="replace").strip(),
        webview=[p.name for p in (Path(os.environ["ProgramFiles(x86)"])/"Microsoft/EdgeWebView/Application").glob("[0-9]*")],
        monitor=[user.GetSystemMetrics(i) for i in (0,1)],dpi=user.GetDpiForSystem(),settle=None if args.timing_only or args.cases=="wake" else args.settle,
        hashes={e.name:hashlib.sha256(e.read_bytes()).hexdigest() for e in args.binaries},
        commit=subprocess.check_output(["git","rev-parse","HEAD"]).decode().strip(),
        filters="enabled, bundled lists, no network refresh")
    (dest/"environment.json").write_text(json.dumps(meta,indent=2))
    print(meta,flush=True)
    results=[]
    for case in args.cases.split(","):
        for n in range(args.runs):
            # A disappearing child invalidates the whole pair. Retry both, preserving order.
            for attempt in range(3):
                try:
                    pair=[measure(exe.resolve(),case,dest,args.settle,args.timing_only,args.phases)
                          for exe in args.binaries[::(-1 if n%2 else 1)]]
                    break
                except RuntimeError as error:
                    if attempt == 2 or not str(error).startswith(("could not measure descendant", "process tree changed")):
                        raise
                    print("Discarding incomplete pair",case,n,str(error),flush=True)
            for row in pair:
                with (dest/"samples.jsonl").open("a") as f:
                    print(json.dumps(dict(row,run=n)),file=f)
                print(case,n,{k:v for k,v in row.items() if k!="children"},flush=True)
                results.append(row)
    for exe in args.binaries:
        for case in args.cases.split(","):
            group=[r for r in results if r["exe"]==exe.name and r["case"]==case]
            for key in ("window_ms","engine_ms","last_child_ms","navigation_ms","paint_ms","startup_to_fcp_ms","page_ms","wake_ms","private_mib","cpu_pct_core"):
                vals=[r[key] for r in group if key in r]
                if vals:
                    print(exe.name,case,key,"median",statistics.median(vals),"stdev",round(statistics.pstdev(vals),2))

if __name__ == "__main__":
    run()
