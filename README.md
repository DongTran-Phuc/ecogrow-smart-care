# EcoGrow Smart Care — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (ESP32 + Web PWA)

**EcoGrow Smart Care** là hệ thống IoT chăm sóc sân vườn hoạt động theo kiến trúc **Offline-first**, kết hợp **đo độ ẩm đất trực tiếp tại gốc cây (ESP32 + cảm biến điện dung + van điện từ 12V)** với **dự báo thời tiết trực tuyến (Open-Meteo API)** và **điều khiển bảo mật qua EMQX Cloud MQTT (TLS)**.

- **Phiên bản hiện tại:** **`v3.5.1`** (Service Worker **`ecogrow-v39`**)
- **Web Dashboard PWA trực tuyến:** https://egrow32.pages.dev *(Cloudflare Pages)* · https://egrow32.netlify.app *(Netlify)*
- **Báo cáo tổng quan sản phẩm:** [docs/PRODUCT_REPORT.md](docs/PRODUCT_REPORT.md)
- **Tài liệu luồng vận hành & thuật toán:** [docs/WORKFLOW_GUIDE.md](docs/WORKFLOW_GUIDE.md)
- **Đặc tả thuật toán an toàn v2:** [docs/smart_irrigation_v2_spec.md](docs/smart_irrigation_v2_spec.md)
- **Đặc tả lịch sử độ ẩm & tưới (31 ngày EMQX):** [docs/telemetry_history_spec.md](docs/telemetry_history_spec.md)
- **Kiến trúc & Bản đồ MQTT:** [docs/architecture.md](docs/architecture.md)
- **Quy trình phát triển & chuẩn MISRA-C:** [docs/development_workflow.md](docs/development_workflow.md)
- **Báo cáo thiết kế mạch PCB 4 lớp (ESP32-PICO-V3):** [hardware/pcb_4layer/README.md](hardware/pcb_4layer/README.md)
- **Thiết kế vỏ hộp kín treo tường ngoài trời (OpenSCAD / STL):** [hardware/enclosure/README.md](hardware/enclosure/README.md)

---

## 1. Kiến trúc tổng thể hệ thống

```mermaid
flowchart LR
    S["Cảm biến độ ẩm đất điện dung<br/>(ADC1: GPIO 34, 35, 32, 33, 36, 39)"] -->|Tín hiệu Analog có dây| ESP["ESP32 DevKit V1<br/>(Offline-first MISRA-C:2012<br/>Watchdog 8s + NVS + Captive Portal)"]
    ESP -->|Kích Active-LOW<br/>Relay GPIO động| RELAY["Module Relay 5V (Opto cách ly)<br/>+ Diode 1N4007"]
    RELAY -->|Nguồn 12V DC| VALVES["Van điện từ nước 12V NC<br/>(Linh hoạt 0–6 khu vực)"]

    ESP <-->|"MQTT over TLS (Port 8883)"| BROKER["EMQX Cloud Serverless<br/>(Xác thực Username / Password)"]
    BROKER <-->|"MQTT over WSS (Port 8084)"| WEB["Web Dashboard PWA<br/>(Cloudflare Pages / Netlify HTTPS)"]

    METEO["Open-Meteo Weather API<br/>(Nhiệt độ, Độ ẩm KK, Xác suất mưa)"] -->|HTTPS JSON| WEB
    METEO -->|Đồng bộ chu kỳ 30p| ESP
```

---

## 2. Cấu trúc thư mục dự án

