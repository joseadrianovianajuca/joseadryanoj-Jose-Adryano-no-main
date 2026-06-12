@echo off
title Ferragista Juca
cd /d "%~dp0"
cls

echo ==========================================
echo      Ferragista Juca - Inicializando
echo ==========================================
echo.

REM Verifica se já está rodando
netstat -ano 2>NUL | findstr "8080" >NUL
if "%ERRORLEVEL%"=="0" (
    echo App já está rodando em http://localhost:8080
    goto :open_browser
)

REM Iniciar Ollama em background se não estiver rodando
tasklist /FI "IMAGENAME eq ollama.exe" 2>NUL | find /I "ollama.exe" >NUL
if "%ERRORLEVEL%"=="1" (
    echo Iniciando Ollama (IA local)...
    start "" ollama serve >nul 2>&1
    timeout /t 2 /nobreak >nul
)

REM Inicializar banco (padrao SQLite)
echo Inicializando banco de dados...
call npm run db:init

REM Iniciar servidor
echo Iniciando servidor...
start "" npm run start

REM Aguardar servidor ficar pronto
echo Aguardando servidor...
for /l %%i in (1,1,30) do (
    netstat -ano 2>NUL | findstr ":8080" >NUL
    if "%ERRORLEVEL%"=="0" (
        goto :open_browser
    )
    timeout /t 1 /nobreak >NUL
)

echo.
echo Erro: o servidor nao iniciou em http://localhost:8080
echo Verifique se apareceu algum erro no terminal do npm.
pause
exit /b 1

:open_browser
timeout /t 1 /nobreak >NUL
echo Abrindo navegador...
start "" http://localhost:8080

echo.
echo App está rodando em http://localhost:8080
pause >nul
exit /b 0