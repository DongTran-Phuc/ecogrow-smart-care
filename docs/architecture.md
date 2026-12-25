# Kiến trúc Kỹ thuật, Bảo mật & Thi công Thực địa — EcoGrow Smart Care

> **Phạm vi tài liệu:** Đi sâu vào thiết kế kết nối, cấp phát mạng không cần sửa code (Captive Portal + NVS), cơ chế đồng bộ đa thiết bị (`Retained MQTT`), phân tách bảo mật thương mại (Multi-tenant) và kỹ thuật thi công dây ngoài trời.  
> *(Xem sơ đồ tổng quan, bảng chân GPIO và bản đồ 15 MQTT Topic rút gọn tại [README.md](../README.md).)*

---

## 1. Phân tách vai trò kiến trúc (Offline-first)

Hệ thống vận hành theo mô hình **ESP32 là nguồn thực thi chuẩn (Single Source of Truth)**, tách biệt rõ trách nhiệm giữa phần cứng tại vườn và giao diện điều khiển trên trình duyệt:

| Tầng hệ thống | Thành phần | Trách nhiệm cốt lõi |
|---|---|---|
| **Tầng chấp hành & an toàn** | ESP32 (`firmware/`) | Tự đọc cảm biến đất ADC1, chạy State Machine v2, quản lý hàng đợi tuần tự 1 van/lúc, gọi Open-Meteo (mỗi `30` phút), đồng bộ giờ **NTP**, lưu bền vững vào **NVS** và tự đóng van qua Hardware Watchdog `8s`. Mất Wi-Fi không làm gián đoạn tưới. |
| **Tầng trung gian bảo mật** | EMQX Cloud Serverless | Kết nối ESP32 qua **MQTTS TLS (`8883`)** và Web PWA qua **MQTT over WSS (`8084`)**, xác thực bằng `Username/Password` và hỗ trợ gói tin **Retained** để lưu trạng thái cấu hình mới nhất. |
| **Tầng điều khiển & hiển thị** | Web Dashboard PWA (`dashboard/`) | Màn hình đăng nhập EMQX, cấu hình 0–6 van linh hoạt, chỉnh ngưỡng ẩm/tham số an toàn v2, nhận diện giống cây 3 lớp, hiển thị pha tưới/lỗi, biểu đồ độ ẩm 24h & phút tưới 7 ngày, chế độ Giả lập kiểm thử. |

---

## 2. Cơ chế Provisioning 1 lần (Captive Portal + NVS)

Để tránh việc phải cài cứng mật khẩu Wi-Fi hay tài khoản EMQX trong mã nguồn công khai trên GitHub, firmware triển khai cơ chế cấu hình động qua **Non-Volatile Storage (NVS)**:

1. **Điều kiện kích hoạt Captive Portal (`EcoGrow-Setup`):**
   - Lần đầu cấp nguồn khi NVS (`ecogrow_wifi`) chưa có thông tin mạng.
   - Hoặc khi người dùng **nhấn giữ nút `BOOT` (`GPIO 0`) trong `3` giây** lúc mạch đang chạy (`WIFI_RESET_HOLD_MS = 3000UL`) để xóa cấu hình cũ và đổi sang Wi-Fi/Broker mới.
2. **Luồng cấu hình tại `http://192.168.4.1`:**
   - ESP32 mở đồng thời SoftAP (`EcoGrow-Setup`) + `DNSServer` (chuyển hướng mọi truy vấn tên miền về `192.168.4.1` để điện thoại tự bật trang đăng nhập) + `WebServer` dựng sẵn HTML/CSS/SVG nội bộ siêu nhẹ (buffer `8192U`, dự phòng footer `2800U` để giao diện luôn trọn vẹn khi quét nhiều mạng).
   - Cho phép quét danh sách Wi-Fi `2.4GHz` lân cận kèm RSSI, điền mật khẩu Wi-Fi và thông số **EMQX Cloud** (`Host`, `Port 8883`, `Username`, `Password`).
3. **Bền vững & Non-blocking:**
   - Sau khi lưu vào hai phân vùng NVS `ecogrow_wifi` và `ecogrow_mqtt`, ESP32 tự khởi động lại. Nếu mạng nhà bị mất tạm thời, hàm `ensure_network_nonblocking()` tự thử kết nối lại theo chu kỳ mà **không chặn vòng lặp tưới** hay làm kích hoạt Watchdog `8s`.

