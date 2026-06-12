@echo off
title Ferragista Juca - SQLite
cd /d "%~dp0"

echo ==========================================
echo      Ferragista Juca - SQLite
echo ==========================================
echo.

REM Inicializar banco SQLite
call npm run db:init:sqlite

echo.
echo Iniciando servidor...
echo Acesse: http://localhost:8080
echo.

REM Iniciar app
call npm run dev

pause
