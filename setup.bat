@echo off
cd /d "%~dp0"
set NUXT_TELEMETRY_DISABLED=1
docker info >nul 2>nul || docker desktop start || exit /b 1
node setup.mjs || exit /b 1
docker compose up -d --wait db || exit /b 1
if not exist ".runtime\node_modules\node-win-x64\bin\node.exe" (
 call npm.cmd install --prefix .runtime node-win-x64@24 --no-audit --no-fund || exit /b 1
)
set "PATH=%CD%\.runtime\node_modules\node-win-x64\bin;%PATH%"
if not exist node_modules\.bin\nuxt.cmd (
 call npm.cmd ci --legacy-peer-deps --no-audit --no-fund || exit /b 1
)
call node_modules\.bin\prisma.cmd migrate deploy || exit /b 1
if not exist .output\server\index.mjs goto build
if /I "%1"=="build" goto build
exit /b 0
:build
call node_modules\.bin\prisma.cmd generate || exit /b 1
node node_modules\nuxt\bin\nuxt.mjs build || exit /b 1
exit /b 0