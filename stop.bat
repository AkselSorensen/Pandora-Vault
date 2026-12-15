@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter 'Name = ''node.exe''' | Where-Object { $_.ExecutablePath -eq (Join-Path $PWD '.runtime\node_modules\node-win-x64\bin\node.exe') -and $_.CommandLine -like '*.output/server/index.mjs*' } | ForEach-Object {Stop-Process -Id $_.ProcessId}"
docker compose stop db