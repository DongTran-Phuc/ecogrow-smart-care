# EcoGrow Smart Care — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (ESP32 + Web Dashboard)

**EcoGrow Smart Care** là hệ thống IoT kết hợp **đo độ ẩm đất trực tiếp tại gốc cây** (ESP32 + 3 cảm biến độ ẩm đất + 3 van điện từ 12V) với **dự báo thời tiết thực tế (Open-Meteo API)** để tự chỉnh lượng nước, hẹn lịch tưới và điều khiển từ xa qua **MQTT**.

- **Web Dashboard trực tuyến:** https://ecogrow-smart-care.netlify.app
- **Tài liệu bàn giao & Danh sách linh kiện:** [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md)

## Cấu trúc dự án

```text
ecogrow-smart-care/
├── dashboard/                  # Giao diện Web Dashboard (HTML/CSS/JS thuần, Light & Dark Mode)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── firmware/                   # Mã nguồn Arduino/C++ tinh gọn cho ESP32 (3 van + 3 cảm biến đất)
│   └── esp32_firmware_sample.ino
├── docs/                       # Tài liệu kiến trúc, sơ đồ chân GPIO & MQTT Topic
│   └── architecture.md
├── netlify.toml                # Cấu hình publish thư mục dashboard/ khi deploy lên Netlify
├── PROJECT_HANDOFF.md          # Tóm tắt dự án, BOM linh kiện & ghi chú kỹ thuật
└── README.md
```

## Tính năng chính của mục `dashboard/`

- **Theo dõi thực tế & thời tiết:** Độ ẩm đất từng vùng từ ESP32, nhiệt độ/độ ẩm không khí/dự báo mưa từ **Open-Meteo**, cùng lưu lượng nước (L/phút), tổng lượng nước trong ngày và mực nước bồn (%).
- **Điều khiển 3 van điện từ độc lập:** Bật/tắt thủ công, chọn nhanh thời lượng (5/10/15/30 phút) có đếm ngược, cài ngưỡng tự tưới & tự ngắt theo độ ẩm đất, nút **Dừng tất cả** khẩn cấp.
- **Tự chỉnh theo thời tiết thực (Open-Meteo API):** Hoãn tưới khi xác suất mưa cao; tăng +25% khi nắng nóng (>34°C); giảm -30% khi mát ẩm; tránh tưới buổi trưa nắng gắt.
- **Lên lịch tưới & Biểu đồ phân tích:** Tạo lịch lặp theo thứ (`T2–CN`), biểu đồ 24h & 7 ngày (Chart.js), nhật ký hoạt động chi tiết.
- **Chế độ Sáng / Tối:** Nền trắng khung xanh lá thiên nhiên tươi mát (Light Mode) và nền đen rừng sâu viền xanh ngọc (Dark Mode).
- **Mô phỏng ESP32 & Kết nối MQTT thật:** Thử nghiệm ngay trên trình duyệt bằng chế độ Mô phỏng, hoặc tắt mô phỏng để kết nối tới MQTT Broker (`wss://...`).

## Phần cứng & Nạp code ESP32

- **Phần cứng cốt lõi:** ESP32 DevKit V1, Module Relay 4 kênh 5V, 3 Van điện từ 12V DC (NC), 3 Cảm biến độ ẩm đất điện dung (`GPIO 34, 35, 32`), nguồn 12V + hạ áp LM2596 (5V) + Diode 1N4007. *(Không cần gắn thêm cảm biến nhiệt độ hay cảm biến mưa ngoài trời nhờ đã lấy từ Open-Meteo.)*
- **Cài đặt Firmware:** Nạp [firmware/esp32_firmware_sample.ino](firmware/esp32_firmware_sample.ino) bằng Arduino IDE (chỉ cần cài 2 thư viện `PubSubClient` và `ArduinoJson`).
- **Đồng bộ MQTT:** Cấu hình cùng **MQTT Broker** và **Topic Prefix** (`ecogrow/esp32`) giữa ESP32 và mục **Kết nối ESP32 (MQTT)** trên web.

## Chạy thử trên máy cá nhân

```powershell
python -m http.server 8765 --directory dashboard
```

Sau đó mở trình duyệt tại `http://localhost:8765`.

## Triển khai lên Netlify

File `netlify.toml` đã cấu hình sẵn `publish = "dashboard"` — mọi thay đổi đẩy lên nhánh `main` sẽ tự động cập nhật trang web trực tuyến qua HTTPS và kết nối ESP32 qua `wss://` mà không cần web MQTT riêng.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/DongTran-Phuc/ecogrow-smart-care)

Xem thêm chi tiết tại [docs/architecture.md](docs/architecture.md) và [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md).
