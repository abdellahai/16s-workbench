@echo off
title Microbiome Days 2026 — 16S Desktop Workbench
cd /d "%~dp0"
if exist ".build-tools\node\node-v20.19.0-win-x64\node.exe" (
    set "PATH=%~dp0.build-tools\node\node-v20.19.0-win-x64;%PATH%"
) else if exist "runtime\node\node-v20.18.0-win-x64\node.exe" (
    set "PATH=%~dp0runtime\node\node-v20.18.0-win-x64;%PATH%"
)
if not exist "node_modules" (
    echo First-time setup: installing Workbench interface...
    call npm install
)
start "" /b npm start
