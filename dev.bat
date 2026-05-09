@echo off
echo ==========================================
echo   Thailand Sport Game - Backend Dev Mode
echo ==========================================
echo.
echo Starting Backend and Game Server...
echo.

start "TSG Backend" cmd /c "npm run start:backend"
start "TSG Game Server" cmd /c "npm run start:game-server"

echo Services have been launched in separate windows.
echo - Backend: http://localhost:3000
echo - Game Server: http://localhost:3001 (WebSocket)
echo.
pause
