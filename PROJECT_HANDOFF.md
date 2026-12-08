# EcoGrow Smart Care — Tài liệu Tóm tắt & Bàn giao Phiên làm việc (Handoff)

> **Dành cho AI ở phiên làm việc mới:** Hãy đọc file này đầu tiên để nắm toàn bộ ngữ cảnh dự án, kiến trúc, link triển khai, phần cứng dự kiến và các quy ước kỹ thuật đã thống nhất.

---

## 1. Thông tin tổng quan dự án

- **Tên dự án:** EcoGrow Smart Care (`ecogrow-smart-care`)
- **Mục tiêu:** Hệ thống chăm sóc & tưới cây thông minh dùng **ESP32 + van điện từ + cảm biến môi trường**, kết hợp **Web Dashboard** cập nhật thời tiết thực tế (Open-Meteo), tự điều chỉnh lượng nước, hẹn lịch tưới và điều khiển từ xa qua **MQTT**.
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
│   └── esp32_firmware_sample.ino  # Firmware mẫu cho ESP32 kết nối Wi-Fi + MQTT
├── docs/
│   └── architecture.md            # Kiến trúc kết nối, sơ đồ chân GPIO, bản đồ MQTT Topic
├── netlify.toml                   # [build] publish = "dashboard"
├── .gitignore                     # Đã chặn .netlify/, .env, file OS/IDE
├── README.md                      # Tài liệu dự án + nút Deploy to Netlify
└── PROJECT_HANDOFF.md             # File bàn giao này
```

### Tính năng Web Dashboard (`dashboard/`) đã làm & đã kiểm thử trình duyệt
1. **Giao diện 2 chế độ Sáng / Tối** (lưu `localStorage`), đáp ứng cả máy tính và điện thoại.
2. **Tổng quan (`overview`):** Banner thời tiết thông minh + hệ số tưới, 4 thẻ KPI (độ ẩm đất TB, nhiệt độ/độ ẩm KK/ánh sáng, lưu lượng L/phút & tổng Lít hôm nay, mực nước bồn & trạng thái mưa), điều khiển nhanh 3 van, biểu đồ 24h (`Chart.js`).
3. **Điều khiển van (`valves`):** 3 chế độ (`Tự động thông minh`, `Theo lịch hẹn`, `Thủ công`), bật/tắt 3 van độc lập (`5/10/15/30 phút`) có đếm ngược, thanh kéo ngưỡng tự tưới/tự ngắt theo độ ẩm đất, nút **Dừng tất cả** khẩn cấp.
4. **Lịch tưới (`schedules`):** Tạo, bật/tắt, xóa lịch theo van, giờ chạy, thời lượng, các ngày `T2–CN`, tùy chọn tự bỏ qua khi trời mưa hoặc đất đủ ẩm.
5. **Thời tiết & Tự chỉnh (`weather`):** Lấy thời tiết thực & dự báo 5 ngày từ **Open-Meteo API** (không cần API key; có dữ liệu dự phòng khi mất mạng) cho 6 tỉnh/thành VN. Tự tính hệ số tưới: `0%` nếu đang mưa / xác suất mưa ≥ ngưỡng, `+25%` khi `>34°C`, `-30%` khi mát ẩm (`<22°C`, ẩm `>80%`), tránh tưới `11h–14h` khi nắng gắt `>33°C`.
6. **Biểu đồ & Nhật ký (`analytics`):** Biểu đồ lượng nước 7 ngày, biểu đồ độ ẩm 3 khu vực 24h, bảng nhật ký lọc theo loại sự kiện.
7. **Kết nối ESP32 & MQTT (`mqtt`):**
   - Mặc định bật **Chế độ Mô phỏng ESP32** để test toàn bộ chức năng ngay (có nút giả lập trời mưa, đất khô `22%`, cạn bồn `12%`).
   - Hỗ trợ tắt mô phỏng để kết nối **MQTT over WebSocket (`wss://`)** tới Broker thật (mặc định điền sẵn `wss://broker.hivemq.com:8884/mqtt`), kèm màn hình theo dõi gói tin `MQTT Monitor`.

### Triển khai GitHub & Netlify
- Đã push toàn bộ code lên GitHub (`DongTran-Phuc/ecogrow-smart-care`).
- Đã triển khai lên Netlify tại `https://ecogrow-smart-care.netlify.app` với `publish = "dashboard"` trong `netlify.toml` (chỉ xuất bản thư mục `dashboard/`, không lộ `firmware/` hay `docs/` lên web công khai).

---

