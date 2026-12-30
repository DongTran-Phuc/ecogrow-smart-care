# Vận hành, Kiểm thử & Quy trình Phát triển — EcoGrow Smart Care

> **Phạm vi tài liệu:** Kết hợp **Phần I (Hướng dẫn vận hành & kiểm thử sản phẩm trên Web)** và **Phần II (Quy trình Git/CI-CD, chuẩn code MISRA-C:2012 & kiểm thử nhúng 2 lớp)**.

---

# Phần I — Vận hành & Kiểm thử trên Web Dashboard

## 1. Chế độ Thực tế vs Chế độ Giả lập
- **Chế độ Thực tế (mặc định khi mở Web):** Nhập `Username/Password` tài khoản **EMQX Cloud** để kết nối WSS `8084` và tự đồng bộ cấu hình đã lưu (`app/config`). Có nút **Đăng xuất** tại 3 nơi (Topbar, cuối Sidebar, *Cài đặt → Hệ thống*).
- **Chế độ Giả lập:** Bấm **Dùng thử Chế độ Giả lập** trên màn hình đăng nhập (hoặc bật công tắc trong tab *Chế độ Giả lập*) để chạy trọn lõi State Machine v2 trên trình duyệt kèm `30` ngày dữ liệu lịch sử mẫu và `4` lịch tưới mặc định (`Van 1: 06:00`, `Van 2: 06:15 & 17:15`, `Van 3: 06:30`). Khi tắt Giả lập, toàn bộ dữ liệu mẫu bị xóa sạch để không trộn với ESP32 thật.

## 2. Phân biệt 3 chế độ vận hành của từng van

| Chế độ | Điều kiện áp dụng | Khi nào mở van? | Tự chỉnh thời tiết & ẩm đất? |
| --- | --- | --- | --- |
| **Tự động thông minh (`Smart Auto`)** *(Khuyến nghị)* | **Bắt buộc có cảm biến ẩm đất** | Theo lịch hẹn làm khung chính; ngoài lịch chỉ cứu hạn khi **`≤ 25%`**. | **Có:** bỏ qua nếu đủ ẩm/mưa; mưa `≥ 70%` → tưới mồi `1/3` + chờ `60p`; `> 34°C` → `+25%`; mát ẩm → `-30%`; khóa trưa nắng `11h–14h > 33°C`. |
| **Theo lịch cố định (`Scheduled`)** | Mọi van (bắt buộc cho **van không cảm biến**) | Đúng giờ & thứ đã hẹn *(nếu có cảm biến vẫn cứu hạn `≤ 25%`)*. | **Không** — mở đúng phút cài sẵn (trần `30p`, van không cảm biến bỏ qua `ΔMoisture`). |
| **Thủ công (`Manual`)** | Bật/tắt trực tiếp hoặc **Dừng tất cả `15p`** | Ngay lúc người dùng thao tác. | **Không** — **Dừng tất cả `15p`** có ưu tiên #1 (Slide-to-Confirm). |

## 3. Luồng ra quyết định & 7 kịch bản thực tế theo khung giờ

*(Sơ đồ State Machine v2 chi tiết xem tại [irrigation-algorithm.md](irrigation-algorithm.md). Giả sử cấu hình Smart Auto `40%–72%`, lịch `06:00` `10` phút, khẩn cấp `25%`, ngưỡng mưa `70%`.)*

| # | Khung giờ & Tình huống | Hệ thống thực thi | Lý do |
| --- | --- | --- | --- |
| **1** | **06:00 — Nắng ráo (`30°C`, mưa `10%`), đất `36%`** | Tưới `100%` (`10p`, ngắt sớm ở `72%`) → chờ `12p` kiểm tra `ΔMoisture ≥ 4%`. | Đất khô, không có nguy cơ mưa. |
| **2** | **06:00 — Dự báo mưa `80%`, đất `32%`** | **Tưới mồi `1/3`** (~3p20s) → chờ ngấm `12p` → chờ mưa tối đa `60p`. | Cứu rễ nếu dự báo sai, tránh úng nếu mưa thật. |
| **3** | **Trong `60p` chờ mưa:** *đạt `73%` / mưa tụt `20%` / hết `60p` vẫn `80%`* | Hủy `2/3` / **Xả sớm `2/3`** / **Dừng ở `1/3` (*Rain Headroom*)**. | Chống ngập úng hoặc bù kịp khi trời tạnh. |
| **4** | **12:00 — Nắng gắt `36°C`, đất `38%`** | Hoãn lịch thường (`11h–14h > 33°C`). *(Nếu tụt `≤ 25%` vẫn cứu hạn ngay.)* | Tránh cháy lá, ưu tiên cứu rễ khi kiệt. |
| **5** | **15:00 — Đất tụt sâu `22%`** | Kích hoạt tưới khẩn cấp ngoài lịch (`+25%` vì `> 34°C`). | Cứu cây kịp thời khi khô bất thường. |
| **6** | **22:00 — Đất `38%` (`> 25%`)** | Giữ van đóng hoàn toàn, chờ lịch `06:00`. | Tránh đọng ẩm ban đêm gây nấm rễ. |
| **7** | **Mất Wi-Fi / Tắc van / Hết nước** | Mất Wi-Fi: ESP32 chạy **Offline-first** bình thường. Lỗi không tăng ẩm lần 1 → chờ `30p` thử lại; lần 2 → **`FAULT_LOCKED`** chờ Reset. | Đảm bảo an toàn thiết bị & cây trồng. |

