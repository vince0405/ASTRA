@echo off
cd /d "%~dp0\mobile"
echo Checking Expo / EAS login...
call npx --yes eas-cli whoami
if %ERRORLEVEL% NEQ 0 (
    echo Please log in to your Expo account to build the APK:
    call npx --yes eas-cli login
    if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
)
echo Building standalone Android APK via EAS Cloud...
call npx --yes eas-cli build -p android --profile preview
pause
