@echo off
title Ferragista Juca - MySQL
cd /d "%~dp0"
cls

echo ==========================================
echo      Ferragista Juca - MySQL
echo ==========================================
echo.

REM Iniciar Ollama em background se não estiver rodando
tasklist /FI "IMAGENAME eq ollama.exe" 2>NUL | find /I "ollama.exe" >NUL
if "%ERRORLEVEL%"=="1" (
    echo Iniciando Ollama (IA local)...
    start "" ollama serve >nul 2>&1
    timeout /t 2 /nobreak >nul
)

REM Inicializar banco MySQL
call npm run db:init:mysql

echo.
echo Iniciando servidor com MySQL...
echo.

start "" npm run dev:mysql

timeout /t 3 /nobreak >nul

echo Abrindo navegador...
start "" http://localhost:8080

echo.
echo Pressione qualquer tecla para sair...
pause >nul
exit /b 0
