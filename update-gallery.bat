@echo off
chcp 65001 >nul
echo ============================================
echo   STUDIO MARTIN QUAN - CAP NHAT ALBUM ANH
echo ============================================
echo.
python "%~dp0scripts\build_gallery.py" %*
if errorlevel 1 (
    echo.
    echo [LOI] Co van de khi xu ly anh. Hay kiem tra Python va FFmpeg.
    pause
    exit /b 1
)
echo.
echo Hoan tat! Ban co the mo index.html de xem hoac push len GitHub Pages.
pause
