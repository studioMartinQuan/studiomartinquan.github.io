# STUDIO MARTIN QUÂN — Photography Portfolio

Website portfolio nhiếp ảnh tĩnh (HTML / CSS / JS) cho **Studio Martin Quân**, tối ưu sẵn ảnh WebP & video MP4 để tải siêu nhanh trên **GitHub Pages**.

- **Website:** `https://studiomartinquan.github.io`
- **Hotline / Zalo:** `098 668 9213`
- **Địa chỉ:** Chung cư Flora Mizuki, Tháp MP1, Đường số 1, Xã Bình Hưng, Huyện Bình Chánh, TP.HCM

---

## 1. Cách thêm album ảnh hoặc clip video mới

Cấu trúc dự án giữ nguyên toàn bộ ảnh/video gốc trên máy (Git tự bỏ qua file gốc nặng qua `.gitignore` và chỉ đẩy bản đã nén trong `assets/`):

1. **Thêm ảnh hoặc video:**
   - Copy ảnh (`.jpg`, `.png`, `.webp`) hoặc **clip video** (`.mp4`, `.mov`, `.webm`) vào bất kỳ thư mục album nào (hoặc tạo thư mục album mới ngay tại `D:\Web_StudioMartinQuan\Ten_Concept_Moi\`).
   - *Lưu ý video:* GitHub giới hạn mỗi file < 100 MB, đẹp nhất là clip ngắn 10–60 giây.
2. **Nén & cập nhật web:** Bấm đúp vào file `update-gallery.bat` (hoặc chạy `python scripts/build_gallery.py`).
   - Ảnh được tự nén thành 2 bản WebP (`thumb` ≤ 900px và `full` ≤ 1800px).
   - Video được tự nén sang MP4 chuẩn web H.264 `faststart` + tự cắt ảnh bìa WebP + hiện nút Play trong album & phát full màn hình trong Lightbox.
3. **Đẩy lên GitHub Pages:**
   ```bash
   git add .
   git commit -m "Cap nhat album moi"
   git push -u origin main
   ```

---

## 2. Tùy chỉnh Banner chuyển động (Slideshow hoặc Video nền)

Mở `albums-config.json`, mục `"hero"`:
- **Chạy Slideshow nhiều ảnh (mặc định):** Chỉnh danh sách `"slides"` (chọn `albumFolder`, `imageIndex`, và góc căn ảnh `position` như `"center 15%"`) và tốc độ chuyển `"intervalMs"` (mặc định `5500` = 5.5 giây).
- **Chạy Video nền cho Banner:** Chỉ cần bỏ 1 file `hero.mp4` (hoặc `banner.mp4`) ngay tại thư mục `D:\Web_StudioMartinQuan\` (hoặc điền đường dẫn vào `"videoFile"`), rồi chạy `update-gallery.bat`. Web sẽ tự nén và phát video lặp mượt làm nền banner.

---

## 3. Tùy chỉnh tên album, thứ tự hoặc link Facebook / Instagram

Mở `albums-config.json`:
- `site.facebookUrl`, `site.instagramUrl`: Dán link Facebook / Instagram vào (để trống `""` thì nút tự ẩn).
- `albums`: Chỉnh `title`, `category` (`Studio` / `Outdoor`), `tag`, `order`, `coverIndex`, hoặc `"hidden": true`.

Sau khi sửa `albums-config.json`, chạy lại `update-gallery.bat`.