```text
ecogrow-smart-care/
├── dashboard/                          # Web Dashboard PWA (HTML/CSS/JS thuần, không phụ thuộc framework)
│   ├── index.html                      # Trang đăng nhập EMQX + 8 màn hình điều khiển
│   ├── styles.css                      # Giao diện Liquid Glass (Light/Dark Mode) & Responsive Mobile
│   ├── app.js                          # Logic MQTT, đồng bộ đa thiết bị, cây trồng 3 lớp, biểu đồ Chart.js
│   ├── manifest.json                   # Cấu hình cài đặt ứng dụng PWA (Android / iOS / Windows)
│   ├── sw.js                           # Service Worker quản lý cache ngoại tuyến (ecogrow-v39)
│   ├── weather-sky/                    # Module nền bầu trời thời tiết độc lập (8 WMO × 6 khung giờ)
│   │   ├── weather-sky.css             # Style 48 cảnh bầu trời WebP + CSS (không WebGL)
│   │   ├── weather-sky.js              # Logic dựng lớp nền WebP + mưa/sét/tuyết Canvas 2D
│   │   └── assets/                     # 8 ảnh WebP (mây âm u, mây cumulus, hào quang, tia nắng)
│   └── icon.svg                        # Biểu tượng ứng dụng vector
├── tools/                              # Công cụ kiểm thử cục bộ (không deploy lên web)
│   └── weather-sky-demo.html           # Trang test độc lập 48 cảnh (dùng chung CSS/JS thật)
├── firmware/                           # Firmware nhúng tách lõi chuẩn MISRA-C:2012 & Ganssle Standard
│   ├── include/
│   │   ├── irrigation_config.h         # Hằng số an toàn v2, cấu hình GPIO, EMQX TLS & Captive Portal
│   │   └── irrigation_ctrl.h           # Kiểu dữ liệu & API lõi State Machine tưới tiêu
│   ├── src/
│   │   └── irrigation_ctrl.c           # Lõi C99 thuần (hàng đợi tuần tự, tưới mồi 1/3, ΔMoisture, chống tràn millis)
│   ├── test/
│   │   ├── test_irrigation_ctrl.c      # Bộ Unit Test C99 cho toàn bộ 6 vùng tưới
│   │   └── check_esp32_connection.py   # Công cụ kiểm tra cổng COM, Flash ID, MAC & Serial ESP32
│   ├── esp32_hardware_test/
│   │   └── esp32_hardware_test.ino     # Sketch test riêng phần cứng (ADC, Relay sweep, Wi-Fi, MQTT)
│   └── esp32_firmware_sample.ino       # Firmware chính ESP32 (Captive Portal, NVS, TLS 8883, Watchdog)
├── hardware/                           # Phần cứng: sơ đồ đấu nối, PCB 4 lớp & vỏ hộp ngoài trời
│   ├── pinout.md                       # Sơ đồ đấu nối nhanh bản thử nghiệm (ESP32 DevKit + module)
│   ├── pcb_4layer/                     # Bo điều khiển trung tâm 4 lớp tích hợp ESP32-PICO-V3 (QFN-48)
│   │   ├── ecogrow_controller_4l.kicad_pro  # Project KiCad 10
│   │   ├── ecogrow_controller_4l.kicad_sch  # Sơ đồ nguyên lý khổ A2 (6 khối chức năng)
│   │   ├── ecogrow_controller_4l.kicad_pcb  # Mạch in PCB 4 lớp (165 × 110 mm)
│   │   ├── ecogrow_controller_4l.kicad_dru  # Luật DRC riêng theo năng lực JLCPCB
│   │   ├── fab/                        # Bộ file sản xuất: Gerber ZIP, BOM JLCPCB, CPL, STEP 3D, PDF, ảnh 3D
│   │   ├── docs/                       # Ảnh 4 lớp đồng 2D & cận cảnh kiểm tra đường mạch
│   │   └── README.md                   # Báo cáo chi tiết thiết kế phần cứng & kiểm tra ERC/DRC
│   └── enclosure/                      # Vỏ hộp kín treo tường ngoài trời kiểu IP65 (OpenSCAD + STL)
│       ├── ecogrow_outdoor_enclosure.scad  # File nguồn tham số hóa OpenSCAD
│       ├── stl/                        # 3 file STL in 3D (đáy, nắp kín 100%, gioăng TPU)
│       ├── docs/                       # Ảnh render 3D 5 góc kiểm tra lắp ghép
│       └── README.md                   # Thông số vỏ hộp, lỗ ốc PG & khuyến nghị in 3D ngoài trời
├── docs/                               # Tài liệu thiết kế, báo cáo sản phẩm & quy chuẩn kỹ thuật
│   ├── PRODUCT_REPORT.md
│   ├── WORKFLOW_GUIDE.md
│   ├── smart_irrigation_v2_spec.md
│   ├── architecture.md
│   └── development_workflow.md
├── netlify.toml                        # Cấu hình publish thư mục dashboard/ và bỏ qua build thừa
└── README.md
```

---

## 3. Tính năng nổi bật

