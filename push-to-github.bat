@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==================================================
echo   STUDIO MARTIN QUAN - CAP NHAT & DAY LEN GITHUB
echo ==================================================
echo.
echo [1/3] Dang nen anh/video va cap nhat danh sach album...
python "%~dp0scripts\build_gallery.py"
if errorlevel 1 (
    echo [LOI] Khong xu ly duoc anh. Hay kiem tra Python va FFmpeg.
    pause
    exit /b 1
)

echo.
echo [2/3] Dang dong goi thay doi Git...
git add -A
git diff --cached --quiet
if errorlevel 1 (
    git commit -m "Cap nhat portfolio Studio Martin Quan"
) else (
    echo Khong co thay doi moi can commit, tiep tuc day len GitHub...
)

echo.
echo [3/3] Dang day len GitHub Pages (https://studiomartinquan.github.io)...
echo (Lan dau se hien cua so dang nhap GitHub - hay dang nhap tai khoan studioMartinQuan)
echo.
git push -u origin main
if errorlevel 1 (
    echo.
    echo [LOI] Day len GitHub that bai. Hay kiem tra da dang nhap dung tai khoan studioMartinQuan chua.
    pause
    exit /b 1
)

echo.
echo ==================================================
echo   THANH CONG!
echo   Cho 1-2 phut roi mo: https://studiomartinquan.github.io
echo ==================================================
pause