### Các phân vùng NVS trên ESP32 (`Preferences`)
| Namespace NVS | Dữ liệu lưu trữ | Mục đích |
|---|---|---|
| `ecogrow_wifi` | `ssid`, `pass` | Giữ thông tin Wi-Fi qua các lần mất điện |
| `ecogrow_mqtt` | `host`, `port`, `user`, `pass` | Thông số kết nối EMQX Cloud TLS |
| `ecogrow_cfg` | Tham số an toàn v2 (`mid_grd`, ...), tọa độ `lat`/`lon`, ngưỡng từng van, chế độ `zX_smt`, mốc hiệu chuẩn cảm biến `zX_dry`/`zX_wet`, bản đồ chân động (`zX_en`, `zX_rel`, `zX_hsen`, `zX_sen`) | Khởi động lại vẫn giữ đúng cấu hình chân GPIO, hiệu chuẩn, chế độ từng van & thông số v2 đã cài từ Web |
| `ecogrow_sch` | Danh sách lịch tưới (`s_schedule_count`, mảng `local_schedule_t`) | Chạy lịch tưới độc lập kể cả khi mất Internet |
| `ecogrow_hist` | `magic` (`EGH1`) + mảng `days[7]` (`1.288` bytes: giây tưới từng vùng & độ ẩm TB mỗi giờ `00h..23h`) | Bộ đệm offline 7 ngày chống mất lịch sử khi cúp điện hoặc mất Wi-Fi; chỉ ghi khi đóng van hoặc sang giờ mới để bảo vệ Flash |

---

## 3. Đồng bộ đa thiết bị, Hợp đồng MQTT & Chân GPIO động

1. **Đồng bộ giữa các thiết bị Web (`app/config` — `retain: true`):**
   - Khi một thiết bị (máy tính/điện thoại) thêm, sửa, xóa van hoặc đổi lịch/ngưỡng/hiệu chuẩn/quy tắc thời tiết, Web xuất bản toàn bộ cấu hình kèm `senderId` (`WEB_SESSION_ID`) và `updatedAt` lên `ecogrow/esp32/app/config` với cờ `retain = true` (bao gồm `soilDryRaw`, `soilWetRaw` từng van).
   - Khi mở Web từ một tablet khác và đăng nhập cùng tài khoản EMQX, trình duyệt lập tức nhận gói Retained mới nhất để đồng bộ y hệt danh sách van, tên, giống cây, hiệu chuẩn và lịch tưới (bỏ qua nếu `senderId` trùng chính phiên đang mở).
2. **Đồng bộ chân phần cứng xuống ESP32 (`hardware/config` — `retain: true`):**
   - Mỗi lần cấu hình van thay đổi trên Web, Web gửi gói JSON rút gọn `{"zones":[{"id":1,"r":26,"s":34},...]}` lên `ecogrow/esp32/hardware/config`.
   - ESP32 đóng toàn bộ van đang mở về trạng thái an toàn (`RELAY_INACTIVE_LEVEL`), kiểm tra chân gửi xuống có nằm trong **Allowlist hợp lệ** (10 chân Relay an toàn `26, 27, 14, 25, 13, 18, 19, 21, 22, 23`; 6 chân ADC1 `34, 35, 32, 33, 36, 39`), đồng bộ cờ `has_sensor` vào lõi `irrigation_ctrl` cho đủ 6 vùng, chạy `pinMode(..., OUTPUT)` cho các chân mới và lưu ngay xuống `ecogrow_cfg`.
   - Với các van bị bỏ chọn cảm biến (`s = 0`), ESP32 không đọc ADC, trả giá trị `null` trong `sensors.soil` & `sensors.soilRaw` (tránh báo lỗi `ADC_LOW`/`ADC_HIGH` giả), bỏ qua kiểm tra $\Delta Moisture$ và trên Web khóa van đó ở chế độ **Theo lịch cố định**.
