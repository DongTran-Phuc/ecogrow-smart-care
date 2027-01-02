# Kiến trúc Kỹ thuật, Giao thức MQTT & Lưu trữ Lịch sử 31 ngày — EcoGrow Smart Care

> **Phạm vi tài liệu:** Thiết kế tổng thể Offline-first, cấp phát mạng không cần sửa code (Captive Portal + NVS), bản đồ **15 kênh MQTT & hợp đồng JSON**, bảo mật Multi-tenant, lưu lịch sử **3 tầng (31 ngày Retained không cần Database)**, kỹ thuật thi công thực địa và bảng tra nhanh vị trí mã nguồn.  
> *(Thuật toán tưới thông minh v2 xem riêng tại [irrigation-algorithm.md](irrigation-algorithm.md).)*

---

## 1. Phân tách vai trò kiến trúc (Offline-first)

Hệ thống vận hành theo nguyên tắc **ESP32 là nguồn thực thi chuẩn (Single Source of Truth)**:

| Tầng hệ thống | Thành phần | Trách nhiệm cốt lõi |
| --- | --- | --- |
| **Tầng chấp hành & an toàn** | ESP32 (`firmware/`) | Tự đọc cảm biến đất ADC1, chạy State Machine v2, quản lý hàng đợi tuần tự `1` van/lúc, gọi Open-Meteo (mỗi `30` phút), đồng bộ giờ **NTP**, lưu bền vào **NVS**, tự đóng van qua Hardware Watchdog `8s`. Mất Wi-Fi không gián đoạn tưới. |
| **Tầng trung gian bảo mật** | EMQX Cloud Serverless | Kết nối ESP32 qua **MQTTS TLS (`8883`)** + **MQTT LWT**, Web PWA qua **MQTT over WSS (`8084`)**; xác thực `Username/Password` và lưu gói **Retained**. |
| **Tầng điều khiển & hiển thị** | Web Dashboard PWA (`dashboard/`) | Màn hình đăng nhập EMQX, cấu hình `0–6` van động, chỉnh ngưỡng ẩm/tham số v2, nhận diện cây `3` lớp, biểu đồ độ ẩm `24h` & phút tưới `7` ngày, chế độ Giả lập kiểm thử. |

---

## 2. Cơ chế Provisioning 1 lần (Captive Portal + NVS)

Để **không bao giờ hardcode** mật khẩu Wi-Fi hay EMQX lên GitHub:
1. **Kích hoạt `EcoGrow-Setup` (`http://192.168.4.1`):** tự mở khi NVS (`ecogrow_wifi`) trống, hoặc khi **nhấn giữ nút `BOOT` (`GPIO 0`) `3` giây** (`WIFI_RESET_HOLD_MS = 3000UL`).
2. **SoftAP + DNSServer + WebServer nội bộ:** tự chuyển hướng mọi truy vấn tên miền về `192.168.4.1`, quét Wi-Fi `2.4GHz` kèm RSSI, nhập thông số EMQX Cloud (`Host`, `Port 8883`, `Username`, `Password`). Dùng buffer HTML `8192U` (reserve footer `2800U`).
3. **Non-blocking & bền vững:** Lưu xong tự khởi động lại; `ensure_network_nonblocking()` tự kết nối lại khi rớt mạng mà không chặn vòng lặp tưới hay kích hoạt Watchdog `8s`.

### Các phân vùng NVS trên ESP32 (`Preferences`)
| Namespace NVS | Dữ liệu lưu trữ | Mục đích |
| --- | --- | --- |
| `ecogrow_wifi` | `ssid`, `pass` | Giữ thông tin Wi-Fi qua mất điện |
| `ecogrow_mqtt` | `host`, `port`, `user`, `pass` | Thông số EMQX Cloud TLS |
| `ecogrow_cfg` | Tham số v2 (`mid_grd`, ...), tọa độ `lat`/`lon`, ngưỡng từng van, `zX_smt`, `zX_dry`/`zX_wet`, chân động (`zX_en`, `zX_rel`, `zX_hsen`, `zX_sen`) | Khởi động lại giữ đúng chân GPIO, hiệu chuẩn, chế độ & thông số v2 |
| `ecogrow_sch` | `s_schedule_count`, mảng `local_schedule_t` | Chạy lịch tưới độc lập cả khi mất Internet |
| `ecogrow_hist` | `magic` (`EGH1`) + `days[7]` (`1.288` bytes) | Đệm offline `7` ngày (chỉ ghi khi đóng van / đầu giờ để bảo vệ Flash) |