## 3. Danh sách linh kiện phần cứng cần chuẩn bị (BOM)

### A. Nhóm cốt lõi (Bắt buộc để chạy khớp firmware mẫu hiện tại)
1. **Vi điều khiển:** 1x **ESP32 DevKit V1** (loại 30 hoặc 38 chân, có Wi-Fi tích hợp).
2. **Module đóng ngắt:** 1x **Module Relay 4 kênh 5V có Opto cách ly** (dùng 3 kênh cho 3 van, dư 1 kênh dự phòng hoặc điều khiển bơm tăng áp).
3. **Van nước:** 3x **Van điện từ nước 12V DC loại Thường Đóng (NC)** (ren phi 21 / 1/2 inch phù hợp ống tưới gia đình).
4. **Cảm biến độ ẩm đất:** 3x **Cảm biến độ ẩm đất điện dung (Capacitive Soil Moisture Sensor v1.2 hoặc v2.0)** — *khuyên dùng loại điện dung thay vì loại 2 chân kim loại thường vì không bị ăn mòn/oxi hóa khi cắm lâu trong đất*.
5. **Cảm biến không khí:** 1x **DHT22 (AM2302)** đo nhiệt độ & độ ẩm không khí (có thể dùng DHT11 nếu đổi `DHT_TYPE` trong code, nhưng DHT22 chính xác hơn ngoài trời).
6. **Cảm biến mưa:** 1x **Module cảm biến mưa (Raindrop Sensor)** loại có bo so sánh LM393 (ngõ ra `DO` digital).
7. **Nguồn & Bảo vệ mạch (Rất quan trọng):**
   - 1x **Nguồn Adapter 12V DC – 3A đến 5A** (cấp cho 3 van điện từ; mỗi van 12V ăn khoảng 300mA–600mA).
   - 1x **Mạch hạ áp DC-DC Buck LM2596 (12V xuống 5V)** để cấp nguồn ổn định cho ESP32 và module Relay từ cùng nguồn 12V.
   - 3x **Diode xung 1N4007** đấu ngược cực song song với mỗi cuộn dây van điện từ 12V để triệt xung điện áp ngược (flyback) tránh treo/cháy ESP32 và dính tiếp điểm relay.
8. **Phụ kiện lắp đặt:** Dây điện 2 lõi, dây jumper đực-cái, hộp nhựa chống nước IP65, ống dẫn nước, đầu nối nhanh, cút ren, béc tưới nhỏ giọt/phun mưa.

### B. Nhóm cảm biến mở rộng (Tùy chọn — Web Dashboard đã hỗ trợ sẵn ô hiển thị)
- **Cảm biến ánh sáng:** 1x **BH1750 (I2C)** nếu muốn gửi giá trị `lightLux` thật thay vì mô phỏng.
- **Cảm biến lưu lượng nước:** 1x **YF-S201 (Hall Effect)** gắn trên ống chính để đo `flowRate` (L/phút) và tính `dailyLiters` thực tế.
- **Cảm biến mực nước bồn:** 1x **HC-SR04** (hoặc loại chống nước **JSN-SR04T**) gắn trên nắp bồn để đo `tankLevel` (%) thật (hiện firmware mẫu đang gán tạm `85`).

---

## 4. Hợp đồng kỹ thuật: Chân GPIO & MQTT Topic

### Sơ đồ chân trên `firmware/esp32_firmware_sample.ino`
| Thiết bị | Chân ESP32 | Lưu ý phần cứng |
|---|---|---|
| Relay Van 1 (Bãi cỏ) | `GPIO 26` | Mặc định `RELAY_ON = LOW` |
| Relay Van 2 (Vườn rau) | `GPIO 27` | Nếu module relay kích `HIGH`, sửa `#define RELAY_ON HIGH` |
| Relay Van 3 (Cây cảnh) | `GPIO 14` | |
| Độ ẩm đất 1 / 2 / 3 | `GPIO 34` / `35` / `32` | **Đều thuộc ADC1** (hoạt động bình thường khi bật Wi-Fi) |
| Cảm biến mưa (`DO`) | `GPIO 33` | `LOW` = đang có mưa |
| DHT22 (`DATA`) | `GPIO 4` | Nên có trở kéo lên 4.7kΩ–10kΩ nếu dùng cảm biến rời chưa có sẵn trên mạch |

### Bản đồ MQTT Topic (`TOPIC_PREFIX = "ecogrow/esp32"`)
- **ESP32 → Web (`ecogrow/esp32/sensors`):**
  `{"airTemp":28.4,"airHum":68,"lightLux":14200,"isRaining":false,"tankLevel":85,"flowRate":6.5,"soil":[48,55,60]}`
