# Quy trình Phát triển & Chuẩn Code Nhúng (SCM & MISRA-C:2012)

Tài liệu này áp dụng các nguyên tắc **Source Configuration Management (SCM)**, **MISRA-C:2012** và **Ganssle's Firmware Development Standard** cho dự án **EcoGrow Smart Care**.

---

## 1. Quy trình quản lý mã nguồn (Git & Branching)

- **`main`:** Nhánh ổn định, sẵn sàng chạy thực tế. Mọi commit đẩy lên `main` sẽ tự động kích hoạt Netlify triển khai lại thư mục `dashboard/`.
- **Nhánh phát triển (`feature/<ten>`, `fix/<ten>`):** Khi làm tính năng mới hoặc sửa lỗi, tạo nhánh riêng từ `main`, kiểm thử xong mới gộp (`merge`) lại vào `main`:
  ```powershell
  git checkout -b feature/ten-tinh-nang
  # Chỉnh sửa & chạy kiểm thử GCC trên máy host
  git add <file>
  git commit -m "feat(firmware): mo ta ngan gon"
  git checkout main
  git merge feature/ten-tinh-nang
  git push origin main
  ```
- **Quy ước commit (Conventional Commits):** `feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`, `test(...)`, `chore(...)`.
- **File chỉ lưu cục bộ (không đẩy lên GitHub):** `.netlify/`, `.env`, file build `*.exe`, `firmware/build/`, và các ghi chú nội bộ cá nhân được liệt kê trong `.gitignore`.

---

## 2. Chuẩn lập trình Firmware (MISRA-C:2012 & Ganssle Standard)

Mọi mã nguồn C trong `firmware/include/` và `firmware/src/` bắt buộc tuân thủ:

1. **Tách giao diện & cài đặt:**
   - Prototype, kiểu dữ liệu công khai và tài liệu `@brief/@param/@return` đặt trong file `.h` có include guard (`#ifndef ... #define ... #endif`).
   - Hằng số đặt chữ `IN_HOA`, gắn hậu tố kiểu (`U`, `UL`), không dùng số "ma" (magic numbers) rải rác.
2. **Định dạng & Kiểu dữ liệu chặt chẽ:**
   - Dùng `4 dấu cách` (spaces), **không dùng Tab**.
   - Dùng kiểu kích thước cố định trong `<stdint.h>` (`uint8_t`, `uint16_t`, `uint32_t`) và `<stdbool.h>` (`bool`), tránh `int` phụ thuộc kiến trúc.
   - Mọi hàm không tham số ghi rõ `(void)`.
3. **An toàn luồng điều khiển & Bộ nhớ:**
   - Mọi lệnh `if`, `else`, `for`, `while` đều phải có dấu ngoặc nhọn `{ }`.
   - Kiểm tra con trỏ `NULL` và kiểm tra biên chỉ số (`zone_id < IRRIGATION_ZONE_COUNT`) ở đầu hàm; mỗi hàm trả về qua 1 điểm thoát (`return status;`).
   - Không cấp phát bộ nhớ động (`malloc`, `free`, `Arduino String`) trong vòng lặp chính để tránh phân mảnh RAM trên ESP32; dùng buffer `char[]` kích thước cố định (`snprintf`, `strncmp`).
   - Tính thời gian chờ kiểu an toàn khi tràn `millis()` (`uint32_t` wraparound): `(uint32_t)(now_ms - start_ms) >= duration_ms`.

---

## 3. Quy trình Build & Kiểm thử 2 lớp (Host + Target)

### Lớp 1 — Kiểm thử logic C thuần trên máy tính (Host Testing bằng GCC)
Trước khi nạp xuống mạch thật, toàn bộ logic điều khiển van, chuyển đổi ADC và bộ đếm thời gian được biên dịch nghiêm ngặt theo chuẩn C99 và chạy unit test trên máy host:

```powershell
gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes `
  -I firmware/include `
  firmware/src/irrigation_ctrl.c `
  firmware/test/test_irrigation_ctrl.c `
  -o firmware/test_runner.exe

.\firmware\test_runner.exe
```

Yêu cầu đạt: **0 cảnh báo (warning)** và tất cả assert đều pass.

### Lớp 2 — Biên dịch & Nạp lên ESP32 (Target Testing)
1. Mở `firmware/esp32_firmware_sample.ino` bằng Arduino IDE (thư mục `firmware/` chứa sẵn `include/` và `src/`).
2. Cài đúng 2 thư viện: `PubSubClient` và `ArduinoJson`.
3. Nạp lên **ESP32 DevKit V1**, mở Serial Monitor `115200 baud` và kiểm tra đóng/mở relay + gửi gói JSON từ https://ecogrow-smart-care.netlify.app.
