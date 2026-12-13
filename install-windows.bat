@echo off
setlocal
echo ========================================================
echo   AppleFX 1.2.5 - Direct Windows CEP Installer
echo ========================================================
echo.

set "DEST=%APPDATA%\Adobe\CEP\extensions\com.applefx.panel"

echo [1/2] Enabling Adobe CEP PlayerDebugMode (CSXS 7 - 12)...
for %%V in (7 8 9 10 11 12) do (
    reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
)

echo [2/2] Copying AppleFX extension to:
echo       %DEST%
if exist "%DEST%" rmdir /s /q "%DEST%"
mkdir "%DEST%"

xcopy /E /I /Y "%~dp0CSXS" "%DEST%\CSXS" >nul
xcopy /E /I /Y "%~dp0ui" "%DEST%\ui" >nul
xcopy /E /I /Y "%~dp0host" "%DEST%\host" >nul

echo.
echo [SUCCESS] AppleFX 1.2.5 installed!
echo Restart Adobe After Effects and open:
echo   Window ^> Extensions ^> AppleFX
echo.
pause