## 4. Kiểm thử nhanh trên tab Chế độ Giả lập
*(Ghi chú: khối 8 nút kịch bản kiểm thử nhanh `#simTestActions` hiện đang được ẩn bằng `hidden aria-hidden="true"` trong `dashboard/index.html` để giao diện gọn khi trình bày; bỏ thuộc tính `hidden` khi cần chạy test tua nhanh `+15p`, đất khô `22%`, mưa `80%`, tắc van hoặc lỗi ADC `= 0`.)*

Các kịch bản chính kiểm tra được trên Web:
1. **Dừng khẩn cấp `15p`:** Bấm nút đỏ → trượt `Slide-to-Confirm` → xác nhận khóa mọi van + đếm ngược chữ trắng → trượt hủy sớm hoặc hết giờ sẽ kiểm tra lại điều kiện trước khi tiếp tục.
2. **Ngưỡng ẩm `≥ 10%` & hiệu chuẩn 2 điểm:** Mở *Cài đặt van* → kéo 2 thanh trượt sát nhau thấy bị chặn ở chênh `10%` → test *Đo không khí (`0%`)*, *Đo cốc nước (`100%`)* và *Bỏ qua / Mặc định (`3200/1200`)*.
3. **Lịch sử 31 ngày & bộ chọn 7 ngày:** Tab *Biểu đồ & Nhật ký* → *Chọn lịch* (ngày có dữ liệu rõ + chấm xanh, mất dữ liệu mờ), thử chọn > 7 ngày thấy tự kẹp đúng 7 ngày, bấm cột ngày xem đường cong độ ẩm `00h–23h`.

---

# Phần II — Quy trình Phát triển, Chuẩn MISRA-C & Kiểm thử Nhúng

## 5. Quy trình Git & Triển khai Cloudflare Pages / Netlify
- **Nhánh ổn định `main`:** tự deploy đồng thời lên **Cloudflare Pages** (`https://egrow32.pages.dev`) và **Netlify** (`https://egrow32.netlify.app`).
- **Tiết kiệm lượt build:** [netlify.toml](../netlify.toml) cấu hình `ignore = "git diff --quiet $CACHED_COMMIT_REF $COMMIT_REF -- dashboard/"` — chỉ build lại Web khi `dashboard/` thay đổi. Khi chỉ sửa `firmware/` hoặc `docs/`, thêm `[skip ci]` vào commit message.
- **Lưu ý PWA:** mỗi khi sửa tài nguyên tĩnh trong `dashboard/`, tăng `CACHE_NAME` trong [dashboard/sw.js](../dashboard/sw.js) (hiện **`ecogrow-v43`**).
- **Quy ước commit & bảo mật:** Conventional Commits (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`). Không bao giờ commit mật khẩu Wi-Fi/EMQX, `.env`, `*.exe`, `firmware/build/` hay `PROJECT_HANDOFF.md`.

## 6. Chuẩn lập trình Firmware (MISRA-C:2012 & Ganssle Standard)
Áp dụng cho toàn bộ mã trong `firmware/include/` và `firmware/src/`:
- **Tách lõi & cấu hình:** hằng số chữ `IN_HOA` có hậu tố kiểu (`U`, `UL`) tập trung tại [irrigation_config.h](../firmware/include/irrigation_config.h); header có include guard & comment Doxygen.
- **Kiểu dữ liệu & định dạng:** thụt lề `4 spaces`, dùng `stdint.h` (`uint8_t`, `uint16_t`, `uint32_t`) & `bool`; hàm không tham số ghi `(void)`; mọi nhánh `if/else/for/while` có `{ }`.
- **An toàn bộ nhớ & luồng:** kiểm tra `NULL` và biên chỉ số ngay đầu hàm; **1 điểm `return` duy nhất** mỗi hàm; **zero heap allocation** (`malloc`/`String` bị cấm trong vòng lặp chính); so sánh `millis()` chống tràn 32-bit `(uint32_t)(now_ms - start_ms) >= duration_ms`.

## 7. Quy trình kiểm thử 2 lớp (Host + Target ESP32)

### Lớp 1 — Host Unit Test C99 (GCC nghiêm ngặt, bắt buộc `0` warning)
```powershell
gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes `
  -I firmware/include firmware/src/irrigation_ctrl.c firmware/test/test_irrigation_ctrl.c -o firmware/test/test_irrigation_ctrl.exe
.\firmware\test\test_irrigation_ctrl.exe
```
Kết quả bắt buộc: `ALL MISRA-C v2 IRRIGATION TESTS PASSED (6 zones).`

### Lớp 2 — Biên dịch, nạp & test phần cứng trên ESP32 thật (`Arduino CLI`)
- **Môi trường xác thực:** `Arduino CLI 1.6.0`, lõi `esp32:esp32` v3.3.8, `PubSubClient@2.8.0`, `ArduinoJson@7.4.3`.
- **Kiểm tra cổng & chip:** `python firmware/test/check_esp32_connection.py --port COM3` (`ESP32-D0WD-V3 rev v3.1`, Flash `4MB`, `CP210x`).
- **Khuyến nghị build & nạp:** dùng `PartitionScheme=min_spiffs` (nâng vùng APP `1.31MB → 1.9MB`) và `UploadSpeed=115200` (ổn định cáp CP210x).
- **Test phần cứng riêng 6 kênh:** dùng [esp32_hardware_test.ino](../firmware/esp32_hardware_test/esp32_hardware_test.ino) qua Serial `115200 baud` (`R1..R6 ON/OFF`, `SWEEP`, `STOP`, `ADC`, `STREAM ON`).