### A. Web Dashboard PWA (`dashboard/`)
- **Đăng nhập EMQX trực tiếp & Bảo mật:**
  - Mặc định khởi động ở màn hình đăng nhập vào **Chế độ Thực tế** (kết nối ngầm tới EMQX Cloud WSS `8084`, không lưu sẵn mật khẩu trên giao diện hay GitHub), kèm tùy chọn **Dùng thử Chế độ Giả lập** khi chưa cần phần cứng thật.
  - Khi tắt Chế độ Giả lập, toàn bộ dữ liệu thử nghiệm và biểu đồ mẫu được xóa sạch để chỉ hiển thị dữ liệu thật từ ESP32.
- **Quản lý van linh hoạt (0–6 van) & Đồng bộ chân GPIO động:**
  - Thêm, đổi tên, sửa chân **Relay GPIO**, gắn/bỏ **cảm biến độ ẩm đất (ADC1)** hoặc xóa van ngay trên giao diện.
  - Van không gắn cảm biến tự động chuyển về chế độ chạy theo lịch cố định và khóa chế độ Tự động thông minh cho đến khi gắn thêm cảm biến.
  - Mọi thay đổi cài đặt quan trọng hoặc xóa van đều yêu cầu **Slide-to-Confirm** (trượt xác nhận) để tránh bấm nhầm trên màn hình cảm ứng.
- **Đồng bộ đa thiết bị & đồng bộ xuống mạch thật:**
  - Cấu hình van, giống cây, lịch tưới và quy tắc thời tiết đồng bộ tự động giữa nhiều trình duyệt/điện thoại qua MQTT Retained (`app/config`).
  - Bản đồ chân Relay và Cảm biến trên Web tự động đẩy xuống ESP32 qua `hardware/config` (`retain: true`).
- **Nhận diện giống cây 3 lớp:** Gồm **16 giống cây/cỏ phổ biến** (`5` nhóm), bộ quy tắc **18 nhóm (`206` từ khóa** Việt/Anh/Khoa học), suy luận tiền tố và tra cứu **Wikipedia Việt/Anh** (`srlimit=1`, timeout `2.5s`, `7` nhóm từ khóa sinh học quy về `5` hồ sơ ẩm mẫu) để tự đề xuất ngưỡng ẩm `minMoisture` – `maxMoisture` đồng bộ trực tiếp lên thanh trượt.
- **Đồng nhất ngưỡng ẩm `≥ 10%` & Hiệu chuẩn cảm biến 2 điểm:** Cả Web và ESP32 chặn cứng khoảng chênh `< 10%` giữa *Tự tưới / Tự ngắt* (kèm thông báo nhắc), đồng thời hỗ trợ hiệu chuẩn 2 điểm theo từng van (**Đo không khí `0%`** + **Đo cốc nước đến vạch trắng `100%`**, hoặc **Bỏ qua** dùng mặc định `3200 / 1200`).
- **Dừng khẩn cấp `15` phút (ưu tiên cao nhất):** Nút đỏ chữ trắng đếm ngược trên giao diện, yêu cầu **Slide-to-Confirm** khi bật và khi hủy sớm, khóa toàn bộ van (kể cả bật tay/cứu hạn `≤ 25%`), ESP32 tự đếm ngược offline và kiểm tra lại độ ẩm/mưa trước khi tiếp tục hàng đợi.
- **Tự chỉnh theo thời tiết thực (Open-Meteo API):**
  - Ngưỡng xác suất mưa mặc định **`70%`** (hoãn hoặc chuyển sang tưới mồi `1/3`), tăng `+25%` khi nắng nóng (`> 34°C`), giảm `-30%` khi trời mát ẩm, tránh tưới giữa trưa nắng gắt (`11h–14h > 33°C`).
