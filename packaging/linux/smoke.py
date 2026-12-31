"""Verify a packaged browser can paint a local page in a disposable profile."""
import http.server
import json
import os
from pathlib import Path
import signal
import subprocess
import time
import sys
import tempfile
import threading

painted = threading.Event()


class Fixture(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/painted":
            painted.set()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        if self.path == "/":
            self.wfile.write(b"<title>Axis test</title>Axis<script>requestAnimationFrame(()=>requestAnimationFrame(()=>fetch('/painted')))</script>")


with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    for binary in sys.argv[1:]:
        with tempfile.TemporaryDirectory() as root:
            config = Path(root, "config")
            config.mkdir()
            (config / "config.json").write_text(json.dumps(dict(
                version=2, onboardingCompleted=True, updates=dict(autoCheck=False),
                adblock=dict(autoUpdateLists=False))))
            painted.clear()
            proc = subprocess.Popen([str(Path(binary).resolve()), f"http://127.0.0.1:{server.server_port}/"],
                                    env=dict(os.environ, AXIS_PROFILE_DIR=root), start_new_session=True)
            try:
                if not painted.wait(45) or proc.poll() is not None:
                    raise RuntimeError(f"{binary} failed to draw the page, exit {proc.poll()}")
                print(f"{binary} rendered the local fixture")
            finally:
                # End only this fixture's process group. WebKit helpers may still
                # flush the profile after the main browser process has exited.
                try:
                    os.killpg(proc.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                try:
                    proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    os.killpg(proc.pid, signal.SIGKILL)
                    proc.wait()
                for _ in range(50):
                    try:
                        os.killpg(proc.pid, 0)
                    except ProcessLookupError:
                        break
                    time.sleep(0.1)
                else:
                    try:
                        os.killpg(proc.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
    server.shutdown()
