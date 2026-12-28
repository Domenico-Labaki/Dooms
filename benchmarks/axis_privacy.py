"""Test the packaged Windows helper, tab disclosure and isolated profile with a local fixture.
Run using axis_desktop.py privacy <path to axis.exe> from the repository root.
"""
import json,threading,sys,subprocess,uuid
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path.startswith("/record/"):
            records[self.path.split('/')[2]]=(self.headers.get("cookie"),self.path.split('/')[3])
        if self.path not in ("/main","/separate"):
            self.send_response(204)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type","text/html; charset=utf-8")
        if self.path=="/main":
            self.send_header("Set-Cookie","main=1; SameSite=Lax; Path=/")
        self.end_headers()
        self.wfile.write(b"""<!doctype html><html><head><title>Axis Sample</title></head><body>
        <h2>Lecture material</h2><p>Chapter 3 covers signals and waves.</p>
        <form><input type=password value='DO_NOT_SHARE'><textarea>DO_NOT_SHARE</textarea></form>
        <div hidden>DO_NOT_SHARE</div><div contenteditable>DO_NOT_SHARE</div>
        <script>if(location.pathname==='/main')localStorage.setItem('mark','MAIN');
        fetch('/record'+location.pathname+'/'+(localStorage.getItem('mark')||'NONE'))</script></body></html>""")
exe=Path(sys.argv[1]).resolve(strict=True)
if exe.name.lower() != "axis.exe" or not exe.with_name("axis-agent.exe").is_file():
    raise SystemExit("Use a compiled Axis build with the agent helper beside it")
script=Path(__file__).with_suffix(".ps1")
for method in ["isolated", "read", "mcp", "offline"]:
    records={}
    with ThreadingHTTPServer(("127.0.0.1",0),Handler) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        url="http://127.0.0.1:"+str(http.server_port)
        profile=Path("target/axis-checks/fixture-"+uuid.uuid4().hex).resolve()
        conf=profile/"config"
        conf.mkdir(parents=True)
        cfg=dict(language="en",version=2,onboardingCompleted=True,appearance=dict(layout="sidebarLeft",theme="default-dark"),
                 updates=dict(autoCheck=False,autoInstall=False),adblock=dict(enabled=True,autoUpdateLists=False))
        if method=="offline":
            tools=profile/"fixture-only"
            tools.mkdir()
            fixture=Path(__file__).with_name("axis_protocol_fixture.rs")
            subprocess.run(["rustc","--edition","2024",str(fixture),"-o",str(tools/"codex.exe")],check=True)
        if method=="isolated":
            isolated=profile/"data/profiles/space-4/config"
            isolated.mkdir(parents=True)
            (isolated/"config.json").write_text(json.dumps(dict(cfg,spaces=[dict(name="Study",icon="book",accent="#8ba9ff",id=1)])))
            (isolated/"session.json").write_text(json.dumps(dict(tabs=[dict(url=url+"/separate")],activeIndex=0)))
            cfg["spaces"]=[dict(id=1,name="University",icon="study",accent="#8ba9ff"),dict(id=4,name="Study",icon="book",accent="#8ba9ff",isolated=True)]
        (conf/"config.json").write_text(json.dumps(cfg))
        print(profile.name,method,flush=True)
        ret=subprocess.run(["pwsh","-NoProfile","-File",str(script),str(profile),url,method,str(exe)],timeout=100)
        print(records,flush=True)
        http.shutdown()
        assert ret.returncode==0 and records["main"]==("main=1","MAIN")
        if method=="isolated":assert records["separate"]==(None,"NONE")
print("PASS all requested privacy fixtures")