3. **Các hợp đồng MQTT đồng nhất Web ↔ ESP32 (Buffer cố định `1536` bytes):**
   - **Tối ưu trần EMQX Serverless (`≤ 10` subscription/client):** ESP32 gom `30` topic từng vùng xuống còn **`8` wildcard/system subscriptions** (`valve/+/set`, `zone/+/+` + 6 topic hệ thống); Web dùng **`6/10`** (thêm `history/d/+`).
   - **`ecogrow/esp32/history/d/{01..31}`** *(ESP32 → Web, `retain: true`)*: `{"d":"YYYY-MM-DD","w":1260,"wz":[...],"m":[[...24...],...]}` — lưu xoay vòng **31 ngày gần nhất** trên EMQX (tối đa `781` B/ngày, xem chi tiết tại [telemetry_history_spec.md](telemetry_history_spec.md)).
   - **`ecogrow/esp32/emergency/stop`** *(Web → ESP32)*: `{"active":true|false,"durationSec":900}` — khóa dừng khẩn cấp `15` phút ưu tiên cao nhất; ESP32 tự đếm ngược offline bằng `millis()` và phản hồi `emergencyStop`, `emergencyRemainingSec` qua topic `state`.
   - **`ecogrow/esp32/zone/{1..6}/mode`** *(Web → ESP32)*: `{"smartMode":true|false}` — chuyển chế độ *Tự động thông minh / Theo lịch* từng van, lưu bền vào `ecogrow_cfg` (`zX_smt`) và phản hồi qua `state.zones[].smart`.
   - **`ecogrow/esp32/zone/{1..6}/calibrate`** *(Web → ESP32)*: `{"action":"capture_dry"|"capture_wet"|"reset"|"set","dryRaw":3200,"wetRaw":1200}` — hiệu chuẩn 2 điểm cảm biến đất theo từng van (`dryRaw - wetRaw ≥ 300`, trong biên `100..4000`), lưu NVS (`zX_dry`/`zX_wet`), trả `dryRaw`/`wetRaw` qua `state` và `soilRaw` qua `sensors`.
   - **`ecogrow/esp32/schedule/set`** *(Web → ESP32)*: Web gửi định dạng chuẩn hóa **`[{"zone":1,"hour":6,"minute":15,"daysMask":85,"durationMin":10,"enabled":true}]`** (tối đa `12` lịch, bỏ lịch giả lập ở chế độ thực tế; `daysMask` bit `0=CN .. bit 6=T7`). Firmware ESP32 đồng thời hỗ trợ tương thích ngược định dạng cũ (`zoneId`, `"HH:MM"`, mảng `days`).
   - **`ecogrow/esp32/zone/{1..6}/config`** *(Web → ESP32)*: Đồng bộ `minMoisture`, `maxMoisture` (bắt buộc chênh **`≥ 10%`** ở cả Web và ESP32), `durationMin`, `hasSensor`, `smartMode`. Nếu gửi sai biên, ESP32 từ chối và đẩy cảnh báo `INVALID_THRESHOLD_GAP`.

---

## 4. Kiến trúc bảo mật & Hướng mở rộng thương mại (Multi-tenant IoT)

### Hiện trạng bảo mật
- Mật khẩu Wi-Fi và EMQX không lưu trong mã nguồn GitHub: phía ESP32 lưu trong **NVS**, phía Web lưu tạm trong `localStorage` của trình duyệt người dùng và bị xóa sạch khi bấm **Đăng xuất**.
- Toàn bộ giao tiếp mạng đều mã hóa **TLS** (`8883` cho ESP32 qua `WiFiClientSecure`, `wss://` cổng `8084` cho trình duyệt).

### Lộ trình nâng cấp cho hàng nghìn hộ gia đình (Multi-tenant)
1. **Định danh phần cứng theo eFuse MAC (`Device ID`):** Mỗi ESP32 tự sinh định danh duy nhất từ địa chỉ MAC (hiện firmware đã dùng `ecogrow-esp32-%08lx` làm `Client ID`) và tách prefix topic thành `ecogrow/<DeviceID>/#` thay vì dùng chung `ecogrow/esp32`.
2. **Ghép nối qua mã QR & Liên kết tài khoản:** In mã QR chứa `Device ID` lên hộp thiết bị; khi người dùng quét QR trên App, Backend gắn `Device ID` vào tài khoản của họ — giúp **1 tài khoản quản lý nhiều mạch ESP32** và tự nạp danh sách thiết bị trên mọi máy đăng nhập.
3. **Đăng ký tự động & Phân quyền ACL trên EMQX:** Backend (Node.js / Supabase / Firebase) tiếp nhận đăng ký người dùng mới, gọi API quản trị của EMQX tạo tài khoản MQTT riêng và gắn luật **ACL (Authorization)** chỉ cho phép đọc/ghi đúng nhánh `ecogrow/<DeviceID>/#` thuộc sở hữu.

