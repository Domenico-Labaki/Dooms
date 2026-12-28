<#
.SYNOPSIS
    Packages a portable Windows ZIP archive for Axis.

.PARAMETER Binary
    Path to the compiled release axis.exe binary.

.PARAMETER OutDir
    Output directory where the portable ZIP archive will be written.

.PARAMETER Version
    Optional version string (without leading "v"). Defaults to Cargo.toml version.

.PARAMETER Arch
    Target architecture label for the archive filename (default: x64).
#>
[CmdletBinding()]
param(
    [string]$Binary = "",
    [string]$OutDir = "",
    [string]$Version = "",
    [string]$Arch = "x64"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

if ([string]::IsNullOrWhiteSpace($Binary)) {
    $Binary = Join-Path $RepoRoot "target\release\axis.exe"
}
if ([string]::IsNullOrWhiteSpace($OutDir)) {
    $OutDir = Join-Path $RepoRoot "dist"
}

if (-not (Test-Path -LiteralPath $Binary -PathType Leaf)) {
    throw "Release binary not found: $Binary"
}

if ([string]::IsNullOrWhiteSpace($Version)) {
    $cargoToml = Join-Path $RepoRoot "Cargo.toml"
    $match = Select-String -Path $cargoToml -Pattern '^\s*version\s*=\s*"([^"]+)"' | Select-Object -First 1
    if (-not $match) {
        throw "Could not determine package version from $cargoToml"
    }
    $Version = $match.Matches[0].Groups[1].Value
}
$Version = $Version.TrimStart("v")

$licenseFile = Join-Path $RepoRoot "LICENSE"
$noticesFile = Join-Path $RepoRoot "THIRD-PARTY-NOTICES.md"
$readmeFile = Join-Path $RepoRoot "README.md"
if (-not (Test-Path -LiteralPath $licenseFile -PathType Leaf)) {
    throw "LICENSE file not found: $licenseFile"
}
if (-not (Test-Path -LiteralPath $noticesFile -PathType Leaf)) {
    throw "THIRD-PARTY-NOTICES.md file not found: $noticesFile"
}
if (-not (Test-Path -LiteralPath $readmeFile -PathType Leaf)) {
    throw "README.md file not found: $readmeFile"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutDirFull = (Resolve-Path -LiteralPath $OutDir).Path

$bundleName = "axis-v$Version-windows-$Arch-portable"
$zipPath = Join-Path $OutDirFull "$bundleName.zip"
$tempRoot = Join-Path $OutDirFull ("axis-portable-" + [System.Guid]::NewGuid().ToString("N"))
$stageDir = Join-Path $tempRoot $bundleName

try {
    New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

    Copy-Item -LiteralPath $Binary -Destination (Join-Path $stageDir "axis.exe")
    $agent = Join-Path (Split-Path -Parent (Resolve-Path -LiteralPath $Binary).Path) "axis-agent.exe"
    if (!(Test-Path -LiteralPath $agent -PathType Leaf)) { throw "Build axis-agent.exe beside axis.exe before packaging" }
    Copy-Item -LiteralPath $agent -Destination (Join-Path $stageDir "axis-agent.exe")
    Copy-Item -LiteralPath $licenseFile -Destination (Join-Path $stageDir "LICENSE")
    Copy-Item -LiteralPath $noticesFile -Destination (Join-Path $stageDir "THIRD-PARTY-NOTICES.md")
    Copy-Item -LiteralPath $readmeFile -Destination (Join-Path $stageDir "README.md")
    $assets = Join-Path $stageDir "assets"
    New-Item -ItemType Directory -Path (Join-Path $assets "icons") -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $RepoRoot "assets/icons/axis-128.png") -Destination (Join-Path $assets "icons")
    Copy-Item -LiteralPath (Join-Path $RepoRoot "assets/axis-windows.png"), (Join-Path $RepoRoot "assets/axis-new-tab.png") -Destination $assets

    $portableTxt = @"
Axis v$Version (Portable - Windows $Arch)
============================================================

Quick Start
-----------
1. Extract this folder anywhere on your PC or USB drive.
2. Run axis.exe.
3. Optional: Launch a private browsing window with:
     axis.exe --private

Requirements
------------
- Windows 10 or Windows 11 with Microsoft Edge WebView2 Runtime
  (preinstalled on Windows 11 and most Windows 10 systems).

Configuration & Profile Data
----------------------------
Axis stores your settings, bookmarks, history, and WebView2
profile in your user data directories:
  %APPDATA%\Axis Browser\Axis
  %LOCALAPPDATA%\Axis Browser\Axis

No installer or administrator privileges are required. To remove
Axis, simply delete this extracted folder (and optionally the
user data directories above).

Verifying Your Download (SHA256)
--------------------------------
Compare this archive's hash against SHA256SUMS.txt from the
same GitHub Release before running:
  Get-FileHash -Path ".\$bundleName.zip" -Algorithm SHA256
  Select-String -Path ".\SHA256SUMS.txt" -Pattern "$bundleName.zip"

More Information
----------------
Repository & Releases: https://github.com/Domenico-Labaki/Dooms
License: MIT (see LICENSE; parts under other licenses are in THIRD-PARTY-NOTICES.md)
"@
    [System.IO.File]::WriteAllText(
        (Join-Path $stageDir "PORTABLE.txt"),
        $portableTxt,
        (New-Object System.Text.UTF8Encoding($false))
    )

    if (Test-Path -LiteralPath $zipPath) {
        Remove-Item -LiteralPath $zipPath -Force
    }

    Compress-Archive -Path $stageDir -DestinationPath $zipPath -CompressionLevel Optimal

    $hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    $sizeBytes = (Get-Item -LiteralPath $zipPath).Length
    Write-Host "Created portable package: $zipPath ($sizeBytes bytes)"
    Write-Host "SHA256: $hash"
}
finally {
    if (Test-Path -LiteralPath $tempRoot) {
        $actual = (Resolve-Path -LiteralPath $tempRoot).Path
        $base = $OutDirFull.TrimEnd('\')
        if ((Split-Path -Parent $actual) -ne $base -or (Split-Path -Leaf $actual) -notmatch '^axis-portable-[0-9a-f]{32}$') {
            throw "Unexpected staging path"
        }
        Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
