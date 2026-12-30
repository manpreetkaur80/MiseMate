@echo off
cd /d "%~dp0"
if not exist server\.env (
  echo First copy your .env file into the server folder.
  pause
  exit /b 1
)
call npm run setup || (pause & exit /b 1)
start "MiseMate server" cmd /k npm run server
start "MiseMate client" cmd /k npm run client