---

## 5. Kỹ thuật thi công dây cảm biến & vỏ bảo vệ ngoài trời

Khi kéo dây cảm biến Analog từ hộp điều khiển trung tâm ra bồn hoa/sân cỏ, áp dụng 4 biện pháp thực địa sau:
1. **Chống suy hao & nhiễu EMI trên dây dài (> 2–3m):** Dùng dây tín hiệu bọc chống nhiễu hoặc **cáp mạng LAN Cat5e/Cat6** xoắn đôi kết hợp mạch lọc thông thấp **RC** tại đầu vào ADC (firmware lấy trung bình `SOIL_SAMPLE_COUNT = 5U` mẫu). Với khoảng cách lớn (> 5–10m), cân nhắc cảm biến chuẩn công nghiệp **RS485 Modbus**.
2. **Chống nước & ăn mòn đầu mạch cảm biến:** Đổ **keo epoxy** hoặc bọc **ống co nhiệt có keo** bịt kín toàn bộ phần linh kiện điện tử và mối hàn ở đầu trên bản mạch cảm biến điện dung; khuyến nghị cấp nguồn cảm biến gián đoạn qua GPIO/MOSFET mỗi khi đo.
3. **Bảo vệ chân ADC & chống nước chảy ngược vào hộp:** Mắc nối tiếp điện trở hạn dòng **1kΩ – 4.7kΩ** trên đường tín hiệu về ESP32; đặt **ốc siết cáp (cable gland) ở mặt đáy hộp IP65** và uốn dây võng chữ U (**drip loop**) để nước mưa nhỏ giọt xuống đất thay vì men theo dây vào mạch.
4. **An toàn cơ học ngoài vườn:** Đi dây sát mép tường/gạch bồn hoa hoặc luồn trong **ống nhựa HDPE / ống ruột gà** bảo vệ khỏi máy cắt cỏ và côn trùng gặm nhấm.

---

## 6. Triển khai phần cứng trên mạch in PCB 4 lớp (`ESP32-PICO-V3`)

Ngoài bản thử nghiệm đấu nối bằng ESP32 DevKit và module rời, kiến trúc trên đã được hiện thực hóa trên bo mạch **PCB 4 lớp (`165 × 110 mm`, FR-4 `1.6 mm`, đồng `1 oz`)** tại [`hardware/pcb_4layer/`](../hardware/pcb_4layer/README.md):
- **Phân lớp 4 tầng:** `F.Cu` (tín hiệu, RF `50 Ω`, nguồn dòng cao) · `In1.Cu` (`GND` liền mạch, khoét trống keepout dưới anten 2.4 GHz) · `In2.Cu` (mặt phẳng nguồn chia `+3V3` & `/+5V_BUCK`) · `B.Cu` (bus `ADC1` / `RELAY_CH1..6` song song).
- **Bảo vệ & giao tiếp:** Jack DC 2.1 mm (`12V`) qua PTC `5A` + chống ngược `SS34` + TVS `SMBJ15A` → Buck `LM2596S-5.0` → diode OR `D4/D5` → `AMS1117-3.3`; cổng `USB-C 16P` + ESD `USBLC6-2SC6` + `CH340C` nạp tự động; 6 ngõ `ADC1` có lọc RC (`2.2 kΩ + 100 nF`); 6 kênh relay `SRD-05VDC-SL-C` cách ly quang `PC817` kèm diode dập xung cả phía cuộn hút (`1N4148`) lẫn ngõ ra van (`1N4007`).
- **Lưu ý ánh xạ chân:** Trên PCB 4 lớp dùng `ESP32-PICO-V3`, `RELAY_CH6` được gán cố định vào **`GPIO 19`** (vì `GPIO 18` là Flash nội bộ của chip SiP).
