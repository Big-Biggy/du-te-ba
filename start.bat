@echo off
chcp 65001 >nul
title DU-TE BA! v2
cd /d "%~dp0"
rem Variabila NODE_OPTIONS=--use-system-ca de pe PC poate strica pornirea, asa ca o golim doar pentru acest joc
set NODE_OPTIONS=
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js nu este instalat. Descarca-l de la https://nodejs.org (varianta LTS^), instaleaza-l si porneste din nou.
  echo.
  pause
  exit /b 1
)
set DTB_OPEN=1
echo Pornesc DU-TE BA! ... (inchide aceasta fereastra ca sa opresti jocul)
node server.js
echo.
echo Serverul s-a oprit.
pause
