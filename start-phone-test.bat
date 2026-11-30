@echo off
cd /d "%~dp0\mobile"
echo Starting ASTRA Expo Server on port 8082 (Scan QR code with Expo Go on your Android phone)...
call npx expo start --lan --port 8082
pause
