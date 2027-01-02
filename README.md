# EcoGrow Smart Care — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (ESP32 + Web PWA)

**EcoGrow Smart Care** là hệ thống IoT chăm sóc sân vườn hoạt động theo kiến trúc **Offline-first**, kết hợp **đo độ ẩm đất trực tiếp tại gốc cây (ESP32 + cảm biến điện dung + van điện từ 12V NC)** với **dự báo thời tiết trực tuyến (Open-Meteo API)** và **điều khiển bảo mật qua EMQX Cloud MQTT (TLS)**.

- **Phiên bản hiện tại:** **`v3.5.4`** (Dashboard **`15` file JS + `10` file CSS**, Firmware ESP32 **`6` module C++ + lõi MISRA-C**, Service Worker **`ecogrow-v48`**)
- **Web Dashboard PWA trực tuyến:** https://egrow32.pages.dev *(Cloudflare Pages)* · https://egrow32.netlify.app *(Netlify)*

---

## Hình ảnh sản phẩm

### Web Dashboard PWA (Light / Dark · 48 cảnh thời tiết động)

![Trang chủ EcoGrow Smart Care — Giao diện Sáng](docs/images/dashboard-overview-light.png)

| Dự báo thời tiết (Giao diện Tối · Biểu đồ 7 ngày) | Điều khiển van 0–6 kênh & Ngưỡng ẩm |
| --- | --- |
| ![Trang Thời tiết nền Tối](docs/images/dashboard-weather-dark.png) | ![Trang Điều khiển van](docs/images/dashboard-valves-light.png) |

### Mạch PCB 4 lớp (`ESP32-PICO-V3`) & Vỏ hộp kín ngoài trời

![Tổng quan 3D mạch PCB 4 lớp EcoGrow Smart Care](hardware/pcb_4layer/fab/render_3d_iso.png)

| Vỏ hộp kín treo tường ngoài trời | Tách lớp lắp ghép (Đáy · PCB · Gioăng TPU · Nắp kín) |
| --- | --- |
| ![Vỏ hộp kín ngoài trời](hardware/enclosure/docs/outdoor_assembled.png) | ![Tách lớp vỏ hộp ngoài trời](hardware/enclosure/docs/outdoor_exploded.png) |

---

## Bản đồ tài liệu dự án

| Tài liệu | Mục đích |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | **Kiến trúc kỹ thuật & Dữ liệu:** Offline-first, Captive Portal + NVS, bản đồ **15 MQTT Topic**, bảo mật Multi-tenant QR, lưu lịch sử **31 ngày** không cần DB và bản đồ vị trí mã nguồn. |
| [docs/irrigation-algorithm.md](docs/irrigation-algorithm.md) | **Thuật toán tưới thông minh v2:** 6 cấp ưu tiên, Dừng khẩn cấp `15p`, tưới mồi `1/3` (*Rain Headroom*), hiệu chuẩn 2 điểm, lỗi 2 tầng & bảng tham số `irrigation_config.h`. |
| [docs/operations-and-dev.md](docs/operations-and-dev.md) | **Vận hành, kiểm thử & phát triển:** Thực tế vs Giả lập, 3 chế độ van, 7 kịch bản theo giờ, chuẩn **MISRA-C:2012**, Unit Test GCC, nạp ESP32 & CI/CD. |
| [hardware/README.md](hardware/README.md) | **Phần cứng & Đấu nối thử nghiệm:** sơ đồ đấu dây `ESP32 DevKit V1 + LM2596 + Relay + Van 12V NC + 1N4007`. |
| [hardware/pcb_4layer/README.md](hardware/pcb_4layer/README.md) | **Thiết kế PCB 4 lớp (`ESP32-PICO-V3`):** schematic A2, stackup `165 × 110 mm`, ERC/DRC `0` lỗi & bộ file sản xuất JLCPCB. |
| [hardware/enclosure/README.md](hardware/enclosure/README.md) | **Vỏ hộp kín treo tường ngoài trời:** nguồn OpenSCAD, 3 file STL in 3D, gioăng TPU & khuyến nghị lắp đặt. |

---

## 1. Kiến trúc tổng thể hệ thống

```mermaid
flowchart LR
    S["Cảm biến độ ẩm đất điện dung<br/>(ADC1: GPIO 34, 35, 32, 33, 36, 39)"] -->|Analog có dây| ESP["ESP32 (Offline-first)<br/>MISRA-C:2012 + NVS + WDT 8s"]
    ESP -->|Active-LOW<br/>Relay GPIO động| RELAY["Relay 5V (Opto cách ly)<br/>+ Diode 1N4007"]
    RELAY -->|12V DC| VALVES["Van điện từ nước 12V NC<br/>(Linh hoạt 0–6 khu vực)"]

    ESP <-->|"MQTT over TLS (Port 8883)"| BROKER["EMQX Cloud Serverless<br/>(Broker + Retained Storage)"]
    BROKER <-->|"MQTT over WSS (Port 8084)"| WEB["Web Dashboard PWA<br/>(Cloudflare Pages / Netlify HTTPS)"]

    METEO["Open-Meteo Weather API<br/>(T°C, Ẩm KK, % Mưa, WMO, Sunrise/Sunset)"] -->|HTTPS JSON| WEB
    METEO -->|Đồng bộ chu kỳ 30p| ESP
```

