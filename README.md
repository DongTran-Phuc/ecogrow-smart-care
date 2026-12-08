# EcoGrow Smart Care — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (ESP32 + Web Dashboard)

**EcoGrow Smart Care** là hệ thống IoT theo dõi cảm biến môi trường, tự động điều chỉnh lượng nước theo thời tiết thực tế, hẹn lịch tưới và điều khiển van điện từ kết nối **ESP32** từ xa qua giao thức **MQTT**.

## Cấu trúc dự án

```text
ecogrow-smart-care/
├── dashboard/                  # Giao diện Web Dashboard (HTML/CSS/JS thuần, Light & Dark Mode)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── firmware/                   # Mã nguồn Arduino/C++ nạp cho mạch ESP32
│   └── esp32_firmware_sample.ino
├── docs/                       # Tài liệu kiến trúc, sơ đồ chân GPIO & MQTT Topic
│   └── architecture.md
├── netlify.toml                # Cấu hình publish thư mục dashboard/ khi deploy lên Netlify
└── README.md
```

## Tính năng chính của mục `dashboard/`

- **Theo dõi cảm biến thời gian thực:** Độ ẩm đất từng vùng, nhiệt độ, độ ẩm không khí, ánh sáng (lux), cảm biến mưa, lưu lượng nước (L/phút), tổng lượng nước trong ngày và mực nước bồn (%).
- **Điều khiển 3 van điện từ độc lập:** Bật/tắt thủ công, chọn nhanh thời lượng (5/10/15/30 phút) có đếm ngược, cài ngưỡng tự tưới & tự ngắt theo độ ẩm đất, nút **Dừng tất cả** khẩn cấp.
- **Tự chỉnh theo thời tiết thực (Open-Meteo API):** Hoãn tưới khi trời mưa hoặc xác suất mưa cao; tăng +25% khi nắng nóng (>34°C); giảm -30% khi mát ẩm; tránh tưới buổi trưa nắng gắt.
- **Lên lịch tưới & Biểu đồ phân tích:** Tạo lịch lặp theo thứ (`T2–CN`), biểu đồ 24h & 7 ngày (Chart.js), nhật ký hoạt động chi tiết.
- **Chế độ Sáng / Tối:** Nền trắng khung xanh lá thiên nhiên tươi mát (Light Mode) và nền đen rừng sâu viền xanh ngọc (Dark Mode).
- **Mô phỏng ESP32 & Kết nối MQTT thật:** Thử nghiệm ngay trên trình duyệt bằng chế độ Mô phỏng, hoặc tắt mô phỏng để kết nối tới MQTT Broker (`wss://...`).

## Chạy thử trên máy cá nhân

```powershell
python -m http.server 8765 --directory dashboard
```

Sau đó mở trình duyệt tại `http://localhost:8765`.

## Kết nối ESP32 & Triển khai lên Netlify

1. Nạp file `firmware/esp32_firmware_sample.ino` vào ESP32 (cài sẵn các thư viện `PubSubClient`, `ArduinoJson`, `DHT sensor library`).
2. Cấu hình cùng **MQTT Broker** và **Topic Prefix** (`ecogrow/esp32`) giữa ESP32 và mục **Kết nối ESP32 (MQTT)** trên web.
3. File `netlify.toml` đã cấu hình sẵn `publish = "dashboard"` — chỉ cần kết nối repo GitHub này với Netlify là trang web hoạt động trực tuyến qua HTTPS và điều khiển được ESP32 qua `wss://` mà không cần web MQTT riêng.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/DongTran-Phuc/ecogrow-smart-care)

Xem thêm chi tiết tại [docs/architecture.md](docs/architecture.md).
