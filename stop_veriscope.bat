
@echo off
title Veriscope - Shutdown
cd /d "%~dp0"

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher.ps1" -Action stop

echo.
pause