---

## 2. Cấu trúc thư mục dự án

```text
ecogrow-smart-care/
├── dashboard/                          # Web Dashboard PWA (HTML/CSS/JS thuần, không dùng framework/bundler)
│   ├── index.html                      # Trang đăng nhập EMQX + 8 màn hình điều khiển & 4 modal
│   ├── js/                             # 15 module JavaScript đánh số 01 → 15 (tách logic rõ ràng, chú thích tiếng Việt)
│   │   ├── 01-config-plants.js         # Hằng số an toàn, chân GPIO, 16 preset & 206 từ khóa cây trồng
│   │   ├── 02-i18n.js                  # 34 tỉnh/thành, từ điển song ngữ VI/EN, dịch log & cảnh báo
│   │   ├── 03-state-persistence.js     # DEFAULT_STATE, biến runtime/UI, localStorage & sessionStorage
│   │   ├── 04-history.js               # Lịch sử 31 ngày, chuỗi độ ẩm 24h trượt & dữ liệu mẫu giả lập
│   │   ├── 05-helpers.js               # Hàm tiện ích thời gian, nhật ký, Toast, escapeHtml
│   │   ├── 06-plant-engine.js          # Nhận diện cây trồng 3 lớp (nội bộ + tiền tố + Wikipedia)
│   │   ├── 07-ui-shell.js              # Theme Sáng/Tối, Sidebar, focus trap WAI-ARIA, view/hash, Undo/Slide/PWA
│   │   ├── 08-weather.js               # Open-Meteo API, hệ số tưới thông minh & renderWeather()
│   │   ├── 09-valve-control.js         # Bật/tắt van & Dừng khẩn cấp 15p (E-Stop)
│   │   ├── 10-mqtt.js                  # Kết nối WSS MQTT, LWT, ACK 6s, đồng bộ lịch & màn hình đăng nhập
│   │   ├── 11-simulation.js            # Máy trạng thái v2, chuyển đổi Thực tế ↔ Giả lập & vòng lặp runTick()
│   │   ├── 12-render-overview.js       # Render Tổng quan, cảm biến, banner lỗi, cảnh báo, Cài đặt, Nhật ký, MQTT
│   │   ├── 13-render-valves-schedules.js # Render nhãn GPIO, Van, Modal cài đặt van & Lịch tưới
│   │   ├── 14-charts.js                # 3 biểu đồ Chart.js & lịch lọc khoảng ngày (tối đa 7 ngày)
│   │   └── 15-events-init.js           # Khởi tạo state, 16 nhóm sự kiện DOM & DOMContentLoaded
│   ├── css/                            # 10 module CSS đánh số 01 → 10 (giữ nguyên thứ tự cascade)
│   │   ├── 01-tokens-base.css          # Biến màu :root, theme Sáng/Tối, reset & typography
│   │   ├── 02-layout-topbar.css        # App shell, Sidebar/Rail, Topbar, đổi ngôn ngữ & theme ripple
│   │   ├── 03-components.css           # Card, Badge, Button, thẻ độ ẩm, Mini list, Switch
│   │   ├── 04-views-valves-schedules.css # Trang Điều khiển van & Lịch tưới
│   │   ├── 05-views-analytics-settings.css # Trang Biểu đồ, MQTT, Cài đặt & Cẩm nang
│   │   ├── 06-overlays-modals.css      # Modal, Slide-to-Confirm, Undo Pill, Toast
│   │   ├── 07-mobile-nav.css           # Điều hướng đáy mobile & breakpoint khung chính
│   │   ├── 08-theme-glass-banners.css  # Kính mờ Liquid Acrylic, banner lỗi/offline & trang đăng nhập
│   │   ├── 09-weather-oppo.css         # Widget thời tiết #smartBanner & trang #view-weather (OPPO/ColorOS)
│   │   └── 10-responsive-mobile.css    # Tinh chỉnh responsive mobile (≤640/600/540/400px, nạp cuối)
│   ├── weather-sky/                    # Module đồ họa bầu trời độc lập (8 WMO × 6 khung giờ = 48 cảnh)
│   │   ├── weather-sky.css             # Gradient, hòa trộn sáng, bộ lọc mây WebP & lớp đọc chữ
│   │   ├── weather-sky.js              # Logic dựng lớp WebP + mưa/sét/tuyết Canvas 2D (không WebGL)
│   │   └── assets/                     # 8 ảnh WebP nhẹ (tổng 177.3 KB)
│   ├── manifest.json                   # Cấu hình cài đặt PWA (Android / iOS / Desktop)
│   ├── sw.js                           # Service Worker cache 39 tệp cốt lõi (ecogrow-v48)
│   └── icon.svg                        # Biểu tượng ứng dụng vector
├── tools/
│   └── weather-sky-demo.html           # Trang kiểm thử cục bộ 48 cảnh (không deploy lên web)
├── firmware/                           # Firmware nhúng tách lõi thuần chuẩn MISRA-C:2012 & Ganssle
│   ├── include/irrigation_config.h     # Hằng số an toàn v2, GPIO, lịch sử 7d/31d, EMQX TLS & Captive Portal
│   ├── include/irrigation_ctrl.h       # API lõi State Machine v2 & History (C99 thuần)
│   ├── src/irrigation_ctrl.c           # Lõi C99 thuần (zero heap, 1 điểm return, chống tràn millis)
│   ├── test/test_irrigation_ctrl.c     # Bộ Unit Test C99 cho 6 vùng tưới & lịch sử 7 ngày
│   ├── test/check_esp32_connection.py  # Kiểm tra cổng COM, Flash ID, MAC & Serial ESP32
│   ├── esp32_hardware_test/            # Sketch kiểm thử riêng 6 kênh Relay & 6 kênh ADC1
│   └── esp32_firmware_sample/          # Adapter ESP32 đã tách 6 module C++ (Arduino IDE tự nhận tab)
│       ├── esp32_firmware_sample.ino   # Module chính: khởi tạo setup() & vòng lặp loop()
│       ├── ecogrow_state.h             # Module 00: Kiểu dữ liệu, hằng số & trạng thái extern dùng chung
│       ├── 01_hw_io.h / .cpp           # Module 01: GPIO Relay, đọc ADC đất & Watchdog 8s
│       ├── 02_storage_nvs.h / .cpp     # Module 02: Lưu/đọc NVS (cấu hình, lịch, lịch sử, Wi-Fi/MQTT)
│       ├── 03_wifi_portal.h / .cpp     # Module 03: Captive Portal EcoGrow-Setup & nút BOOT 3s
│       ├── 04_mqtt_bridge.h / .cpp     # Module 04: Wi-Fi/MQTT TLS, LWT, nhận lệnh & gửi telemetry/alert
│       └── 05_scheduler_weather.h/.cpp # Module 05: NTP UTC+7, lịch cục bộ & thời tiết HTTPS Open-Meteo
├── hardware/
│   ├── README.md                       # Sơ đồ đấu nối bản thử nghiệm & mục lục phần cứng
│   ├── pcb_4layer/                     # Bo điều khiển trung tâm 4 lớp ESP32-PICO-V3 (165 × 110 mm)
│   └── enclosure/                      # Vỏ hộp kín treo tường ngoài trời kiểu IP65 (OpenSCAD + STL)
├── docs/                               # Tài liệu kỹ thuật, thuật toán, vận hành & báo cáo sản phẩm
│   ├── architecture.md
│   ├── irrigation-algorithm.md
│   └── operations-and-dev.md
├── netlify.toml                        # publish = "dashboard" + ignore build thừa
└── README.md
```