- **Biểu đồ trung thực & Lịch sử 31 ngày trên EMQX (chọn lịch tối đa 7 ngày):**
  - Lấy mẫu độ ẩm **1 giờ/lần (`00h–23h`)**, lưu **31 slot Retained** (`history/d/01..31`) trên EMQX kết hợp bộ đệm **7 ngày trong NVS ESP32** (`ecogrow_hist`, `1.288 B`).
  - Trang chủ vẽ **24h trượt gần nhất**; trang *Biểu đồ & Nhật ký* cho phép **chọn lịch tối đa 7 ngày** (**ngày còn dữ liệu sáng rõ + chấm xanh**, **ngày mất dữ liệu mờ hơn**), tích lũy **giây mở van thực tế** (0% sai số làm tròn) và click cột ngày để xem chi tiết độ ẩm 24h.
  - **Hiệu ứng bầu trời thời tiết động (`dashboard/weather-sky/`):** Module độc lập chạy thuần **WebP + CSS + Canvas 2D** (không cần WebGL), hỗ trợ **48 cảnh (`8` nhóm mã WMO Open-Meteo × `6` khung giờ `Sáng · Trưa · Chiều · Chiều tà · Tối · Đêm muộn`)** tự động chia theo `sunrise`/`sunset` thực tế. Áp dụng đồng bộ cho cả banner **Trang chủ** (`#smartBanner`) và màn hình **Thời tiết** (`#weatherStage`), tự tạm dừng animation khi tab/view đang ẩn, ánh sáng chiều tà thực tế (chỉ có vầng vàng cam khi trời quang/ít mây; sấm sét rẽ nhánh chỉ khi mưa dông `95–99`), kèm trang test cục bộ `tools/weather-sky-demo.html` (không deploy).
  - Giao diện **Liquid Glass** giữ nguyên hiệu ứng và màu thương hiệu xanh EcoGrow trên nền tối giản **trắng tinh (`#ffffff`, Sáng) / đen tinh (`#000000`, Tối)**, thanh bên thu gọn/mở rộng và menu mobile căn giữa chính xác, **giao diện Thời tiết phong cách OPPO/ColorOS** (**34 tỉnh/thành A–Z**, tự cập nhật mỗi 15 phút, biểu đồ đường đôi 7 ngày, widget Trang chủ mở rộng trên màn hình lớn), **tối ưu responsive toàn diện 8 màn hình**, hộp thoại trượt *Xóa van* màu đỏ cảnh báo, song ngữ Việt–Anh, cài **PWA** (`ecogrow-v39`) lên màn hình chính.

### B. Firmware nhúng ESP32 (`firmware/`)
- **Lõi điều khiển thuần v2 chuẩn MISRA-C:2012 (`irrigation_ctrl.c`):**
  - Cấp phát tĩnh hoàn toàn (zero heap allocation), 1 điểm `return` duy nhất mỗi hàm, kiểm tra `NULL` & biên tham số chặt chẽ (`MIN_HYSTERESIS_GAP_PCT = 10U`, `SOIL_CAL_MIN_SPAN_RAW = 300U`), chống tràn bộ đếm `uint32_t millis()`.
  - **Dừng khẩn cấp `15p` offline + Hàng đợi tuần tự 1 van/lúc (`sequentialQueue`):** Khóa mức ưu tiên cao nhất, giữ nguyên lệnh đang tưới dở/hàng đợi và tự kiểm tra lại điều kiện khi chạy tiếp.
  - **Tưới mồi 1/3 & *Rain Headroom*:** Khi dự báo mưa cao nhưng đất đang khô, hệ thống chỉ tưới `1/3` thời lượng để giữ rễ không héo, chờ `12` phút ngấm rồi theo dõi mưa tối đa `60` phút để quyết định hủy `2/3` còn lại hay tưới bù.
  - **Giám sát lỗi 2 tầng (không cần cảm biến lưu lượng):** Phát hiện đứt/chập dây cảm biến ở hai biên ADC (`< 100` hoặc `> 4000`, báo `null` lên Web khi chưa cắm dây), và kiểm tra độ tăng ẩm $\Delta Moisture$ sau thời gian chờ ngấm (cảnh báo → tự thử lại sau `30` phút → khóa lỗi `FAULT_LOCKED` nếu lặp lại lần 2).
  - **Phát hiện mưa phần mềm & Cứu hạn khẩn cấp:** Tự nhận biết trời mưa khi độ ẩm tăng $\ge 4\%$ lúc van đang đóng; tự mở van ngắn cứu rễ nếu độ ẩm tụt sâu $\le 25\%$ (vượt khóa trưa nắng).
  - **Chế độ riêng từng van & Van không cảm biến:** Hỗ trợ `smartMode` / `Scheduled` và `hasSensor = false` (bỏ qua kiểm tra $\Delta Moisture$, không báo lỗi giả), kèm hiệu chuẩn 2 điểm lưu NVS (`zX_dry` / `zX_wet`).
  - **Lịch sử 7 ngày NVS & Tối ưu bộ nhớ ESP32:** Tích lũy giây tưới chính xác + TB độ ẩm mỗi giờ (`1.288 B` NVS, JSON worst-case `781 B`), dùng chung buffer TX/Portal (giảm ròng ~`1.9 KB` static RAM) và gom **`30 → 8` wildcard MQTT subscriptions** đạt trần EMQX Serverless.