---

## 3. Bản đồ 15 kênh MQTT & Hợp đồng JSON

- **Broker:** `m8f5efb6.ala.asia-southeast1.emqxsl.com` · ESP32: **TLS `8883`** (`LWT` QoS 1, retain `true`, `{"online":false}`) · Web: **WSS `8084`**.
- **Giới hạn gói EMQX Cloud Serverless (`≤ 10` subscription/client):** ESP32 gom `30 → 8` wildcard/system subscriptions (`valve/+/set`, `zone/+/+` + 6 topic hệ thống); Web dùng **`6/10`** (thêm `history/d/+`). Buffer MQTT cố định: **`1.536` bytes**.

| Topic (`ecogrow/esp32/...`) | Chiều | Nội dung & hợp đồng JSON |
| --- | :---: | --- |
| `sensors` | ESP32 → Web | Độ ẩm `soil` (%) và `soilRaw` (`null` khi chưa gắn cảm biến) |
| `history/d/{01..31}` *(retain)* | ESP32 → Web | `{"d":"YYYY-MM-DD","w":1260,"wz":[...6...],"m":[[...24...],...6...]}` (`≤ 781 B`) |
| `state` | ESP32 → Web | Trạng thái van, pha v2, `remainingSec`, `phaseRemainingSec`, lỗi, `rainProb`, `activeQueueZone`, `emergencyStop`, `emergencyRemainingSec`, `smart`, `dryRaw`, `wetRaw` |
| `status` | ESP32 → Web | `online`, `rssi`, `uptime` *(kèm MQTT LWT báo offline khi mất nguồn/mạng)* |
| `alert` | ESP32 → Web | Cảnh báo `WARN`, `LOCKED`, `INFO` (gồm `INVALID_THRESHOLD_GAP`), hàng đợi lưu bù `16` tin |
| `valve/{1..6}/set` | Web → ESP32 | `{"state":"ON"\|"OFF","durationMin":10}` *(Web kiểm tra ACK trong `6s`)* |
| `zone/{1..6}/config` | Web → ESP32 | `minMoisture`/`maxMoisture` (chặn chênh `≥ 10%`), `durationMin`, `hasSensor`, `smartMode` |
| `zone/{1..6}/mode` | Web → ESP32 | `{"smartMode":true\|false}` (lưu NVS `zX_smt`) |
| `zone/{1..6}/calibrate` | Web → ESP32 | `{"action":"capture_dry"\|"capture_wet"\|"reset"\|"set","dryRaw":3200,"wetRaw":1200}` |
| `hardware/config` *(retain)* | Web → ESP32 | `{"zones":[{"id":1,"r":26,"s":34},...]}` (ESP32 kiểm tra allowlist & lưu NVS) |
| `app/config` *(retain)* | Web ↔ Web | Đồng bộ tên van, giống cây, hiệu chuẩn, lịch tưới & cài đặt giữa nhiều trình duyệt (bỏ qua nếu trùng `WEB_SESSION_ID`) |
| `system/config` | Web → ESP32 | Tham số an toàn v2, `middayGuard`, tọa độ `lat`/`lon` |
| `schedule/set` | Web → ESP32 | Tối đa `12` lịch chuẩn `{zone, hour, minute, daysMask, durationMin, enabled}` (`daysMask`: bit `0=CN .. 6=T7`; tương thích ngược format cũ) |
| `emergency/stop` | Web → ESP32 | `{"active":true\|false,"durationSec":900}` (khóa `15p` ưu tiên cao nhất) |
| `mode/set` & `fault/reset` | Web → ESP32 | Chuyển Auto/Schedule hệ thống và xóa khóa lỗi từ xa |

---

## 4. Kiến trúc bảo mật & Lộ trình thương mại hóa (Multi-tenant IoT)

### Hiện trạng bảo mật
- Mật khẩu Wi-Fi & EMQX **không lưu trong GitHub**: phía ESP32 lưu NVS, phía Web lưu tạm `localStorage` và xóa sạch khi bấm **Đăng xuất**.
- Toàn bộ kết nối mã hóa **TLS `8883` / WSS `8084`**. Web không tự chuyển sang chế độ Giả lập khi ESP32 ngoại tuyến (hiện banner đỏ + `#espStatusPill` sau probe `8s` / heartbeat `15s` / LWT).

