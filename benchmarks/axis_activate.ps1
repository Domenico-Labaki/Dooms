# Select the first saved tab labelled Wake probe. Only the supplied test window is inspected.
param([Parameter(Mandatory=$true)][long]$Handle)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$Handle)
$tab=[System.Windows.Automation.PropertyCondition]::new(
  [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
  [System.Windows.Automation.ControlType]::TabItem)
$candidates=$root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$tab)
$target=$candidates | Where-Object { $_.Current.Name -like '*Wake probe*' } | Select-Object -First 1
if (!$target) {throw "Sleeping tab unavailable. Found $($candidates.Count) tabs"}
$pattern=$null
if($target.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$pattern)) {
    $start=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $pattern.Select()
} elseif($target.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){
    $start=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $pattern.Invoke()
} else {
    throw "The runtime does not support selecting this tab through UI Automation"
}
Write-Output $start
