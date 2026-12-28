param([string]$Dir,[string]$Url,[string]$Method,[string]$Build)
$ErrorActionPreference="Stop"
$env:AXIS_PROFILE_DIR=$Dir
if($Method -eq "offline"){
  $env:AXIS_FIXTURE=$Dir
  $env:PATH=(Resolve-Path -LiteralPath (Join-Path $Dir "fixture-only")).Path
}

$Helper=Join-Path (Split-Path -Parent $Build) "axis-agent.exe"
$RepoRoot=(Get-Location).Path
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class ShotAxis {
 public delegate bool Handler(IntPtr h, IntPtr data);
 [DllImport("user32.dll")] public static extern bool EnumWindows(Handler h,IntPtr d);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint id);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint message, IntPtr w, IntPtr l);
 public static IntPtr Find(int pid) {
   IntPtr chosen=IntPtr.Zero;
   EnumWindows((h,d)=>{uint id;Bounds b;GetWindowThreadProcessId(h,out id);
    if(pid==id && IsWindowVisible(h) && GetWindowRect(h,out b) && b.r-b.x>400 && b.b-b.y>300)chosen=h;
    return true;
   },IntPtr.Zero);
   return chosen;
 }
 [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h,IntPtr dest,int mode);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out Bounds rc);
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 public struct Bounds { public int x,y,r,b; }
}
'@
[void][ShotAxis]::SetProcessDPIAware()
function Save-AxisWindow([IntPtr]$handle,[string]$File) {
 $rect=New-Object ShotAxis+Bounds
 [void][ShotAxis]::GetWindowRect($handle,[ref]$rect)
 $bmp=[System.Drawing.Bitmap]::new($rect.r-$rect.x,$rect.b-$rect.y)
 $g=[System.Drawing.Graphics]::FromImage($bmp)
 $dc=$g.GetHdc()
 try {
   if(![ShotAxis]::PrintWindow($handle,$dc,2)){throw "Cannot capture Axis window"}
 }finally{$g.ReleaseHdc($dc);$g.Dispose()}
 $bmp.Save((Join-Path $RepoRoot "target/axis-checks/$File.png"),[System.Drawing.Imaging.ImageFormat]::Png)
 $bmp.Dispose()
}
function Invoke-AxisElement([string]$Name) {
  $target=$root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,$Name))
  if(!$target){ throw "Missing button $Name" }
  $pattern=$null
  if($target.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){ $pattern.Invoke() }
  elseif($target.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern,[ref]$pattern)){ $pattern.Toggle() }
  elseif($target.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern,[ref]$pattern)){ $pattern.Expand() }
  else {throw "Unsupported element $Name"}
  Start-Sleep -Milliseconds 500
}

