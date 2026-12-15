# Kiến trúc hệ thống — EcoGrow Smart Care

## 1. Luồng kết nối tổng thể

```
[3 Cảm biến độ ẩm đất] ──► [ESP32 + Relay 3 van 12V]
                                   │
                   MQTT TCP (port 1883 / 8883 TLS)
                                   ▼
                       [MQTT Broker (HiveMQ / EMQX)]
                                   ▲
                 MQTT over WebSocket Secure (wss://, port 8884)
                                   │
     [Open-Meteo Weather API] ──► [Web Dashboard trên Netlify (HTTPS)]
     (Nhiệt độ, độ ẩm KK, mưa)
```

### Phân chia vai trò thông minh (Gọn nhẹ, chuẩn nhúng)
- **ESP32 (`firmware/` viết theo chuẩn MISRA-C:2012 + Ganssle):** Tách rõ phần logic C99 độc lập phần cứng (`include/`, `src/`) có thể kiểm thử bằng GCC trên máy host trước khi nạp vào sketch Arduino (`esp32_firmware_sample.ino`).
- **Web Dashboard (`dashboard/` + Open-Meteo API):** Tự động lấy nhiệt độ, độ ẩm không khí, gió và xác suất mưa thực tế theo khu vực để hiển thị và tự chỉnh thời lượng tưới.
- **MQTT Broker:** Cầu nối 2 chiều để Web trên Netlify (HTTPS qua `wss://`) điều khiển ESP32 (TCP `1883`/`8883`) từ xa ở bất kỳ đâu.

> **Khuyến nghị khi dùng thật:** Nên dùng Broker riêng miễn phí (như HiveMQ Cloud / EMQX Cloud) có `username/password` và đổi `Topic Prefix` riêng thay vì dùng Broker công cộng không mật khẩu.

---

## 2. Cấu trúc Module Firmware (`firmware/`)

```text
firmware/
├── include/
│   ├── irrigation_config.h       # Hằng số cấu hình, sơ đồ chân GPIO, kích thước buffer
│   └── irrigation_ctrl.h         # Khai báo kiểu dữ liệu & API chuẩn MISRA-C:2012
├── src/
│   └── irrigation_ctrl.c         # Logic điều khiển van, bộ đếm chống tràn millis(), ADC đất
├── test/
│   └── test_irrigation_ctrl.c    # Bộ unit test chạy bằng GCC trên máy tính
└── esp32_firmware_sample.ino     # Adapter Arduino ESP32 (Wi-Fi + PubSubClient + GPIO)
```

---

## 3. Sơ đồ chân GPIO trên ESP32 (`firmware/include/irrigation_config.h`)

| Thành phần | Hằng số | Chân ESP32 | Ghi chú |
|---|---|---|---|
| Van 1 — Bãi cỏ sân trước | `GPIO_RELAY_VALVE_1` | `GPIO 26` | Relay kênh 1 (`RELAY_ACTIVE_LEVEL = 0U`) |
| Van 2 — Vườn rau sạch | `GPIO_RELAY_VALVE_2` | `GPIO 27` | Relay kênh 2 |
| Van 3 — Cây cảnh & Giàn hoa | `GPIO_RELAY_VALVE_3` | `GPIO 14` | Relay kênh 3 |
| Cảm biến độ ẩm đất 1 | `GPIO_SOIL_SENSOR_1` | `GPIO 34` | Analog ADC1 (an toàn khi bật Wi-Fi) |
| Cảm biến độ ẩm đất 2 | `GPIO_SOIL_SENSOR_2` | `GPIO 35` | Analog ADC1 |
| Cảm biến độ ẩm đất 3 | `GPIO_SOIL_SENSOR_3` | `GPIO 32` | Analog ADC1 |
| Nút Reset Wi-Fi (`BOOT`) | `GPIO_WIFI_RESET_BTN` | `GPIO 0` | Active-LOW (`INPUT_PULLUP`), giữ 3 giây để xóa Wi-Fi & mở Captive Portal `EcoGrow-Setup` (`192.168.4.1`) |

*(Mở rộng tùy chọn sau này nếu muốn lắp thêm: DHT22 ở `GPIO 4`, cảm biến mưa ở `GPIO 33`, BH1750 I2C, lưu lượng YF-S201, mực nước bồn HC-SR04.)*

---

## 4. Bản đồ MQTT Topic

Với `TOPIC_PREFIX = "ecogrow/esp32"`:

| Hướng truyền | Topic | Nội dung JSON mẫu |
|---|---|---|
| ESP32 → Web | `ecogrow/esp32/sensors` | `{"soil":[48,55,60]}` |
| ESP32 → Web | `ecogrow/esp32/status` | `{"online":true,"rssi":-58,"uptime":1200}` |
| Web → ESP32 | `ecogrow/esp32/valve/{1..3}/set` | `{"state":"ON","durationMin":10}` |
| Web → ESP32 | `ecogrow/esp32/mode/set` | `{"mode":"auto"}` |
| Web → ESP32 | `ecogrow/esp32/schedule/set` | Danh sách lịch tưới dạng JSON array |
