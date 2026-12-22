@echo off
rem Startet Studymanabu im eigenen App-Fenster. Weitere Optionen gehen an den Server, z. B. studycraft --port 5000
title Studymanabu
node "%~dp0..\server.js" --app %*
