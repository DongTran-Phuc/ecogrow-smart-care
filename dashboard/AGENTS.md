# Quy tắc giao diện EcoGrow Dashboard

Áp dụng bắt buộc cho mọi thay đổi trong `dashboard/` (HTML/CSS/JS). Mục tiêu: **không có chữ bị cắt, không tràn ngang, không xuống dòng lẻ loi, không khoảng trống chết** trên mọi kích thước màn hình.

## 1. Không cắt chữ, không xuống dòng lẻ loi
- Pill/badge/nút ngắn (`Hệ số tưới`, `Đăng xuất`, `Đặt lại`…) luôn `white-space: nowrap`. Nếu không đủ chỗ → **chuyển phần tử phụ xuống hàng riêng**, không để chữ gãy 2 dòng.
- Dải cuộn ngang (giờ, ngày) phải hiển thị **số nguyên phần tử**: `flex: 0 0 calc((100% - (N-1)*gap)/N)` + `scroll-snap`. Không để phần tử thứ N+1 bị cắt giữa chữ.
- Không giữ chiều cao giữ chỗ cho nội dung rỗng (vd. dòng % mưa khi trời khô) → chỉ render khi có dữ liệu.

## 2. Không tràn ngang
- Kiểm tra ở 360, 390, 768, 1024, 1280, 1440px: `document.documentElement.scrollWidth <= clientWidth`, mọi phần tử nằm trong card cha.
- Con của flex/grid chứa text dài phải có `min-width: 0`. Không dùng `min-width` cứng (vd. 210px) cho `select`/`input`; dùng `width:100%` hoặc `flex: 1 1 <basis>` + `max-width`.
- Chuỗi dài (topic MQTT, URL) dùng `overflow-wrap: anywhere`.

## 3. Lưới nhiều cột cân bằng
- Không để cột mồ côi hoặc vùng trống > 250px. Với số card lẻ, gom card vào các cột (`.settings-col`) sao cho chiều cao hai cột tương đương.

## 4. Mobile (≤ 640px)
- Không bao giờ ép cột chữ < 140px; hàng dày đặc (thông tin + nút điều khiển) phải xếp dọc.
- Bảng (`.log-table`) chuyển thành thẻ xếp chồng; không cuộn ngang bảng trên điện thoại.
- Segmented control = lưới các cột bằng nhau, bo góc 14–16px (không dùng pill 999px khi bị wrap).

## 5. Phạm vi selector
- Quy tắc thu gọn riêng của topbar phải nhắm `#emergencyStopBtn`, **không** nhắm class dùng chung `.btn-emergency` (nút "Đặt lại" trong Cài đặt cũng dùng class này).

## 6. Topbar
- Desktop: tiêu đề 1 dòng (`views.*`). Mobile ≤ 600px: dùng tiêu đề ngắn `nav.*` (thuộc tính `title` giữ tên đầy đủ) qua `updatePageTitle()`; nút icon 32px.

## 7. Bắt buộc khác
- Không sửa `#authLoginOverlay`.
- Giữ đồng bộ Light/Dark và VI/EN (mọi chuỗi mới thêm vào cả hai bảng i18n trong `app.js`).
- Mỗi lần đổi tài nguyên tĩnh: tăng `CACHE_NAME` trong `sw.js`.
- Xác minh tại 360×800, 390×844, 1280×800 trên cả 8 view: 0 lỗi console, 0 tràn ngang, 0 chữ bị cắt.
