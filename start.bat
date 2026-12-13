@echo off
chcp 65001 > nul
title On tap Phap luat dai cuong - HaUI
cd /d "%~dp0"
where python >nul 2>&1
if %errorlevel%==0 (
    echo ==================================================
    echo   WEB ON TAP PHAP LUAT DAI CUONG (HaUI)
    echo   Dang khoi dong tai: http://127.0.0.1:8765
    echo   Nhan Ctrl+C de dung server khi hoc xong.
    echo ==================================================
    python server.py
    pause
) else (
    echo Khong tim thay Python tren may - dang mo truc tiep index.html...
    start "" "%~dp0index.html"
)
