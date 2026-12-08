@echo off
setlocal
cd /d "%~dp0"
echo.
echo   Klassenpegel wird lokal gestartet ...
echo   Danach oeffnet sich http://localhost:8080 im Browser.
echo   Dieses Fenster offen lassen, solange die App laeuft.
echo.
where py >nul 2>nul
if %errorlevel%==0 (
  start "Klassenpegel Server" /D "%~dp0" cmd /k py -m http.server 8080
) else (
  start "Klassenpegel Server" /D "%~dp0" cmd /k python -m http.server 8080
)
timeout /t 2 /nobreak >nul
start "" "http://localhost:8080"
endlocal
