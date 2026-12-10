# EcoGrow Smart Care — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (ESP32 + Web Dashboard)

**EcoGrow Smart Care** là hệ thống IoT kết hợp **đo độ ẩm đất trực tiếp tại gốc cây** (ESP32 + 3 cảm biến độ ẩm đất + 3 van điện từ 12V) với **dự báo thời tiết thực tế (Open-Meteo API)** để tự chỉnh lượng nước, hẹn lịch tưới và điều khiển từ xa qua **MQTT**.

- **Web Dashboard trực tuyến:** https://ecogrow-smart-care.netlify.app
- **Quy trình làm việc & Chuẩn code MISRA-C:** [docs/development_workflow.md](docs/development_workflow.md)
- **Kiến trúc & Bản đồ MQTT:** [docs/architecture.md](docs/architecture.md)

## Cấu trúc dự án

```text
ecogrow-smart-care/
├── dashboard/                      # Giao diện Web Dashboard (HTML/CSS/JS thuần, Light & Dark Mode)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── firmware/                       # Firmware nhúng chuẩn MISRA-C:2012 & Ganssle Standard
│   ├── include/
│   │   ├── irrigation_config.h     # Hằng số cấu hình, sơ đồ chân GPIO, buffer cố định
│   │   └── irrigation_ctrl.h       # Prototype & kiểu dữ liệu lõi điều khiển van
│   ├── src/
│   │   └── irrigation_ctrl.c       # Logic C99 thuần (chống tràn millis, hysteresis độ ẩm, kiểm tra biên/NULL)
│   ├── test/
│   │   ├── test_irrigation_ctrl.c  # Unit test chạy bằng GCC trên máy tính
│   │   └── check_esp32_connection.py # Script Python kiểm tra cổng COM, esptool flash-id & Serial ESP32
│   ├── esp32_hardware_test/
│   │   └── esp32_hardware_test.ino # Sketch kiểm tra phần cứng ESP32 (ADC, Relay sweep, Wi-Fi scan, MQTT)
│   └── esp32_firmware_sample.ino   # Sketch Arduino nạp cho ESP32
├── docs/                           # Tài liệu kiến trúc & quy trình SCM
│   ├── architecture.md
│   └── development_workflow.md
├── netlify.toml                    # Cấu hình publish thư mục dashboard/ khi deploy lên Netlify
└── README.md
```

## Tính năng chính của mục `dashboard/`

- **Theo dõi thực tế & thời tiết:** Độ ẩm đất từng vùng từ ESP32, nhiệt độ/độ ẩm không khí/dự báo mưa từ **Open-Meteo**, cùng lưu lượng nước (L/phút), tổng lượng nước trong ngày và mực nước bồn (%).
- **Điều khiển 3 van điện từ độc lập:** Bật/tắt thủ công, chọn nhanh thời lượng (5/10/15/30 phút) có đếm ngược, cài ngưỡng tự tưới & tự ngắt theo độ ẩm đất, nút **Dừng tất cả** khẩn cấp.
- **Nhận diện giống cây & Tự lên lịch theo độ ẩm đất:** Hỗ trợ chọn nhanh **16 giống cây/cỏ phổ biến** (Cỏ nhung Nhật, Cỏ lá gừng, Cỏ Bermuda, Rau ăn lá, Rau ăn quả, Hoa hồng, Hoa giấy, Phong lan, Bonsai, Sen đá/Xương rồng, Cây ăn quả...) hoặc **tự nhập tên cây/cỏ bất kỳ** — hệ thống nhận diện qua CSDL thực vật + suy luận ngôn ngữ + tra cứu Wikipedia (khi có mạng) để tự đề xuất ngưỡng độ ẩm đất tối ưu và tự tạo lịch tưới đồng bộ xuống ESP32 qua MQTT (`ecogrow/esp32/zone/{1..3}/config`).
- **Tự chỉnh theo thời tiết thực (Open-Meteo API):** Hoãn tưới khi xác suất mưa cao; tăng +25% khi nắng nóng (>34°C); giảm -30% khi mát ẩm; tránh tưới buổi trưa nắng gắt.
- **Lên lịch tưới & Biểu đồ phân tích:** Tạo lịch lặp theo thứ (`T2–CN`), biểu đồ 24h & 7 ngày (Chart.js), nhật ký hoạt động chi tiết.
- **Chế độ Sáng / Tối:** Nền trắng khung xanh lá thiên nhiên tươi mát (Light Mode) và nền đen rừng sâu viền xanh ngọc (Dark Mode).
- **Mô phỏng ESP32 & Kết nối MQTT thật:** Thử nghiệm ngay trên trình duyệt bằng chế độ Mô phỏng, hoặc tắt mô phỏng để kết nối tới MQTT Broker (`wss://...`).

## Phần cứng, Kiểm thử Host (GCC) & Nạp ESP32

- **Phần cứng cốt lõi:** ESP32 DevKit V1, Module Relay 4 kênh 5V, 3 Van điện từ 12V DC (NC), 3 Cảm biến độ ẩm đất điện dung (`GPIO 34, 35, 32`), nguồn 12V + hạ áp LM2596 (5V) + Diode 1N4007. *(Không cần gắn thêm cảm biến nhiệt độ hay cảm biến mưa ngoài trời nhờ đã lấy từ Open-Meteo.)*
- **Kiểm thử logic Firmware trên máy tính (GCC C99 nghiêm ngặt):**
  ```powershell
  gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes -I firmware/include firmware/src/irrigation_ctrl.c firmware/test/test_irrigation_ctrl.c -o firmware/test_runner.exe
  .\firmware\test_runner.exe
  ```
- **Kiểm tra kết nối & test phần cứng ESP32:**
  - Chạy `python firmware/test/check_esp32_connection.py --port COM3` để kiểm tra chip ESP32, Flash ID, MAC và Serial.
  - Mở [firmware/esp32_hardware_test/esp32_hardware_test.ino](firmware/esp32_hardware_test/esp32_hardware_test.ino) trong Arduino IDE (`115200 baud`) để test từng chân Relay (`R1 ON`, `R2 ON`, `R3 ON`, `SWEEP`, `STOP`), đọc ADC 3 cảm biến đất (`ADC`, `STREAM ON`), quét Wi-Fi (`WIFI`) và thử gói tin `MQTT`.
- **Nạp firmware chính lên ESP32:** Mở [firmware/esp32_firmware_sample.ino](firmware/esp32_firmware_sample.ino) bằng Arduino IDE (cài 2 thư viện `PubSubClient` và `ArduinoJson`), cấu hình Wi-Fi & MQTT Broker khớp với tab **Kết nối ESP32 (MQTT)** trên web.

## Chạy thử Web trên máy cá nhân

```powershell
python -m http.server 8765 --directory dashboard
```

Sau đó mở trình duyệt tại `http://localhost:8765`.

## Triển khai lên Netlify

File `netlify.toml` đã cấu hình sẵn `publish = "dashboard"` — mọi thay đổi đẩy lên nhánh `main` sẽ tự động cập nhật trang web trực tuyến qua HTTPS và kết nối ESP32 qua `wss://` mà không cần web MQTT riêng.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/DongTran-Phuc/ecogrow-smart-care)
