"""Run the local Axis browser checks on their own Windows desktop.
No change to the user's input desktop, cursor or focus."""
import ctypes as c
from ctypes import wintypes as w
from pathlib import Path
import subprocess,os,sys,uuid,shutil
class Startup(c.Structure):
    _fields_ = [('cb',w.DWORD),('reserved',w.LPWSTR),('desktop',w.LPWSTR),('title',w.LPWSTR),
                ('x',w.DWORD),('y',w.DWORD),('width',w.DWORD),('height',w.DWORD),
                ('cols',w.DWORD),('rows',w.DWORD),('fill',w.DWORD),('flags',w.DWORD),
                ('show',w.WORD),('reserved2',w.WORD),('extra',w.LPVOID),
                ('stdin',w.HANDLE),('stdout',w.HANDLE),('stderr',w.HANDLE)]
class Info(c.Structure):
    _fields_=[('process',w.HANDLE),('thread',w.HANDLE),('pid',w.DWORD),('tid',w.DWORD)]
user=c.WinDLL('user32',use_last_error=True)
kernel=c.WinDLL('kernel32',use_last_error=True)
user.CreateDesktopW.restype=w.HANDLE
user.CloseDesktop.argtypes=[w.HANDLE]
kernel.WaitForSingleObject.argtypes=[w.HANDLE,w.DWORD]
kernel.GetExitCodeProcess.argtypes=[w.HANDLE,c.POINTER(w.DWORD)]
kernel.CloseHandle.argtypes=[w.HANDLE]
name="AxisTests"+uuid.uuid4().hex
desk=user.CreateDesktopW(name,None,None,0,0x1ff,None)
if not desk:raise c.WinError(c.get_last_error())
startup=Startup(c.sizeof(Startup))
startup.desktop=name
info=Info()
if len(sys.argv) < 3 or sys.argv[1] not in ("privacy", "bench", "smoke"):
    raise SystemExit("Usage: python benchmarks/axis_desktop.py privacy|smoke path/to/axis.exe | bench gunwale.exe axis.exe [options]")
kind = sys.argv[1]
name_of_test = "axis_windows.py" if kind == "bench" else "axis_privacy.py"
if kind == "smoke":name_of_test = "axis_smoke.cjs"
args = [shutil.which("node") if kind == "smoke" else sys.executable, str(Path(__file__).with_name(name_of_test)), *sys.argv[2:]]
Path("target/axis-checks").mkdir(parents=True, exist_ok=True)
import msvcrt
with open("target/axis-checks/"+kind+"-desktop.log","wb") as log,open(os.devnull,"rb") as nul:
    startup.flags=0x100
    startup.stdout=startup.stderr=msvcrt.get_osfhandle(log.fileno())
    startup.stdin=msvcrt.get_osfhandle(nul.fileno())
    os.set_handle_inheritable(startup.stdout,True)
    os.set_handle_inheritable(startup.stdin,True)
    try:
        if not kernel.CreateProcessW(args[0],c.create_unicode_buffer(subprocess.list2cmdline(args)),None,None,True,0x08000000,None,None,c.byref(startup),c.byref(info)):
            raise c.WinError(c.get_last_error())
        kernel.CloseHandle(info.thread)
        kernel.WaitForSingleObject(info.process,0xffffffff)
        exit_code=w.DWORD()
        kernel.GetExitCodeProcess(info.process,c.byref(exit_code))
        kernel.CloseHandle(info.process)
    finally:
        user.CloseDesktop(desk)
print(Path(log.name).read_text(encoding="utf-8",errors="replace")[-1800:])
sys.exit(exit_code.value)