- **ESP32 → Web (`ecogrow/esp32/status`):**
  `{"online":true,"rssi":-58,"uptime":1200}`
- **Web → ESP32 (`ecogrow/esp32/valve/{id}/set`, `id` = 1..3):**
  `{"state":"ON"|"OFF","durationMin":10}`
- **Web → ESP32 (`ecogrow/esp32/mode/set`):** `{"mode":"auto"|"schedule"|"manual"}`
- **Web → ESP32 (`ecogrow/esp32/schedule/set`):** Mảng JSON danh sách lịch tưới.

---

## 5. Những lưu ý kỹ thuật cực kỳ quan trọng

1. **HTTPS vs `wss://` trên Netlify:** Trang Netlify chạy `https://`, trình duyệt sẽ chặn kết nối `ws://` thường. Do đó Web bắt buộc dùng **`wss://`** (ví dụ `wss://broker.hivemq.com:8884/mqtt`), trong khi ESP32 dùng cổng MQTT TCP (`1883` hoặc `8883` TLS) trên **cùng một Broker**.
2. **Bảo mật MQTT khi chạy thật:** `broker.hivemq.com` là Broker công cộng dùng chung để thử nghiệm — ai biết Topic đều có thể gửi lệnh. Khi lắp đặt thật, hãy tạo tài khoản miễn phí trên **HiveMQ Cloud** hoặc **EMQX Cloud**, bật Username/Password + TLS (`8883` cho ESP32, `8884 wss://` cho Web) và đổi `TOPIC_PREFIX` sang tên riêng của bạn.
3. **Không dùng chân ADC2 trên ESP32 cho cảm biến đất:** Khi ESP32 bật Wi-Fi, bộ ADC2 (`GPIO 0, 2, 4, 12–15, 25–27`) không đọc được `analogRead`. Hiện code đã chọn đúng `GPIO 32, 34, 35` (thuộc ADC1) — nếu thêm cảm biến analog mới, chỉ dùng các chân ADC1 (`32–39`).
4. **Hiệu chuẩn cảm biến đất (`map(raw, 3200, 1200, 0, 100)`):** Mỗi cảm biến điện dung và loại đất có ngưỡng ADC khô/ướt hơi khác nhau. Khi lắp thật cần đo thử giá trị `analogRead` lúc cảm biến khô ngoài không khí và lúc nhúng nước để chỉnh lại hai mốc `3200` và `1200` trong `esp32_firmware_sample.ino`.
5. **Chế độ tự động & lịch tưới hiện chạy trên Web:** Firmware mẫu hiện tại mới xử lý nhận lệnh mở/đóng van (`valve/{id}/set`) kèm tự ngắt theo `durationMin` và gửi dữ liệu cảm biến mỗi 5 giây. Nếu muốn ESP32 **tự chạy lịch khi mất mạng Internet hoặc khi không mở trình duyệt**, ở phiên tới cần bổ sung đồng bộ thời gian **NTP** + lưu lịch/ngưỡng vào bộ nhớ **Preferences/NVS** ngay trên ESP32.
6. **Deploy Netlify & Git CD:** Mọi thay đổi push lên nhánh `main` trên GitHub sẽ được Netlify tự động build/publish lại thư mục `dashboard/`. Không dùng lệnh deploy thủ công đè lên nếu không cần thiết (và luôn giữ `.netlify/` trong `.gitignore`).
7. **Môi trường máy hiện tại:** Máy Windows không cài Node.js/npm hay Netlify CLI; chạy test cục bộ bằng Python: `python -m http.server 8765 --directory "d:\Các môn học\Chyên ngành\HTNhung\ecogrow-smart-care\dashboard"`.

---

## 6. Việc gợi ý cho phiên làm việc tiếp theo

- **Nếu đã có phần cứng:** Kiểm tra sơ đồ đấu nối 12V/5V + Diode 1N4007, hiệu chuẩn cảm biến đất, nạp firmware và test điều khiển thật từ https://ecogrow-smart-care.netlify.app.
- **Nếu muốn nâng cấp firmware ESP32:**
  - Tích hợp đọc `BH1750` (ánh sáng), `YF-S201` (lưu lượng), `HC-SR04` (mực nước bồn).
  - Thêm xử lý `mode/set` và `schedule/set` + đồng bộ giờ NTP để ESP32 tự tưới độc lập kể cả khi tắt web.
  - Chuyển sang HiveMQ Cloud (TLS + Username/Password) để bảo mật.
