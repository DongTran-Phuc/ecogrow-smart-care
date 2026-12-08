# EcoGrow Smart Care — Tài liệu Tóm tắt & Bàn giao Phiên làm việc (Handoff)

> **Dành cho AI ở phiên làm việc mới:** Hãy đọc file này đầu tiên để nắm toàn bộ ngữ cảnh dự án, kiến trúc, link triển khai, phần cứng đã chốt và các quy ước kỹ thuật đã thống nhất.

---

## 1. Thông tin tổng quan dự án

- **Tên dự án:** EcoGrow Smart Care (`ecogrow-smart-care`)
- **Hướng thiết kế đã chốt:** Kết hợp **đo đất trực tiếp tại gốc cây** (ESP32 + 3 cảm biến độ ẩm đất + 3 van điện từ) với **dự báo thời tiết Internet** (Open-Meteo API trên Web) để không phải lắp thêm cảm biến nhiệt độ/mưa ngoài trời rườm rà.
- **Thư mục cục bộ:** `d:\Các môn học\Chyên ngành\HTNhung\ecogrow-smart-care\`
- **GitHub Repo (nhánh `main`):** https://github.com/DongTran-Phuc/ecogrow-smart-care
- **Web Live trên Netlify:** https://ecogrow-smart-care.netlify.app
- **Netlify Project ID (`siteId`):** `df4fc09d-e9d4-4707-9317-093ecb167081`
- **Netlify Team Slug:** `dong-tran-phuc`

---

## 2. Những gì đã hoàn thành

### Cấu trúc mã nguồn hiện tại
```text
ecogrow-smart-care/
├── dashboard/                     # Web Dashboard (HTML/CSS/JS thuần, không cần Node build)
│   ├── index.html                 # Giao diện 6 màn hình + CDN Lucide, Chart.js, MQTT.js
│   ├── styles.css                 # Light Mode (nền trắng khung xanh lá) & Dark Mode (đen rừng sâu viền ngọc)
│   └── app.js                     # Logic cảm biến, van, lịch tưới, Open-Meteo API, MQTT Client, mô phỏng
├── firmware/
│   └── esp32_firmware_sample.ino  # Firmware ESP32 tinh gọn: 3 van + 3 cảm biến độ ẩm đất + MQTT
├── docs/
│   └── architecture.md            # Kiến trúc kết nối, sơ đồ chân GPIO, bản đồ MQTT Topic
├── netlify.toml                   # [build] publish = "dashboard"
├── .gitignore                     # Đã chặn .netlify/, .env, file OS/IDE
├── README.md                      # Tài liệu dự án + nút Deploy to Netlify
└── PROJECT_HANDOFF.md             # File bàn giao này
```

### Tính năng Web Dashboard (`dashboard/`) đã làm & đã kiểm thử
1. **Giao diện 2 chế độ Sáng / Tối** (lưu `localStorage`), đáp ứng cả máy tính và điện thoại.
2. **Tổng quan (`overview`):** Banner thời tiết thông minh + hệ số tưới, 4 thẻ KPI (độ ẩm đất TB, nhiệt độ/độ ẩm KK từ Open-Meteo, lưu lượng L/phút & tổng Lít hôm nay, mực nước bồn & trạng thái mưa), điều khiển nhanh 3 van, biểu đồ 24h (`Chart.js`).
3. **Điều khiển van (`valves`):** 3 chế độ (`Tự động thông minh`, `Theo lịch hẹn`, `Thủ công`), bật/tắt 3 van độc lập (`5/10/15/30 phút`) có đếm ngược, thanh kéo ngưỡng tự tưới/tự ngắt theo độ ẩm đất, nút **Dừng tất cả** khẩn cấp.
4. **Lịch tưới (`schedules`):** Tạo, bật/tắt, xóa lịch theo van, giờ chạy, thời lượng, các ngày `T2–CN`, tùy chọn tự bỏ qua khi trời mưa hoặc đất đủ ẩm.
5. **Thời tiết & Tự chỉnh (`weather`):** Lấy nhiệt độ, độ ẩm không khí & dự báo 5 ngày từ **Open-Meteo API** (không cần API key; tự đồng bộ lên KPI ngay cả khi chạy chế độ ESP32 thật) cho 6 tỉnh/thành VN. Tự tính hệ số tưới: `0%` nếu xác suất mưa ≥ ngưỡng, `+25%` khi `>34°C`, `-30%` khi mát ẩm (`<22°C`, ẩm `>80%`), tránh tưới `11h–14h` khi nắng gắt `>33°C`.
6. **Biểu đồ & Nhật ký (`analytics`):** Biểu đồ lượng nước 7 ngày, biểu đồ độ ẩm 3 khu vực 24h, bảng nhật ký lọc theo loại sự kiện.
7. **Kết nối ESP32 & MQTT (`mqtt`):**
   - Mặc định bật **Chế độ Mô phỏng ESP32** để test ngay trên trình duyệt.
   - Tắt mô phỏng để kết nối **MQTT over WebSocket (`wss://`)** tới Broker thật (mặc định `wss://broker.hivemq.com:8884/mqtt`), kèm `MQTT Monitor`.

