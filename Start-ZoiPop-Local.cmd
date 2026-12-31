@echo off
setlocal
title ZoiPop - Local Python
where py.exe >nul 2>&1
if errorlevel 1 (
    python "%~dp0ZoiPop-Local.py"
) else (
    py -3 "%~dp0ZoiPop-Local.py"
)
if errorlevel 1 pause
