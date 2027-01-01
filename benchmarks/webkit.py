"""Run on a dedicated, disposable Linux or macOS desktop. Fresh profiles per pair."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, os, queue, statistics, subprocess, sys, tempfile, threading, time
import psutil

reports = queue.Queue()


class Page(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/report?'):
            reports.put(self.path.split('?')[1])
            self.send_response(204)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.path == '/media':
            script = Path('src/app/media.js').read_text(encoding='utf-8').replace('/*ACTION*/', 'action')
            html = Path(__file__).with_name('webkit_media.html').read_text(encoding='utf-8')
            self.wfile.write(html.replace('__AXIS_MEDIA__', script).encode())
            return
        self.wfile.write(b"""<!doctype html><title>Measurement</title>Test article
<script>
const key=location.pathname.slice(1);
const prior=[localStorage.getItem(key)||'empty',document.cookie.includes(key+'=seen')?'seen':'empty'];
localStorage.setItem(key,'seen');document.cookie=key+'=seen;path=/;max-age=3600';
requestAnimationFrame(()=>requestAnimationFrame(()=>fetch('/report?'+[key,...prior].join(','))));
</script>""")


def usage(root):
    rss = cpu = 0
    for p in [root] + root.children(recursive=True):
        try:
            rss += p.memory_info().rss
            t = p.cpu_times()
            cpu += t.user + t.system
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return rss / 1048576, cpu


def run(binary, folder, key, expected='empty', isolated=False):
    cfg = folder / 'config'
    cfg.mkdir(parents=True, exist_ok=True)
    (cfg / 'config.json').write_text(json.dumps(dict(version=2, onboardingCompleted=True,
        updates=dict(autoCheck=False), adblock=dict(enabled=True,autoUpdateLists=False))))
    env = dict(os.environ, AXIS_PROFILE_DIR=str(folder), MB_PROFILE_DIR=str(folder))
    if isolated:
        env.update(AXIS_REQUIRE_SEPARATE_PROFILE='1', XDG_DATA_HOME=str(folder/'xdg-data'),
                   XDG_CACHE_HOME=str(folder/'xdg-cache'))
    start = time.monotonic()
    child = subprocess.Popen([str(binary.resolve()), url + key], env=env, start_new_session=True)
    try:
        report = reports.get(timeout=45)
        ms = (time.monotonic()-start)*1000
        if key == 'media':
            if not report.startswith('media,pass,'):
                raise AssertionError(report)
            print('PASS playback and controls. PiP result', report.split(',')[-1], flush=True)
            return
        if report != ','.join([key,expected,expected]):
            raise AssertionError((report, expected))
        root = psutil.Process(child.pid)
        time.sleep(3)
        _, a = usage(root)
        t = time.monotonic()
        time.sleep(3)
        rss, b = usage(root)
        if b < a or child.poll() is not None:
            raise RuntimeError('unstable process tree')
        return dict(startup_ms=round(ms,2),rss_mib=round(rss,2),
                    cpu_pct=round((b-a)*100/(time.monotonic()-t),3))
    finally:
        child.terminate()
        try:
            child.wait(timeout=8)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()
        time.sleep(1)


with ThreadingHTTPServer(('127.0.0.1',0),Page) as server, tempfile.TemporaryDirectory() as tmp:
    url = f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    results = dict(gunwale=[],axis=[])
    binaries = [Path(path) for path in sys.argv[1:]]
    for i in range(12):
        for binary in binaries[::(-1 if i%2 else 1)]:
            sample = run(binary,Path(tmp)/f'{binary.name}{i}',f'{binary.name}{i}')
            results[binary.name].append(sample)
            print(binary.name, sample, flush=True)
    medians = {}
    for name, samples in results.items():
        medians[name] = {k: statistics.median(s[k] for s in samples) for k in samples[0]}
        print('MEDIAN', name, medians[name], flush=True)
    change = medians['axis']['startup_ms'] / medians['gunwale']['startup_ms'] - 1
    print(f"Startup delta {change:+.2%} over {len(results['axis'])} fresh-profile pairs", flush=True)
    Path('measurements.json').write_text(json.dumps(results,indent=2))
    for n in (1,2):
        run(binaries[1],Path(tmp)/f'isolated{n}','boundary',isolated=True)
    run(binaries[1],Path(tmp)/'isolated1','boundary','seen',True)
    print('PASS persistent cookie and local storage separation')
    run(binaries[1], Path(tmp)/'media', 'media')
    server.shutdown()