### Triển khai GitHub & Netlify
- Đã push toàn bộ code lên GitHub (`DongTran-Phuc/ecogrow-smart-care`).
- Đã triển khai lên Netlify tại `https://ecogrow-smart-care.netlify.app` với `publish = "dashboard"` trong `netlify.toml` (chỉ xuất bản thư mục `dashboard/`).

---

## 3. Danh sách linh kiện phần cứng đã chốt (BOM)

### A. Nhóm cốt lõi (Khớp 100% với `firmware/esp32_firmware_sample.ino`)
1. **Vi điều khiển:** 1x **ESP32 DevKit V1** (30 hoặc 38 chân, Wi-Fi tích hợp).
2. **Module đóng ngắt:** 1x **Module Relay 4 kênh 5V có Opto cách ly** (dùng 3 kênh cho 3 van, dư 1 kênh dự phòng hoặc cho bơm tăng áp).
3. **Van nước:** 3x **Van điện từ nước 12V DC loại Thường Đóng (NC)** (ren phi 21 / 1/2 inch).
4. **Cảm biến độ ẩm đất:** 3x **Cảm biến độ ẩm đất điện dung (Capacitive Soil Moisture Sensor v1.2 hoặc v2.0)** — *bắt buộc nên chọn loại điện dung để không bị ăn mòn/oxi hóa khi cắm lâu trong đất*.
5. **Nguồn & Bảo vệ mạch (Rất quan trọng):**
   - 1x **Nguồn Adapter 12V DC – 3A đến 5A** cấp cho 3 van điện từ.
   - 1x **Mạch hạ áp DC-DC Buck LM2596 (12V xuống 5V)** cấp nguồn cho ESP32 và module Relay.
   - 3x **Diode 1N4007** đấu ngược cực song song với từng cuộn dây van 12V để triệt xung điện áp ngược (flyback), tránh treo/cháy ESP32.
6. **Phụ kiện lắp đặt:** Hộp nhựa chống nước IP65 (nếu đặt ESP32 gần vườn trong tầm Wi-Fi 15–30m), dây điện, dây jumper, ống nước, cút ren, béc tưới.

### B. Nhóm cảm biến mở rộng (Tùy chọn sau này — không cần mua lúc đầu)
- **DHT22** (nhiệt độ & độ ẩm KK tại chỗ), **Raindrop Sensor** (cảm biến mưa tại chỗ), **BH1750** (ánh sáng `lux`), **YF-S201** (lưu lượng nước `L/phút`), **JSN-SR04T / HC-SR04** (mực nước bồn `%`). Web Dashboard đã hỗ trợ sẵn trường JSON nếu sau này gắn thêm.

---

## 4. Hợp đồng kỹ thuật: Chân GPIO & MQTT Topic

### Sơ đồ chân trên `firmware/esp32_firmware_sample.ino`
| Thiết bị | Chân ESP32 | Lưu ý phần cứng |
|---|---|---|
| Relay Van 1 (Bãi cỏ) | `GPIO 26` | Mặc định `RELAY_ON = LOW` |
| Relay Van 2 (Vườn rau) | `GPIO 27` | Nếu module relay kích `HIGH`, sửa `#define RELAY_ON HIGH` |
| Relay Van 3 (Cây cảnh) | `GPIO 14` | |
| Độ ẩm đất 1 / 2 / 3 | `GPIO 34` / `35` / `32` | **Đều thuộc ADC1** (đọc bình thường khi bật Wi-Fi) |

