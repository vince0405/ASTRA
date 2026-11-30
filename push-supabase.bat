@echo off
cd /d "%~dp0"
set SUPABASE_EXE=C:\Users\vencb\AppData\Local\npm-cache\_npx\aa8e5c70f9d8d161\node_modules\@supabase\cli-windows-x64\bin\supabase.exe

if not exist "%SUPABASE_EXE%" (
    set SUPABASE_CMD=npx --yes supabase
) else (
    set SUPABASE_CMD="%SUPABASE_EXE%"
)

echo [1/3] Logging in to Supabase CLI...
call %SUPABASE_CMD% login --agent no
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%

echo [2/3] Linking project ASTRA AI (gxdmsepbyidaakrmrhrw)...
call %SUPABASE_CMD% link --project-ref gxdmsepbyidaakrmrhrw --yes
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%

echo [3/3] Pushing Phase 1 chat sync migration...
call %SUPABASE_CMD% db push --remote=gxdmsepbyidaakrmrhrw --yes
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%

echo Done! Phase 1 migration is live on ASTRA AI.
pause
