# Quy trình Phát triển, Chuẩn Code Nhúng & Triển khai (SCM + MISRA-C)

Tài liệu này quy định tiêu chuẩn quản lý mã nguồn (**SCM**), chuẩn lập trình nhúng **MISRA-C:2012 & Ganssle Standard**, quy trình kiểm thử 2 lớp và quy ước triển khai / tiết kiệm hạn mức build trên **Cloudflare Pages & Netlify** cho **EcoGrow Smart Care**.

---

## 1. Quy trình Git & Triển khai Cloudflare Pages / Netlify

- **`main`:** Nhánh ổn định. Khi đẩy code lên `main`, hệ thống tự động triển khai đồng thời lên 2 nền tảng:
  - **Cloudflare Pages (`https://egrow32.pages.dev`):** Kết nối trực tiếp nhánh `main` GitHub, `destination_dir: dashboard` (không cần build command).
  - **Netlify (`https://egrow32.netlify.app`):** Tự kiểm tra thay đổi thông qua [netlify.toml](../netlify.toml):
    ```toml
    [build]
      publish = "dashboard"
      ignore = "git diff --quiet $CACHED_COMMIT_REF $COMMIT_REF -- dashboard/"
    ```
- **Quy tắc tiết kiệm lượt deploy:**
  - Nếu chỉ chỉnh sửa `firmware/`, `docs/` hoặc `README.md`, thêm **`[skip ci]`** vào cuối commit message để bỏ qua build không cần thiết.
  - Khi gộp nhiều thay đổi trên `dashboard/`, nên kiểm thử kỹ trên máy cục bộ (`python -m http.server 8765 --bind 0.0.0.0 --directory dashboard`) rồi mới commit & push **1 lần duy nhất**, kèm tăng phiên bản `CACHE_NAME` trong [dashboard/sw.js](../dashboard/sw.js) (hiện tại là `ecogrow-v31`).
- **Quy ước commit (Conventional Commits):** `feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`, `test(...)`, `chore(...)`.
- **Tệp không đưa lên Git (`.gitignore`):** `.netlify/`, `.env`, file biên dịch `*.exe`, thư mục tạm `firmware/build/`, và tài liệu bàn giao cá nhân `PROJECT_HANDOFF.md` (tuyệt đối không commit mật khẩu Wi-Fi hay EMQX lên repository).

---

## 2. Chuẩn lập trình Firmware (MISRA-C:2012 & Ganssle Standard)

Toàn bộ mã nguồn C trong `firmware/include/` và `firmware/src/` bắt buộc tách biệt khỏi lớp Arduino API và tuân thủ:

1. **Tách giao diện & hằng số cấu hình:**
   - Hằng số đặt chữ `IN_HOA` có hậu tố kiểu (`U`, `UL`), không dùng số "ma" rải rác trong logic; toàn bộ định nghĩa tập trung tại [irrigation_config.h](../firmware/include/irrigation_config.h).
   - Header dùng include guard `#ifndef ... #define ... #endif` và ghi chú Doxygen (`@brief`, `@param`, `@return`).
2. **Định dạng & Kiểu dữ liệu chặt chẽ:**
   - Thụt lề bằng `4 dấu cách` (spaces), không dùng Tab.
   - Bắt buộc dùng kiểu kích thước cố định từ `<stdint.h>` (`uint8_t`, `uint16_t`, `uint32_t`) và `<stdbool.h>` (`bool`), tránh `int` phụ thuộc kiến trúc.
   - Mọi hàm không có tham số khai báo tường minh `(void)`.
3. **An toàn bộ nhớ & Luồng điều khiển:**
   - Mọi nhánh `if`, `else`, `for`, `while` bắt buộc có dấu ngoặc nhọn `{ }`.
   - Kiểm tra con trỏ `NULL` và biên chỉ số (`zone_id < IRRIGATION_ZONE_COUNT`) ngay đầu hàm; mỗi hàm chỉ thoát qua **1 điểm `return`** duy nhất (kể cả `irrigation_step()`).
   - **Không cấp phát bộ nhớ động** (`malloc`, `calloc`, `Arduino String`) trong vòng lặp chính; dùng mảng ký tự cố định (`snprintf`, `memcpy`, `strncmp`).
   - Phép so sánh thời gian bắt buộc chống tràn `millis()` 32-bit: `(uint32_t)(now_ms - start_ms) >= duration_ms`.
   - Đã loại bỏ hoàn toàn API cũ v1 (`irrigation_evaluate_auto_zone`) và trường/macro `night_guard` không dùng tới để lõi chỉ duy trì duy nhất State Machine v2 sạch, đồng nhất với Web.

