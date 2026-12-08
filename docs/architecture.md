# Kiến trúc hệ thống — EcoGrow Smart Care

## 1. Luồng kết nối tổng thể

```
[Cảm biến đất / DHT22 / Mưa] ──► [ESP32 + Relay 3 van]
                                        │
                        MQTT TCP (port 1883 / 8883 TLS)
                                        ▼
                            [MQTT Broker (HiveMQ / EMQX)]
                                        ▲
                      MQTT over WebSocket Secure (wss://, port 8884)
                                        │
                        [Web Dashboard trên Netlify (HTTPS)]
```

### Tại sao Web trên Netlify điều khiển được ESP32 mà không cần web MQTT riêng?
- Trang web trong `dashboard/` đã tích hợp sẵn thư viện **MQTT.js**, đóng vai trò là một **MQTT Client** trực tiếp trên trình duyệt.
- Khi triển khai lên Netlify (chạy **HTTPS**), trình duyệt yêu cầu kết nối WebSocket bảo mật **`wss://`** (ví dụ `wss://broker.hivemq.com:8884/mqtt`) để giao tiếp với MQTT Broker.
- ESP32 ở nhà kết nối Wi-Fi và kết nối tới cùng Broker đó qua cổng MQTT TCP (`1883` hoặc `8883` TLS). Nhờ vậy bạn điều khiển van nước từ bất kỳ đâu qua Internet mà không cần mở port router hay thuê server riêng.

> **Khuyến nghị khi dùng thật ngoài thực tế:** Nên dùng Broker riêng miễn phí (như HiveMQ Cloud / EMQX Cloud) có `username/password` và đổi `Topic Prefix` riêng thay vì dùng Broker công cộng không mật khẩu.

---

## 2. Sơ đồ chân GPIO trên ESP32 (`firmware/esp32_firmware_sample.ino`)

| Thành phần | Chân ESP32 | Ghi chú |
|---|---|---|
| Van 1 — Bãi cỏ sân trước | `GPIO 26` | Relay kênh 1 (mặc định kích mức `LOW`) |
| Van 2 — Vườn rau sạch | `GPIO 27` | Relay kênh 2 |
| Van 3 — Cây cảnh & Giàn hoa | `GPIO 14` | Relay kênh 3 |
| Cảm biến độ ẩm đất 1 | `GPIO 34` | Analog ADC |
| Cảm biến độ ẩm đất 2 | `GPIO 35` | Analog ADC |
| Cảm biến độ ẩm đất 3 | `GPIO 32` | Analog ADC |
| Cảm biến mưa | `GPIO 33` | Digital (`LOW` = đang mưa) |
| Cảm biến nhiệt độ & ẩm KK (DHT22) | `GPIO 4` | Data pin |

---

## 3. Bản đồ MQTT Topic

Với `TOPIC_PREFIX = "ecogrow/esp32"`:

| Hướng truyền | Topic | Nội dung JSON mẫu |
|---|---|---|
| ESP32 → Web | `ecogrow/esp32/sensors` | `{"airTemp":28.4,"airHum":68,"isRaining":false,"tankLevel":85,"soil":[48,55,60]}` |
| ESP32 → Web | `ecogrow/esp32/status` | `{"online":true,"rssi":-58,"uptime":1200}` |
| Web → ESP32 | `ecogrow/esp32/valve/{1..3}/set` | `{"state":"ON","durationMin":10}` |
| Web → ESP32 | `ecogrow/esp32/mode/set` | `{"mode":"auto"}` |
| Web → ESP32 | `ecogrow/esp32/schedule/set` | Danh sách lịch tưới dạng JSON array |
