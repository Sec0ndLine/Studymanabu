@echo off
rem Startet LoreCraft im eigenen App-Fenster. Weitere Optionen gehen an den Server, z. B. studycraft --port 5000
title LoreCraft
node "%~dp0..\server.js" --app %*
