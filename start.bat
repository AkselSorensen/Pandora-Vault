@echo off
setlocal
cd /d "%~dp0"
call setup.bat || goto failed
set HOST=127.0.0.1
set PORT=3000
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {exit 0}; Start-Process -WindowStyle Hidden -FilePath (Join-Path $PWD '.runtime\node_modules\node-win-x64\bin\node.exe') -ArgumentList '--env-file=.env','.output/server/index.mjs' -RedirectStandardOutput 'server.log' -RedirectStandardError 'error.log'"
powershell -NoProfile -Command "for ($i=0;$i -lt 40;$i++) {try {if ((Invoke-RestMethod http://127.0.0.1:3000/api/public-key).publicKey) {exit 0}} catch {} Start-Sleep 1}; exit 1"
if errorlevel 1 goto failed
start "" http://localhost:3000
echo Pandora Shield est actif. Utilisez stop.bat pour arreter le serveur.
exit /b 0
:failed
echo Echec du demarrage. Consultez les erreurs ci-dessus.
pause
exit /b 1