---

## 3. Tính năng cốt lõi

- **Web Dashboard PWA (8 màn hình, VI/EN, Light/Dark):**
  - Mặc định vào màn hình đăng nhập EMQX (`Chế độ Thực tế`), kèm **Dùng thử Chế độ Giả lập** chạy trọn lõi v2 trên trình duyệt.
  - Quản lý linh hoạt **0–6 van động**, đổi chân Relay/ADC1 trực tiếp trên Web (`hardware/config`), đồng bộ đa thiết bị (`app/config`), hỗ trợ **van không cảm biến**.
  - **Nhận diện giống cây 3 lớp:** `16` giống cây mẫu (`5` nhóm) + `18` nhóm quy tắc (`206` từ khóa) + Wikipedia VI/EN (`2.5s` timeout).
  - **Thời tiết thông minh & 48 cảnh bầu trời động:** Open-Meteo (`34` tỉnh/thành A–Z), module `weather-sky/` thuần **WebP (`177.3 KB`) + CSS + Canvas 2D** (không WebGL).
  - **Biểu đồ & lịch sử 31 ngày không cần Database:** `3` biểu đồ `Chart.js`, lấy mẫu `1h/lần`, tích lũy giây thực tế, lịch chọn tối đa `7` ngày (rõ/mờ ngày còn/mất dữ liệu).
  - **An toàn thao tác:** `Slide-to-Confirm` cho Dừng khẩn cấp `15p` và Xóa van, `Undo Pill` `5s`, `MQTT LWT` + cảnh báo ngoại tuyến `#globalOfflineBanner`, chuẩn Accessibility WCAG AA.