---

## 3. Quy trình Kiểm thử 2 lớp (Host Testing + Target Testing)

### Lớp 1 — Kiểm thử lõi C99 trên máy tính (GCC Host Testing)
Mọi thay đổi trong `irrigation_config.h`, `irrigation_ctrl.h` hoặc `irrigation_ctrl.c` phải biên dịch sạch với bộ cờ cảnh báo nghiêm ngặt nhất của GCC (`0` warning, `0` error) cho đủ **`6` vùng tưới**:

```powershell
gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes `
  -I firmware/include `
  firmware/src/irrigation_ctrl.c `
  firmware/test/test_irrigation_ctrl.c `
  -o firmware/test/test_irrigation_ctrl.exe

.\firmware\test\test_irrigation_ctrl.exe
```

Kết quả bắt buộc: `ALL MISRA-C v2 IRRIGATION TESTS PASSED (6 zones).`

*(Phạm vi kiểm thử hiện bao gồm: khởi tạo/NULL guards, quy đổi & trung bình ADC mặc định và hiệu chuẩn 2 điểm từng van, chống tràn `millis()`, khóa chênh ngưỡng ẩm `≥ 10%`, kiểm tra biên tham số `system/config`, hàng đợi tuần tự, tưới mồi `1/3` 3 kết cục, lỗi 2 tầng + phát hiện mưa phần mềm, khóa trưa nắng + cứu hạn `≤ 25%`, dừng khẩn cấp `15p` offline + chạy tiếp có điều kiện, chế độ `smartMode` / van không cảm biến, và **lõi lịch sử telemetry 7 ngày (`ring buffer`, tích lũy giây chính xác qua tràn `millis()`, trung bình độ ẩm theo giờ, xuất JSON tĩnh `≤ 781 B`)**.)*

### Lớp 2 — Biên dịch & Nạp lên ESP32 thật (`Arduino CLI` + Serial Verification)
- **Môi trường chuẩn đã xác thực:** `Arduino CLI 1.6.0`, lõi `esp32:esp32` v3.3.8, 2 thư viện `PubSubClient@2.8.0` và `ArduinoJson@7.4.3`.
- **Kiểm tra chip & cổng COM trước khi nạp:** `python firmware/test/check_esp32_connection.py --port COM3` (chip đã xác thực: `ESP32-D0WD-V3 rev v3.1`, Flash `4MB`, cầu USB-UART `CP210x`).
- **Quy trình nạp ổn định trên `COM3`:** Khi cáp USB/CP210x dễ rớt gói ở tốc độ cao, luôn ép tốc độ nạp `UploadSpeed=115200`. Vì bản build trước đã dùng ~`85%` phân vùng APP mặc định (`1.31MB`), khuyến nghị tùy chọn **`PartitionScheme=min_spiffs`** (mở rộng APP lên **`1.9MB`**, vẫn đủ NVS `20KB` cho `ecogrow_hist`):
  ```powershell
  arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs firmware/build/esp32_firmware_sample
  arduino-cli upload -p COM3 --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs,UploadSpeed=115200 firmware/build/esp32_firmware_sample
  ```
- **Kiểm thử phần cứng độc lập (tùy chọn khi đấu mạch mới):** Dùng sketch [esp32_hardware_test.ino](../firmware/esp32_hardware_test/esp32_hardware_test.ino) (đã hỗ trợ đủ **6 kênh Relay** & **6 kênh ADC1**, không còn lỗi mảng 3 phần tử) qua Serial `115200 baud` để test từng Relay (`R1..R6 ON/OFF`, `SWEEP`, `STOP`), đọc raw ADC (`ADC`, `STREAM ON`) và kiểm tra khoảng hiệu chuẩn `SOIL_DRY_RAW` / `SOIL_WET_RAW`.
