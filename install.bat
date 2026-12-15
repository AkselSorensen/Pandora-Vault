@echo off
cd /d "%~dp0"
set "DEST=%USERPROFILE%\Desktop\Pandora-Shield"
if /I "%CD%"=="%DEST%" goto launch
if exist "%DEST%" (
 echo Le dossier existe deja. Aucun fichier remplace.
 pause
 exit /b 1
)
robocopy "%CD%" "%DEST%" /E /XD node_modules .nuxt .output .shield .git test-results /XF .env *.log
if errorlevel 8 exit /b 1
cd /d "%DEST%"
:launch
call start.bat
