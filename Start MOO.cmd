@echo off
setlocal
cd /d "%~dp0"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where.exe node.exe >nul 2>nul || (
  echo Please install Node.js 20 or newer from https://nodejs.org/ and reopen MOO.
  pause
  exit /b 1
)
node.exe scripts\connect.mjs codex --profile local --view
if errorlevel 1 pause
