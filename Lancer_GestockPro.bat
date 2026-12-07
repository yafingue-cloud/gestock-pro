@echo off
title GeStock Pro - Serveur Local
echo Demarrage de GeStock Pro...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8765
pause
