$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

if (!(Get-Command npm -ErrorAction SilentlyContinue)) {
    $NodeDir = Join-Path $RootDir ".build-tools\node\node-v20.19.0-win-x64"
    if (!(Test-Path (Join-Path $NodeDir "npm.cmd"))) {
        Write-Host "=== [0/4] Bootstrapping portable Node.js v20.19.0 (npm not found) ==="
        New-Item -ItemType Directory -Force -Path (Join-Path $RootDir ".build-tools\node") | Out-Null
        $NodeZip = Join-Path $RootDir ".build-tools\node.zip"
        Invoke-WebRequest -Uri "https://nodejs.org/dist/v20.19.0/node-v20.19.0-win-x64.zip" -OutFile $NodeZip
        Expand-Archive -Path $NodeZip -DestinationPath (Join-Path $RootDir ".build-tools\node") -Force
        Remove-Item -Force $NodeZip
    }
    $env:PATH = "$NodeDir;$env:PATH"
}

Write-Host "=== [1/4] Downloading Micromamba for Windows ==="
New-Item -ItemType Directory -Force -Path "runtime\bin" | Out-Null
if (!(Test-Path "runtime\bin\micromamba.exe")) {
    $MambaTar = Join-Path $RootDir ".build-tools\micromamba.tar.bz2"
    New-Item -ItemType Directory -Force -Path (Join-Path $RootDir ".build-tools") | Out-Null
    Invoke-WebRequest -Uri "https://micro.mamba.pm/api/micromamba/win-64/latest" -OutFile $MambaTar
    tar -xjf $MambaTar -C "runtime\bin" --strip-components=2 Library/bin/micromamba.exe
    Remove-Item -Force $MambaTar
}

function Find-BundledRscript {
    $candidates = @(
        (Join-Path $RootDir "runtime\microbiome2026\lib\R\bin\x64\Rscript.exe"),
        (Join-Path $RootDir "runtime\microbiome2026\lib\R\bin\Rscript.exe"),
        (Join-Path $RootDir "runtime\microbiome2026\Scripts\Rscript.exe")
    )
    foreach ($p in $candidates) {
        if (Test-Path $p) { return $p }
    }
    return $null
}

Write-Host "=== [2/4] Building offline Bash + R 4.4 + Python 3.11 runtime (Windows) ==="
$RscriptExe = Find-BundledRscript
if (($env:REBUILD_ENV -eq "1") -or ($null -eq $RscriptExe)) {
    & ".\runtime\bin\micromamba.exe" create -y -p "$RootDir\runtime\microbiome2026" -f "env\environment.win.yml"
    $RscriptExe = Find-BundledRscript
} else {
    Write-Host "Existing runtime\microbiome2026 found (set REBUILD_ENV=1 to rebuild from scratch)."
}
if ($null -eq $RscriptExe) {
    throw "Could not locate Rscript.exe inside runtime\microbiome2026."
}
& $RscriptExe "env\install_r_extras.R"

Write-Host "=== [3/4] Installing Electron dependencies ==="
npm install
try {
    npx electron-rebuild -f -w node-pty
} catch {
    Write-Warning "node-pty native rebuild skipped or failed; electron-builder / fallback will be used."
}

Write-Host "=== [4/4] Packaging Windows NSIS (.exe) & Portable bundle ==="
$BuildTmp = Join-Path $RootDir ".build-tmp"
New-Item -ItemType Directory -Force -Path $BuildTmp | Out-Null
$prevTmp = $env:TMP
$prevTemp = $env:TEMP
$env:TMP = $BuildTmp
$env:TEMP = $BuildTmp
try {
    npm run dist:win
} finally {
    $env:TMP = $prevTmp
    $env:TEMP = $prevTemp
    Remove-Item -Recurse -Force $BuildTmp -ErrorAction SilentlyContinue
}
Write-Host "DONE! Copy dist\ onto classroom USB drives."