- **Firmware ESP32 (MISRA-C:2012, Offline-first):**
  - Hàng đợi tuần tự `1` van/lúc, **tưới mồi `1/3` + *Rain Headroom*** (`rainProb ≥ 70%`), khóa trưa nắng (`11h–14h > 33°C`), cứu hạn `≤ 25%`, hiệu chuẩn 2 điểm từng van (`dryRaw`/`wetRaw`), phát hiện lỗi 2 tầng (ADC biên + `ΔMoisture ≥ 4%`).
  - **Captive Portal `EcoGrow-Setup`** (`http://192.168.4.1`, giữ nút `BOOT` `3s`), lưu NVS, **MQTT TLS `8883` + LWT**, tối ưu **`8/10` wildcard subscriptions** & `WDT 8s`.

---

## 4. Phần cứng & Chân GPIO tóm tắt

Hệ thống giới hạn tối đa **6 van** vì khi ESP32 bật Wi-Fi chỉ còn bộ **`ADC1`** hoạt động ổn định với đúng **6 chân** (`GPIO 34, 35, 32, 33, 36, 39`).

| Nhóm | Danh sách chân hỗ trợ | Mặc định Van 1 → 6 |
| --- | --- | --- |
| **Relay (Active-LOW)** | `GPIO 26, 27, 14, 25, 13, 18, 19, 21, 22, 23` | `26, 27, 14, 25, 13, 18` *(DevKit)* · **`19`** *(chân 6 trên PCB 4L)* |
| **Cảm biến đất (ADC1)** | `GPIO 34, 35, 32, 33, 36, 39` | `34, 35, 32, 33, 36, 39` |
| **Reset Wi-Fi / Portal** | `GPIO 0` (`BOOT`) | Giữ `3` giây để mở `EcoGrow-Setup` |

*(Xem sơ đồ đấu nối bản thử nghiệm tại [hardware/README.md](hardware/README.md), bản PCB 4 lớp tại [hardware/pcb_4layer/README.md](hardware/pcb_4layer/README.md), và vỏ hộp ngoài trời tại [hardware/enclosure/README.md](hardware/enclosure/README.md).)*

---

## 5. Khởi chạy nhanh (Unit Test · Nạp ESP32 · Xem trước Web)

### Chạy Unit Test lõi MISRA-C trên máy tính
```powershell
gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes `
  -I firmware/include firmware/src/irrigation_ctrl.c firmware/test/test_irrigation_ctrl.c -o firmware/test/test_irrigation_ctrl.exe
.\firmware\test\test_irrigation_ctrl.exe
```

### Biên dịch & nạp ESP32 (`Arduino CLI`, thay `COM3` bằng cổng thực tế)
```powershell
New-Item -ItemType Directory -Force -Path firmware/build/esp32_firmware_sample/include | Out-Null
Copy-Item firmware/esp32_firmware_sample/* firmware/build/esp32_firmware_sample/ -Force
Copy-Item firmware/include/irrigation_config.h firmware/build/esp32_firmware_sample/irrigation_config.h -Force
Copy-Item firmware/include/irrigation_config.h firmware/build/esp32_firmware_sample/include/irrigation_config.h -Force
Copy-Item firmware/include/irrigation_ctrl.h firmware/build/esp32_firmware_sample/irrigation_ctrl.h -Force
Copy-Item firmware/include/irrigation_ctrl.h firmware/build/esp32_firmware_sample/include/irrigation_ctrl.h -Force
Copy-Item firmware/src/irrigation_ctrl.c firmware/build/esp32_firmware_sample/irrigation_ctrl.c -Force

arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs firmware/build/esp32_firmware_sample
arduino-cli upload -p COM3 --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs,UploadSpeed=115200 firmware/build/esp32_firmware_sample
```

### Chạy thử Web Dashboard cục bộ
```powershell
python -m http.server 8765 --bind 0.0.0.0 --directory dashboard
```
Mở `http://localhost:8765` trên máy tính hoặc `http://<IP-máy-tính>:8765` trên điện thoại cùng mạng Wi-Fi.

### Triển khai trực tuyến (Cloudflare Pages & Netlify)
- **Cloudflare Pages:** https://egrow32.pages.dev *(publish trực tiếp thư mục `dashboard/` từ nhánh `main`)*
- **Netlify:** https://egrow32.netlify.app *(cấu hình trong [netlify.toml](netlify.toml), chỉ build khi `dashboard/` thay đổi; thêm `[skip ci]` khi chỉ sửa `firmware/` hoặc `docs/`)*