- **Cấu hình Wi-Fi & MQTT một lần qua Captive Portal:**
  - Khi chưa có Wi-Fi hoặc khi người dùng **nhấn giữ nút `BOOT` (`GPIO 0`) 3 giây**, ESP32 mở điểm phát **`EcoGrow-Setup`** (`http://192.168.4.1`) cho phép chọn Wi-Fi `2.4GHz` và nhập thông tin EMQX Cloud một lần, lưu bền vững vào bộ nhớ **NVS (`Preferences`)** — không hardcode mật khẩu Wi-Fi/EMQX trong mã nguồn.
- **Vận hành bền bỉ (Offline-first):** Đồng bộ giờ **NTP**, tự lưu lịch tưới và ngưỡng từng vùng vào NVS, duy trì **Hardware Watchdog 8 giây** và hàng đợi cảnh báo ngoại tuyến khi mất kết nối tạm thời.

---

## 4. Linh kiện phần cứng & Sơ đồ chân GPIO

### Danh mục linh kiện phần cứng
- **Vi điều khiển trung tâm:** ESP32 DevKit V1 (`ESP32-D0WD-V3`, Wi-Fi 2.4GHz, Flash 4MB)
- **Mạch đóng ngắt công suất:** Module Relay 5V (Opto cách ly, kích mức thấp `Active-LOW`)
- **Cơ cấu chấp hành:** Van điện từ nước 12V DC thường đóng (NC)
- **Cảm biến:** Cảm biến độ ẩm đất điện dung (Analog, chống ăn mòn điện phân)
- **Nguồn & Bảo vệ mạch:** Adapter nguồn 12V DC, mạch hạ áp 12V → 5V (`LM2596`), Diode dập xung ngược (`1N4007`), điện trở hạn dòng tín hiệu ADC
- **Vỏ bảo vệ & Phụ kiện thi công:** Hộp nhựa chống nước IP65, ốc siết cáp (cable gland), dây tín hiệu bọc chống nhiễu / cáp mạng LAN, ống luồn bảo vệ & ống dẫn nước tưới

### Bảng phân bổ chân GPIO đồng bộ giữa Web & ESP32

Hệ thống hỗ trợ **tối đa 6 van độc lập** vì khi bật Wi-Fi trên ESP32, chỉ bộ **ADC1** hoạt động ổn định và có đúng **6 chân ADC1** khả dụng đưa ra ngoài bo mạch (`ADC2` bị dùng cho Wi-Fi).

| Nhóm chân | Danh sách chân hỗ trợ trên Web & Firmware | Mặc định Van 1 → Van 6 | Ghi chú kỹ thuật |
|---|---|---|---|
| **Relay điều khiển van** | `GPIO 26, 27, 14, 25, 13, 18, 19, 21, 22, 23` | `26, 27, 14, 25, 13, 18` *(DevKit)* · **`19`** *(chân 6 trên PCB 4L)* | Có thể đổi động trên Web; tránh `GPIO 12` (strapping pin) và không trùng ADC1. Trên PCB 4 lớp dùng `ESP32-PICO-V3`, `RELAY_CH6` gán cố định **`GPIO 19`** (do `GPIO 18` là Flash nội bộ) |
| **Cảm biến độ ẩm (ADC1)** | `GPIO 34, 35, 32, 33, 36, 39` | `34, 35, 32, 33, 36, 39` | Tương thích đồng thời với Wi-Fi 2.4GHz; bỏ chọn cảm biến trên Web nếu chỉ tưới theo lịch |
| **Nút Reset cấu hình mạng** | `GPIO 0` (`BOOT` tích hợp sẵn trên kit) | `GPIO 0` | Giữ `3` giây để xóa cấu hình Wi-Fi cũ và mở lại Captive Portal `EcoGrow-Setup` |

### Thiết kế mạch in PCB 4 lớp (`hardware/pcb_4layer/`)