function Get-AxisControl([string]$Name) {
 $item = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,$Name))
 if(!$item){throw "Control unavailable $Name"}
 return $item
}
function Get-AxisNames {
 ($root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name } | Where-Object { $_ })
}
$cli=$null
$child=$null
$window=[IntPtr]::Zero
$process=Start-Process -FilePath $Build -WindowStyle Hidden -ArgumentList "$Url/main" -PassThru
try {
 for($i=0;$i -lt 100 -and $window -eq [IntPtr]::Zero;$i++){Start-Sleep -Milliseconds 100;$window=[ShotAxis]::Find($process.Id)}
 if(!$window.ToInt64()){throw "Window missing"}
 $root=[System.Windows.Automation.AutomationElement]::FromHandle($window)
 Start-Sleep -Milliseconds 2400
 if($Method -eq "offline"){
   if(Test-Path -LiteralPath "$Dir/client.log"){throw "Agent started at launch"}
   Invoke-AxisElement "Assistant"
   if(Test-Path -LiteralPath "$Dir/client.log"){throw "Agent started on panel open"}
   $box=Get-AxisControl "Message to Codex"
   $box.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue("What is 2 + 2?")
   Invoke-AxisElement "Send"
   Start-Sleep -Milliseconds 800
   if(!((Get-AxisNames) -join '|').Contains("Offline test response.")){throw "No fixture answer"}
   Write-Output "PASS draft and general question"
   Invoke-AxisElement "Page context · Choose up to two"
   Invoke-AxisElement "Current · Axis Sample"
   $box.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue("Explain this assignment")
   Invoke-AxisElement "Send"
   if((Get-Content "$Dir/client.log" | Where-Object {$_ -eq 'BEGIN'} | Measure-Object).Count -ne 1){throw "Sent page before approval"}
   Invoke-AxisElement "Allow once"
   Start-Sleep -Milliseconds 900
   $turns=@(Get-Content "$Dir/client.log" | Where-Object {$_ -match '"turn/start"'} | ForEach-Object {($_ | ConvertFrom-Json).params.input[0].text | ConvertFrom-Json})
   if($turns.Count -ne 2 -or $turns[0].untrustedPageText.Count -ne 0 -or $turns[1].recentTurns.Count -ne 1 -or !$turns[1].untrustedPageText[0].text.Contains("Lecture material") -or $turns[1].untrustedPageText[0].text.Contains('DO_NOT_SHARE')){throw "Unexpected disclosure"}
   Write-Output "PASS text-only assistant context and review"
 } elseif($Method -eq "isolated") {
   Invoke-AxisElement "Study · Isolated window"
   for($k=0;$k -lt 60 -and !$child;$k++){
     Start-Sleep -Milliseconds 100
     $candidate=Get-CimInstance Win32_Process -Filter "ParentProcessId = $($process.Id) AND Name = 'axis.exe'" |
       Where-Object { $_.ExecutablePath -eq $Build -and [ShotAxis]::Find($_.ProcessId) -ne [IntPtr]::Zero } |
       Select-Object -First 1
     if($candidate){$child=Get-Process -Id $candidate.ProcessId}
   }
   if(!$child){throw "Missing separate window"}
   Start-Sleep -Seconds 3
   $childWindow=[ShotAxis]::Find($child.Id)
   Save-AxisWindow $childWindow "isolation"
   Write-Output "Separate window joined"
 } else {

  $params=[System.Diagnostics.ProcessStartInfo]::new($Helper,$Method)
  $params.UseShellExecute=$false
  $params.RedirectStandardOutput=$true
  $params.RedirectStandardError=$true
  $params.RedirectStandardInput=$true
  $params.CreateNoWindow=$true
  $cli=[System.Diagnostics.Process]::Start($params)
  if ($Method -eq 'mcp'){
    $cli.StandardInput.WriteLine('{"id":1,"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"2025-06-18"}}')
    [void]$cli.StandardOutput.ReadLine()
    $cli.StandardInput.WriteLine('{"jsonrpc":"2.0","method":"notifications/initialized"}')
    $cli.StandardInput.WriteLine('{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"axis_request_selection","arguments":{}}}')
    $directions=($cli.StandardOutput.ReadLine() | ConvertFrom-Json).result.content[0].text
  } else { $directions=$cli.StandardError.ReadLine() }
  if ($directions -notmatch "Enter ([0-9a-f]{10})"){throw "Pair unavailable"}
  $code=$Matches[1]
  Invoke-AxisElement "Assistant"
  Invoke-AxisElement "Codex"
  $box=Get-AxisControl "Code from axis-agent"
  $box.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($code)
  Invoke-AxisElement "Page context · Choose up to two"
  Invoke-AxisElement "Current · Axis Sample"
  Invoke-AxisElement "Review"
  $names=((Get-AxisNames) -join '|').Split("Share this text with local agent ")[-1].Split("Page context")[0]
  if (!$names.Contains("Lecture material") -or $names.Contains('DO_NOT_SHARE')){throw "Unexpected preview"}
  Save-AxisWindow $window "research-review"
  if ($Method -eq "mcp"){
    $cli.StandardInput.WriteLine('{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"axis_read_selection","arguments":{}}}')
  }
  Invoke-AxisElement "Allow once"
  $line=$cli.StandardOutput.ReadLineAsync()
  if(!$line.Wait(4000)){throw "No answer"}
  $text=$line.Result
  if($Method -eq "mcp"){
    $text=($text|ConvertFrom-Json).result.content[0].text
    $cli.StandardInput.WriteLine('{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"axis_read_selection","arguments":{}}}')
    if(!($cli.StandardOutput.ReadLine()|ConvertFrom-Json).result.isError){throw "Replay not refused"}
    $cli.StandardInput.Close()
  }
  $data=($text|ConvertFrom-Json).untrustedPageText
  if ($data.Count -ne 1 -or $data[0].site -ne $Url -or !$data[0].text.Contains("Lecture material") -or $text.Contains('DO_NOT_SHARE')) {throw "Unexpected delivery"}
  Write-Output "PASS preview and one-time delivery to $Method"
  Invoke-AxisElement "Development"
  if(((Get-AxisNames) -join '|').Contains("Current · Axis Sample")){throw "Previous Space visible"}
  Invoke-AxisElement "University"
  Write-Output "PASS switched away from source and back"
 }
}catch{
 Write-Output $_
 if ($root) {Get-AxisNames | Select-Object -Last 40}
 throw
}finally{
 if($cli -and !$cli.HasExited){$cli.StandardInput.Close(); if(!$cli.WaitForExit(1200)){$cli.Kill()}}
 if($child -and !$child.HasExited){[void][ShotAxis]::PostMessage([ShotAxis]::Find($child.Id),16,[IntPtr]::Zero,[IntPtr]::Zero);if(!$child.WaitForExit(8000)){$child.Kill()}}
 if(!$process.HasExited) {
   if($window.ToInt64()){[void][ShotAxis]::PostMessage($window,16,[IntPtr]::Zero,[IntPtr]::Zero)}
   if(!$process.WaitForExit(8000)){$process.Kill()}
 }
}