### Lộ trình mở rộng cho hàng nghìn hộ gia đình
1. **`Device ID` theo eFuse MAC:** Firmware đã sinh `Client ID` duy nhất `ecogrow-esp32-%08lx`; bản thương mại tách prefix topic thành `ecogrow/<DeviceID>/#`.
2. **Ghép nối bằng mã QR:** In QR chứa `Device ID` lên hộp mạch; khách quét QR trên App để gắn mạch vào tài khoản cá nhân (1 tài khoản quản lý nhiều bộ tưới).
3. **Phân quyền EMQX ACL tự động:** Backend tạo tài khoản MQTT riêng cho từng người dùng và gắn luật ACL chỉ cho phép truy cập đúng nhánh `ecogrow/<DeviceID>/#` sở hữu.

---

## 5. Lưu trữ lịch sử 3 tầng (31 ngày Retained — không cần Database ngoài)

```mermaid
flowchart LR
    ESP["ESP32 DevKit V1<br/>Lõi C99 MISRA-C:2012<br/>(Tích lũy giây + TB giờ)"]
    NVS["Tầng 1: NVS Flash<br/>ecogrow_hist<br/>(7 ngày offline, 1.288 B)"]
    EMQX["Tầng 2: EMQX Serverless<br/>31 slot Retained<br/>history/d/01 .. history/d/31"]
    WEB["Tầng 3: Web Dashboard PWA<br/>localStorage (31 ngày)<br/>Bộ chọn lịch tối đa 7 ngày"]

    ESP <-->|"Ghi khi đóng van / đầu giờ"| NVS
    ESP -->|"Publish Retained (≤ 781 B/ngày)"| EMQX
    EMQX -->|"Subscribe 1 wildcard history/d/+"| WEB
    WEB -->|"Cache cục bộ"| WEB
```

### Khắc phục 5 lỗi của phiên bản biểu đồ cũ
1. **Giả danh `(24h)`:** cũ push `5s/lần` vào mảng `24` phần tử (~2 phút); mới lấy mẫu **1 giờ/lần (`00h..23h`)** ngay tại ESP32 (Trang chủ vẽ `24h` trượt, trang Biểu đồ vẽ đúng ngày chọn `spanGaps: false`).
2. **Mất dữ liệu khi F5/đóng web:** cũ chỉ lưu RAM trình duyệt; mới lưu 3 tầng (NVS `7` ngày → EMQX Retained `31` ngày → `localStorage`).
3. **Sai số `+20%` thời gian tưới:** cũ làm tròn `1/60 → +0.02p/s` và thiếu `charts.usage.update()`; mới tích lũy **số nguyên giây + phần dư ms (`water_ms_rem`)** chống tràn `millis()` và cập nhật live bằng `charts.usage.update('none')`.
4. **Ánh xạ sai van & đếm ảo offline:** map theo `id` thay vì chỉ số mảng; khóa mở van ảo khi offline và reset `liveWaterInflightSec = 0` khi ngắt MQTT.
5. **Vượt trần EMQX:** ESP32 gom `30 → 8` subscriptions (`8/10`), Web dùng `6/10`; chế độ Giả lập sinh sẵn `30` ngày mẫu cập nhật sống.

### Số đo bộ nhớ & Hạn mức EMQX thực tế
| Hạng mục | Thực đo / Mức dùng | Giới hạn / Ghi chú |
| --- | ---: | --- |
| `history_day_record_t` (1 ngày, 6×24) | **`184` B** | `days[7]` NVS = **`1.288` B** (<7% NVS `20 KB`), ~30–40 lượt ghi/ngày |
| `irrigation_history_t` (RAM lõi lịch sử) | **`1.392` B** | Đã bù dư nhờ dùng chung buffer TX/Portal → **giảm ròng ~1,9 KB static RAM** |
| JSON 1 ngày (worst-case toàn `null`) | **`781` B** | Toàn số `100` = **`665` B** (dùng `~51%` buffer `1.536 B`) |
| Retained slots trên EMQX | **`33 / 2.000` (`1,65%`)** | `31` ngày + `2` cấu hình (`~21–24 KB`, tải `< 1s`) |
| Subscriptions / 1 client | **ESP32 `8/10` · Web `6/10`** | Trần EMQX Cloud Serverless là `10` topic/client |

- **UX Bộ chọn lịch:** Chọn từ `1` đến tối đa **`7` ngày** (vượt tự kẹp + toast nhắc); ngày có dữ liệu rõ nét + chấm xanh (`.cal-day.has-data`), ngày mất dữ liệu mờ (`opacity: 0.34`), click cột ngày trên biểu đồ tưới chuyển thẳng sang đường cong độ ẩm `00h–23h`.
- **Giới hạn đã biết:** MQTT Retained không truy vấn lọc server nên tối ưu cho ~`1` tháng; cần lưu dài hạn hơn có thể bổ sung xuất CSV hoặc cloud DB (Supabase/InfluxDB).