Bo mạch điều khiển trung tâm tích hợp chip rời **`ESP32-PICO-V3` (QFN-48)**, nguồn vào jack DC tròn `2.1 mm` (`12V`), cổng nạp **`USB-C 16P` + `CH340C` + ESD (`USBLC6-2SC6`)**, hạ áp **`LM2596S-5.0` → `AMS1117-3.3`** (có diode OR nguồn `D4/D5`), **6 kênh Relay `SRD-05VDC-SL-C` cách ly quang `PC817`** cho van điện từ 12V và **6 ngõ vào cảm biến độ ẩm đất lọc RC** nối vào **ADC1**.

![Tổng quan 3D mạch PCB 4 lớp EcoGrow Smart Care](hardware/pcb_4layer/fab/render_3d_iso.png)

| Thông số | Giá trị |
|---|---|
| **Kích thước / Stackup** | `165 × 110 mm` · FR-4 4 lớp (`1.6 mm`, đồng `1 oz`) · 4 lỗ bắt vít `M3` · 3 fiducial |
| **Vai trò 4 lớp đồng** | `F.Cu` (tín hiệu, RF `50 Ω`, nguồn dòng cao) · `In1.Cu` (`GND` liền mạch) · `In2.Cu` (`+3V3` & `/+5V_BUCK`) · `B.Cu` (bus `ADC1` / `RELAY` song song) |
| **RF / Anten** | Mạng phối hợp Pi-match `50 Ω` (`0.35 mm`, 0 via) + anten PCB meander 2.4 GHz (khoét keepout xuyên 4 lớp) |
| **Thống kê & Kiểm tra** | `155` footprints · `53` mã BOM (`Qty = 143`) · `745` đoạn mạch · `226` vias · **ERC/DRC 0 lỗi · 0 chưa kết nối · 0 lỗi parity** |

| Mặt trên 3D (`Top View`) | Mặt dưới 3D (`Bottom View`) |
|---|---|
| ![Mặt trên 3D PCB 4 lớp](hardware/pcb_4layer/fab/render_top.png) | ![Mặt dưới 3D PCB 4 lớp](hardware/pcb_4layer/fab/render_bottom.png) |

#### Bố trí 4 lớp đồng 2D (`F.Cu`, `In1.Cu`, `In2.Cu`, `B.Cu`)

![Bố trí 4 lớp đồng 2D](hardware/pcb_4layer/docs/pcb_layers_2d.png)

#### Cận cảnh đường mạch khu vực USB-C / ESD / `CH340C`

| Cụm `J2` (USB-C) & `/VBUS_5V` / `A6–A7` / `CC1–CC2` | Cụm `U_ESD` ↔ `U3` (`CH340C`) |
|---|---|
| ![Cận cảnh đi dây tại cổng USB-C J2](hardware/pcb_4layer/docs/zoom_j2_vbus.png) | ![Cận cảnh đi dây giữa U_ESD và CH340C](hardware/pcb_4layer/docs/zoom_usb_u3.png) |

**Tài liệu & bộ tệp sản xuất:** [Báo cáo PCB chi tiết](hardware/pcb_4layer/README.md) · [Sơ đồ nguyên lý (PDF)](hardware/pcb_4layer/fab/ecogrow_controller_4l_schematic.pdf) · [Gerbers + Drill (ZIP)](hardware/pcb_4layer/fab/ecogrow_controller_4l_gerbers.zip) · [BOM JLCPCB (CSV)](hardware/pcb_4layer/fab/ecogrow_controller_4l_bom_jlcpcb.csv) · [CPL / Pick & Place (CSV)](hardware/pcb_4layer/fab/ecogrow_controller_4l_cpl.csv) · [Mô hình 3D (STEP)](hardware/pcb_4layer/fab/ecogrow_controller_4l_3d.step)

### Vỏ hộp kín treo tường ngoài trời (`hardware/enclosure/`)

Vỏ hộp tham số hóa bằng **OpenSCAD** thiết kế khớp theo bo PCB 4 lớp `165 × 110 mm`: **phủ bì `210.2 × 149.2 × 35.6 mm`**, vách dày `4.6 mm`, nắp đục kín 100%, rãnh gioăng TPU/silicone liên tục + gờ ép + vành chụp nước mưa 360°, 4 vít nắp `M4` nằm ngoài đường ron, chỉ mở **`4` lỗ ốc siết cáp ở cạnh đáy (`1× PG9` + `3× PG13.5`)**, tích hợp `4` cầu buộc dây rút + `5` nẹp U định hướng dây + `2` vách chia bó dây và `4` tai treo tường `M5` có đệm lưng `2 mm`.

