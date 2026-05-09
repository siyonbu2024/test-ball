@echo off
echo ==========================================
echo   Thailand Sport Game - First Time Setup
echo ==========================================
echo.
echo 1. Building Shared Libraries...
call nest build database

echo.
echo 2. Seeding Database...
cd apps/backend
call npm run seed
cd ../..

echo.
echo Setup Complete!
echo You can now run 'dev.bat' to start the services.
echo.
pause