---

## 6. Kỹ thuật thi công ngoài trời & PCB 4 lớp

- **Thi công dây thực địa:** dùng cáp chống nhiễu / LAN Cat5e/Cat6 + lọc RC (lấy TB `SOIL_SAMPLE_COUNT = 5U`); đổ keo epoxy / co nhiệt có keo bịt kín đầu mạch cảm biến; mắc điện trở hạn dòng `1kΩ–4.7kΩ` trước chân ADC; đưa dây qua ốc siết cáp ở **đáy hộp** kèm vòng võng **drip loop**; luồn ống HDPE tránh máy cắt cỏ.
- **Mạch PCB 4 lớp (`165 × 110 mm`):** chi tiết tại [hardware/pcb_4layer/README.md](../hardware/pcb_4layer/README.md) (`ESP32-PICO-V3`, `RELAY_CH6 = GPIO 19` do `GPIO 18` là Flash nội bộ).

---

## 7. Bản đồ vị trí mã nguồn nhanh (Firmware & Dashboard)

| Nhóm chức năng | File phụ trách |
| --- | --- |
| **Hằng số, GPIO, biên tham số v2** | [`firmware/include/irrigation_config.h`](../firmware/include/irrigation_config.h) · [`dashboard/js/01-config-plants.js`](../dashboard/js/01-config-plants.js) |
| **Lõi State Machine v2 & History C99** | [`firmware/src/irrigation_ctrl.c`](../firmware/src/irrigation_ctrl.c) · [`firmware/include/irrigation_ctrl.h`](../firmware/include/irrigation_ctrl.h) |
| **Adapter ESP32 (6 module C++)** | [`firmware/esp32_firmware_sample/`](../firmware/esp32_firmware_sample/) (`esp32_firmware_sample.ino`, `ecogrow_state.h`, `01_hw_io`, `02_storage_nvs`, `03_wifi_portal`, `04_mqtt_bridge`, `05_scheduler_weather`) |
| **Unit Test C99 & Test phần cứng 6 kênh** | [`firmware/test/test_irrigation_ctrl.c`](../firmware/test/test_irrigation_ctrl.c) · [`firmware/esp32_hardware_test/esp32_hardware_test.ino`](../firmware/esp32_hardware_test/esp32_hardware_test.ino) |
| **Đa ngôn ngữ VI/EN & 34 tỉnh/thành** | [`dashboard/js/02-i18n.js`](../dashboard/js/02-i18n.js) |
| **Nhận diện cây trồng 3 lớp** | [`dashboard/js/06-plant-engine.js`](../dashboard/js/06-plant-engine.js) |
| **Thời tiết Open-Meteo & 48 cảnh bầu trời** | [`dashboard/js/08-weather.js`](../dashboard/js/08-weather.js) · [`dashboard/weather-sky/weather-sky.js`](../dashboard/weather-sky/weather-sky.js) · [`dashboard/weather-sky/weather-sky.css`](../dashboard/weather-sky/weather-sky.css) |
| **Điều khiển van, E-Stop 15p & MQTT** | [`dashboard/js/09-valve-control.js`](../dashboard/js/09-valve-control.js) · [`dashboard/js/10-mqtt.js`](../dashboard/js/10-mqtt.js) |
| **Mô phỏng v2 & Biểu đồ lịch sử 31 ngày** | [`dashboard/js/11-simulation.js`](../dashboard/js/11-simulation.js) · [`dashboard/js/04-history.js`](../dashboard/js/04-history.js) · [`dashboard/js/14-charts.js`](../dashboard/js/14-charts.js) |
| **UI, Van, Lịch & Sự kiện DOM** | [`dashboard/js/07-ui-shell.js`](../dashboard/js/07-ui-shell.js) · [`dashboard/js/12-render-overview.js`](../dashboard/js/12-render-overview.js) · [`dashboard/js/13-render-valves-schedules.js`](../dashboard/js/13-render-valves-schedules.js) · [`dashboard/js/15-events-init.js`](../dashboard/js/15-events-init.js) |
| **Bật lại "Kịch bản kiểm thử nhanh"** | [`dashboard/index.html`](../dashboard/index.html) (`#simTestActions`: bỏ `hidden aria-hidden="true"`) & [`dashboard/css/05-views-analytics-settings.css`](../dashboard/css/05-views-analytics-settings.css) |