| Tổng thể lắp ghép (nắp đục kín 100%) | Tách lớp (đáy + PCB + gioăng đỏ + nắp) |
|---|---|
| ![Tổng thể vỏ hộp kín ngoài trời EcoGrow](hardware/enclosure/docs/outdoor_assembled.png) | ![Tách lớp vỏ hộp ngoài trời EcoGrow](hardware/enclosure/docs/outdoor_exploded.png) |

**Tài liệu & bộ tệp in 3D:** [Thông số vỏ hộp chi tiết](hardware/enclosure/README.md) · [Nguồn OpenSCAD](hardware/enclosure/ecogrow_outdoor_enclosure.scad) · [Đáy STL](hardware/enclosure/stl/ecogrow_outdoor_base.stl) · [Nắp STL](hardware/enclosure/stl/ecogrow_outdoor_lid.stl) · [Gioăng TPU STL](hardware/enclosure/stl/ecogrow_outdoor_gasket_tpu.stl)

---

## 5. Bản đồ MQTT Topic (`TOPIC_PREFIX = ecogrow/esp32`, 15 kênh đồng bộ)

| Topic | Chiều truyền | Nội dung / Chức năng |
|---|---|---|
| `ecogrow/esp32/sensors` | ESP32 → Web | Mảng độ ẩm `soil` (%) và giá trị ADC thô `soilRaw` (`null` nếu chưa gắn cảm biến) |
| `ecogrow/esp32/history/d/{01..31}` | ESP32 → Web | *(Retained)* Lịch sử xoay vòng 31 ngày (`d`, `w` giây tưới, `wz[6]`, `m[6][24]` TB giờ `00h..23h`, `≤ 781 B`) |
| `ecogrow/esp32/state` | ESP32 → Web | Trạng thái van, pha v2, lỗi, `rainProb`, `activeQueueZone`, `emergencyStop`, `emergencyRemainingSec`, `smart`, `dryRaw`, `wetRaw` |
| `ecogrow/esp32/status` | ESP32 → Web | Tín hiệu trực tuyến `online`, cường độ Wi-Fi `rssi`, thời gian chạy `uptime` |
| `ecogrow/esp32/alert` | ESP32 → Web | Cảnh báo lỗi/hiệu chuẩn/biên (`WARN`, `LOCKED`, `INFO`) kèm hàng đợi lưu bù khi rớt mạng |
| `ecogrow/esp32/valve/{1..6}/set` | Web → ESP32 | Lệnh bật/tắt van thủ công `{"state":"ON"\|"OFF","durationMin":10}` |
| `ecogrow/esp32/zone/{1..6}/config` | Web → ESP32 | Ngưỡng ẩm `minMoisture`/`maxMoisture` (bắt buộc chênh `≥ 10%`), thời lượng, `hasSensor`, `smartMode` |
| `ecogrow/esp32/zone/{1..6}/mode` | Web → ESP32 | Chuyển chế độ từng van `{"smartMode":true\|false}`, lưu NVS (`zX_smt`) |
| `ecogrow/esp32/zone/{1..6}/calibrate` | Web → ESP32 | Hiệu chuẩn 2 điểm `{"action":"capture_dry"\|"capture_wet"\|"reset"\|"set","dryRaw":3200,"wetRaw":1200}` |
| `ecogrow/esp32/hardware/config` | Web → ESP32 | *(Retained)* Đồng bộ chân Relay (`r`) và Cảm biến (`s`) của từng van về NVS trên ESP32 |
| `ecogrow/esp32/app/config` | Web ↔ Web | *(Retained)* Đồng bộ tên van, giống cây, hiệu chuẩn, lịch tưới và cài đặt giữa nhiều trình duyệt |
| `ecogrow/esp32/system/config` | Web → ESP32 | Tham số an toàn v2 (chờ ngấm, Δ độ ẩm, chờ mưa, thử lại lỗi, giới hạn cứng, `middayGuard`, tọa độ) |
| `ecogrow/esp32/schedule/set` | Web → ESP32 | Danh sách tối đa `12` lịch chuẩn hóa `{zone, hour, minute, daysMask, durationMin, enabled}` (tương thích ngược định dạng cũ) |
| `ecogrow/esp32/emergency/stop` | Web → ESP32 | Dừng khẩn cấp `15p` ưu tiên cao nhất `{"active":true\|false,"durationSec":900}` |
| `ecogrow/esp32/mode/set` & `fault/reset` | Web → ESP32 | Chuyển chế độ hệ thống Auto/Schedule và xóa khóa lỗi từ xa |

