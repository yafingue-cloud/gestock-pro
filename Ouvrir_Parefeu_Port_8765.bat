@echo off
chcp 65001 >nul
title GeStock Pro — Ouverture Pare-feu Windows (Port TCP 8765)
echo.
echo ====================================================================
echo  GeStock Pro — Configuration du Pare-feu Windows pour le Reseau LAN
echo ====================================================================
echo.
echo Ce script autorise les autres PC de votre reseau local (Wi-Fi / Ethernet)
echo a acceder a GeStock Pro sur le port TCP 8765.
echo.

net session >nul 2>&1
if %errorlevel% neq 0 (
  echo [INFO] Demande d'elevation Administrateur en cours...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

netsh advfirewall firewall delete rule name="GeStock Pro LAN (TCP 8765)" >nul 2>&1
netsh advfirewall firewall add rule name="GeStock Pro LAN (TCP 8765)" dir=in action=allow protocol=TCP localport=8765 profile=private,domain
if %errorlevel% equ 0 (
  echo.
  echo [OK] Port TCP 8765 ouvert dans le Pare-feu Windows (Reseau Prive / Domaine).
  echo Vous pouvez maintenant lancer Lancer_Serveur_Reseau_LAN.bat et connecter les postes clients !
) else (
  echo.
  echo [ERREUR] Impossible d'ajouter la regle de pare-feu.
)
echo.
pause
