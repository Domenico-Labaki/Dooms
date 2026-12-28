<#
.SYNOPSIS
  Verify both Windows candidate packages and their checksum file without running them.
.DESCRIPTION
  Provide the full reviewed commit and the folder containing the three files from
  the attested workflow artifact or draft release. A local development build has
  no GitHub attestation and must fail this check. Requires GitHub CLI and network.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Directory,
  [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{40}$')][string]$Commit,
  [ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+-beta\.[0-9]+$')][string]$Version = '0.1.0-beta.1'
)
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$repo = 'Domenico-Labaki/Dooms'
$dir = (Resolve-Path -LiteralPath $Directory).Path
$manifest = Join-Path $dir 'SHA256SUMS.txt'
$packages = @("axis-v$Version-windows-x64-portable.zip", "axis-v$Version-windows-x64-setup.exe")

function Confirm-AxisProvenance([string]$File) {
    $item = Get-Item -LiteralPath $File
    if ($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Unexpected file type $File"
    }
    $before = (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash
    gh attestation verify $File --repo $repo --source-digest $Commit --source-ref refs/heads/axis/beta --signer-workflow "$repo/.github/workflows/release.yml" --deny-self-hosted-runners
    if ($LASTEXITCODE) {throw "No verified workflow provenance for $File"}
    if ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -cne $before) {
        throw "File changed during verification $File"
    }
}

Confirm-AxisProvenance $manifest
$expected = @{}
foreach($line in Get-Content -LiteralPath $manifest) {
    if ($line -cnotmatch '^([a-f0-9]{64})  ([A-Za-z0-9.-]+)$') {throw "Malformed checksum record"}
    $name = $Matches[2]
    if ($packages -cnotcontains $name -or $expected.ContainsKey($name)) {throw "Unexpected or repeated filename $name"}
    $expected[$name] = $Matches[1]
}
foreach ($name in $packages) {
    if (!$expected.ContainsKey($name)) {throw "Missing checksum for $name"}
    $file = Join-Path $dir $name
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected[$name]) {
        throw "Digest mismatch for $name"
    }
    Confirm-AxisProvenance $file
    Write-Output "Verified $name"
}
Write-Output "Both packages match $repo at $Commit."