---

## 6. Hướng dẫn Kiểm thử, Nạp Firmware & Chạy thử Web

### 1. Chạy Unit Test lõi MISRA-C trên máy tính (GCC C99 nghiêm ngặt)
```powershell
gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes `
  -I firmware/include firmware/src/irrigation_ctrl.c firmware/test/test_irrigation_ctrl.c -o firmware/test/test_irrigation_ctrl.exe
.\firmware\test\test_irrigation_ctrl.exe
```

### 2. Đồng bộ thư mục build, biên dịch & nạp lên ESP32 (`Arduino CLI`)
*(Thay `COM3` bằng cổng COM thực tế của mạch ESP32 trên máy bạn; hạ `UploadSpeed=115200` giúp nạp ổn định trên các cáp CP210x nhạy nhiễu; `PartitionScheme=min_spiffs` mở rộng vùng APP lên `1.9MB` trên Flash `4MB`).*

```powershell
Copy-Item firmware/esp32_firmware_sample.ino firmware/build/esp32_firmware_sample/esp32_firmware_sample.ino -Force
Copy-Item firmware/include/irrigation_config.h firmware/build/esp32_firmware_sample/irrigation_config.h -Force
Copy-Item firmware/include/irrigation_config.h firmware/build/esp32_firmware_sample/include/irrigation_config.h -Force
Copy-Item firmware/include/irrigation_ctrl.h firmware/build/esp32_firmware_sample/irrigation_ctrl.h -Force
Copy-Item firmware/include/irrigation_ctrl.h firmware/build/esp32_firmware_sample/include/irrigation_ctrl.h -Force
Copy-Item firmware/src/irrigation_ctrl.c firmware/build/esp32_firmware_sample/irrigation_ctrl.c -Force

arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs firmware/build/esp32_firmware_sample
arduino-cli upload -p COM3 --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs,UploadSpeed=115200 firmware/build/esp32_firmware_sample
```

### 3. Cấu hình Wi-Fi & EMQX lần đầu trên ESP32
1. Khi ESP32 mới nạp chưa có Wi-Fi (hoặc giữ nút **`BOOT`** trên mạch `3` giây), mạch sẽ phát Wi-Fi **`EcoGrow-Setup`**.
2. Kết nối điện thoại vào `EcoGrow-Setup` → trình duyệt tự mở **`http://192.168.4.1`** → chọn mạng Wi-Fi `2.4GHz`, nhập thông tin EMQX Cloud (`Host`, `Port 8883`, `Username`, `Password`) và bấm **Lưu**.
3. Mạch tự khởi động lại, kết nối EMQX TLS và sẵn sàng nhận lệnh từ Web Dashboard.

### 4. Chạy thử Web Dashboard trên mạng LAN nội bộ
```powershell
python -m http.server 8765 --bind 0.0.0.0 --directory dashboard
```
Mở `http://localhost:8765` trên máy tính hoặc `http://<IP-máy-tính>:8765` trên điện thoại/tablet cùng mạng Wi-Fi. *(Lưu ý: tính năng cài đặt PWA lên màn hình chính yêu cầu chạy qua `HTTPS` trên Cloudflare Pages / Netlify hoặc `localhost`.)*

---

## 7. Triển khai lên Cloudflare Pages & Netlify

- **Cloudflare Pages (`https://egrow32.pages.dev`):** Kết nối trực tiếp nhánh `main` GitHub, publish thư mục `dashboard/` (không cần build command).
- **Netlify (`https://egrow32.netlify.app`):** File [netlify.toml](netlify.toml) đã cấu hình `publish = "dashboard"` và điều kiện `ignore = "git diff --quiet $CACHED_COMMIT_REF $COMMIT_REF -- dashboard/"` để chỉ build lại trang web khi thư mục `dashboard/` thay đổi.
- Khi chỉ cập nhật firmware hoặc tài liệu (`firmware/`, `docs/`, `README.md`), thêm `[skip ci]` vào cuối commit message để tránh kích hoạt deploy không cần thiết.
