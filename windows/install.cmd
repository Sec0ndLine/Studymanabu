@echo off
rem Doppelklick-Installation: ruft install.ps1 auf. Optionen werden weitergereicht, z. B. install.cmd -Autostart
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
echo.
pause
