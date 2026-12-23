@echo off
title Microbiome Days 2026 — Building Offline Windows Installer (.exe)
cd /d "%~dp0"
echo =======================================================================
echo  Microbiome Days 2026 — Offline 16S Workbench Builder (Windows)
echo  No PowerShell typing needed! Sit back while we bundle Bash+R+Python.
echo =======================================================================
echo.
where npm >nul 2>nul
if %errorlevel% neq 0 (
    if not exist "%~dp0.build-tools\node\node-v20.19.0-win-x64\npm.cmd" (
        echo [INFO] Node.js / npm not found. Downloading portable Node.js v20.19.0...
        powershell -NoProfile -ExecutionPolicy Bypass -Command ^
          "New-Item -ItemType Directory -Force -Path '.build-tools\node' | Out-Null; ^
           Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.19.0/node-v20.19.0-win-x64.zip' -OutFile '.build-tools\node.zip'; ^
           Expand-Archive -Path '.build-tools\node.zip' -DestinationPath '.build-tools\node' -Force; ^
           Remove-Item -Force '.build-tools\node.zip'"
    )
    set "PATH=%~dp0.build-tools\node\node-v20.19.0-win-x64;%PATH%"
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build_offline_usb.ps1"
echo.
if %errorlevel% equ 0 (
    echo [SUCCESS] Your double-click Windows installer (.exe) is ready in the dist\ folder!
    start "" "%~dp0dist"
) else (
    echo [ERROR] Build encountered an issue. Review messages above.
)
pause