### Bản đồ MQTT Topic (`TOPIC_PREFIX = "ecogrow/esp32"`)
- **ESP32 → Web (`ecogrow/esp32/sensors`):** `{"soil":[48,55,60]}` (có thể mở rộng thêm `airTemp`, `airHum`, `lightLux`, `isRaining`, `tankLevel`, `flowRate` bất cứ lúc nào).
- **ESP32 → Web (`ecogrow/esp32/status`):** `{"online":true,"rssi":-58,"uptime":1200}`
- **Web → ESP32 (`ecogrow/esp32/valve/{id}/set`, `id` = 1..3):** `{"state":"ON"|"OFF","durationMin":10}`
- **Web → ESP32 (`ecogrow/esp32/mode/set`):** `{"mode":"auto"|"schedule"|"manual"}`
- **Web → ESP32 (`ecogrow/esp32/schedule/set`):** Mảng JSON danh sách lịch tưới.

---

## 5. Những lưu ý kỹ thuật quan trọng

1. **HTTPS vs `wss://` trên Netlify:** Netlify chạy `https://`, Web bắt buộc kết nối Broker qua **`wss://`** (`wss://broker.hivemq.com:8884/mqtt`), còn ESP32 kết nối TCP (`1883` hoặc `8883` TLS) trên **cùng một Broker**.
2. **Bảo mật MQTT khi dùng thật:** Broker công cộng `broker.hivemq.com` chỉ nên dùng lúc test. Khi chạy thật lâu dài, tạo tài khoản miễn phí trên **HiveMQ Cloud** hoặc **EMQX Cloud** có Username/Password + TLS và đổi `TOPIC_PREFIX` sang tên riêng.
3. **Chỉ dùng chân ADC1 cho cảm biến đất:** Khi ESP32 bật Wi-Fi, nhóm ADC2 (`GPIO 0, 2, 4, 12–15, 25–27`) không dùng được `analogRead`. Giữ nguyên `GPIO 32, 34, 35`.
4. **Hiệu chuẩn 2 mốc đất khô/ướt (`SOIL_DRY_RAW = 3200`, `SOIL_WET_RAW = 1200`):** Khi có cảm biến thật cần đọc Serial giá trị khi để khô ngoài không khí và khi nhúng nước để chỉnh lại 2 hằng số này trong `esp32_firmware_sample.ino`.
5. **Chế độ tự động & lịch tưới hiện điều phối từ Web:** Firmware mẫu hiện xử lý đóng/mở van kèm tự ngắt theo `durationMin` và gửi độ ẩm đất mỗi 5 giây. Nếu muốn ESP32 **tự chạy lịch khi tắt trình duyệt hoặc mất Internet**, phiên tới bổ sung đồng bộ giờ **NTP** + lưu lịch vào **Preferences/NVS** trên ESP32.
6. **Deploy Netlify & Git CD:** Mọi push lên `main` tự động cập nhật `dashboard/` lên https://ecogrow-smart-care.netlify.app. Giữ `.netlify/` trong `.gitignore`.
7. **Test cục bộ trên Windows:** Máy chưa cài Node/npm, chạy bằng Python: `python -m http.server 8765 --directory "d:\Các môn học\Chyên ngành\HTNhung\ecogrow-smart-care\dashboard"`.

---

## 6. Việc gợi ý cho phiên làm việc tiếp theo

- Kiểm tra dây đấu nối thực tế (12V cho van + hạ áp 5V cho ESP32/Relay + Diode 1N4007), hiệu chuẩn cảm biến đất và nạp firmware lên ESP32.
- Bổ sung đồng bộ giờ **NTP** và lưu lịch/ngưỡng vào ESP32 để tưới tự động độc lập 24/7 ngay cả khi không mở web.
- Chuyển sang HiveMQ Cloud (Username/Password + TLS) nếu triển khai ngoài thực tế lâu dài.
