@echo off
cd /d "%~dp0"
echo [1/2] Logging in to Vercel CLI...
call npx --yes vercel login
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%

echo [2/2] Deploying ASTRA to Vercel Production...
call npx --yes vercel --prod --yes
pause
