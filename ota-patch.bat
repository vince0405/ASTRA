@echo off
cd /d "%~dp0\mobile"
echo Publishing OTA patch to installed ASTRA Android apps (preview channel)...
call npx --yes eas-cli update --branch preview --message "OTA patch"
pause
