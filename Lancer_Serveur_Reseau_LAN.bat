@echo off
chcp 65001 >nul
title GeStock Pro — Serveur Multi-Postes Reseau Local (LAN)
cd /d "%~dp0"
echo.
echo Demarrage du serveur GeStock Pro (Mode Reseau Local LAN - Base Partagee)...
echo Les adresses IP pour les postes clients vont s'afficher ci-dessous.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8765
pause
