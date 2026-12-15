# Báo Cáo Tổng Quan Sản Phẩm — EcoGrow Smart Care

> **Mục đích tài liệu:** Trình bày toàn diện về bối cảnh, khảo sát thị trường, kiến trúc phần cứng – phần mềm, những điểm đặc biệt và lộ trình phát triển của dự án **EcoGrow Smart Care**. Tài liệu được biên soạn dựa trên khảo sát sản phẩm thực tế (`Phương án.docx`), mã nguồn hiện có (`firmware/`, `dashboard/`) và đặc tả thiết kế v2 (`docs/smart_irrigation_v2_spec.md`), làm tư liệu gốc để xây dựng slide thuyết trình sản phẩm.

---

## 1. Tổng quan sản phẩm (Executive Summary)

- **Tên sản phẩm:** **EcoGrow Smart Care** — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (`ESP32` + `Web Dashboard PWA`).
- **Địa chỉ Web trực tuyến:** https://ecogrow-smart-care.netlify.app
- **Phạm vi ứng dụng:** Khu vực bồn hoa, vườn rau gia đình và thảm cỏ sân vườn cố định gần nhà.

### Bài toán thực tế giải quyết
Người trồng cây sân vườn và bồn hoa gia đình thường gặp 3 vấn đề lớn:
1. **Tưới lãng phí & úng rễ:** Hẹn giờ cố định vẫn tưới khi trời sắp mưa hoặc đất còn ẩm; khi mưa đến ngay sau khi tưới dễ gây thối rễ.
2. **Chăm sai nhu cầu từng loại cây:** Cỏ nhung Nhật, hoa hồng, hoa giấy hay sen đá có ngưỡng ẩm hoàn toàn khác nhau, người dùng khó tự thiết lập đúng thông số.
3. **Chi phí hệ thống thương mại quá cao:** Các bộ tưới thông minh có đủ cảm biến ẩm đất + dự báo thời tiết + điều khiển từ xa trên thị trường thường có giá vài triệu đến hơn chục triệu đồng và phụ thuộc vào cảm biến không dây dùng pin.

### Giá trị cốt lõi
**EcoGrow Smart Care** kết hợp **đo độ ẩm đất trực tiếp tại gốc (có dây)** với **dự báo thời tiết trực tuyến (Open-Meteo API)**, **nhận diện giống cây 3 lớp trên Web PWA** và **kiến trúc điều khiển Offline-first chuẩn công nghiệp (MISRA-C:2012)** — mang lại hiệu quả tương đương các hệ sinh thái đắt tiền nhưng chi phí tối ưu chỉ bằng **1/5 đến 1/10**, hoạt động ổn định cả khi mất mạng Internet.

---

## 2. Khảo sát thị trường & So sánh cạnh tranh

Từ khảo sát các dòng sản phẩm tưới tự động thực tế trên thị trường (tổng hợp trong tài liệu khảo sát `Phương án.docx`), có thể chia làm 3 nhóm chính:

1. **Nhóm van gắn đầu vòi dùng pin (cho bồn hoa, ban công):**
   - Ví dụ: *Van Tuya Moes Zigbee/Wi-Fi* (~895.000đ – 953.000đ), *Van 2 cổng Wi-Fi kèm hub* (~2.908.000đ).
   - *Nhược điểm:* Dùng pin (phải thay định kỳ), van đơn lẻ hoặc chưa có cảm biến đất đi kèm, phụ thuộc hub/app hãng.
2. **Nhóm van tích hợp đo lưu lượng & dữ liệu thời tiết (tối ưu cho bãi cỏ):**
   - Ví dụ: *SONOFF Hydro ONE SWV-ZFE* (~1.078.000đ), *LinkTap G1S / G2S / T1* (~2.737.000đ – 7.481.000đ).
   - *Ưu điểm:* Có đo lưu lượng, báo rò rỉ/tắc ống (LinkTap G2S/T1), chỉnh lịch theo thời tiết.
   - *Nhược điểm:* Giá cao; riêng LinkTap mạnh về thời tiết nhưng chưa có cảm biến độ ẩm đất đi kèm.
3. **Nhóm hệ sinh thái đầy đủ (Cảm biến đất + Thời tiết + App):**
   - Ví dụ: *RainPoint Wi-Fi Hose Timer + Gateway* (~2.370.000đ) + *RainPoint Soil Meter* (~1.094.000đ); *Tuya Soil Detector QT-07S* (~886.000đ – 1.676.000đ/cảm biến); *Gardena smart Sensor / Soil Moisture Sensor* (~2.004.000đ – 8.282.000đ).
   - *Nhược điểm:* Để phủ 3 vùng tưới với 3 cảm biến không dây rời (mỗi cảm biến 880k–1.67M+) cùng hub/van thương mại, tổng chi phí lên tới **5 – 15 triệu đồng**, đồng thời phải bảo trì pin cho từng cảm biến ngoài trời.

### Bảng so sánh: Giải pháp thương mại vs EcoGrow Smart Care

| Tiêu chí | Hệ sinh thái thương mại (Tuya / RainPoint / LinkTap / Gardena) | EcoGrow Smart Care (Phương án của nhóm) |
|---|---|---|
| **Chi phí trọn bộ 3 vùng** | Rất cao (mỗi cảm biến không dây ~800k – 1.67M+, chưa kể hub & van) | **Siêu tiết kiệm:** Cảm biến điện dung có dây ~25k–50k/cái (hoặc loại đúc chống nước ~150k–250k/cái) |
| **Nguồn điện & Sóng** | Van/cảm biến rời hay dùng pin, dễ tụt sóng hoặc trễ đánh thức | **1 trung tâm ESP32 cắm điện gần nhà**, Wi-Fi ổn định 24/24, đóng/mở van 12V dứt khoát |
| **Đo ẩm đất từng vùng** | Phải mua thêm node rời cho từng vùng | **3 cảm biến nối dây trực tiếp** về 3 kênh ADC1 của ESP32 |
| **Tự chỉnh theo thời tiết** | Có ở phân khúc cao (LinkTap, RainPoint, Gardena) | **Tích hợp miễn phí Open-Meteo API** (nhiệt độ, độ ẩm KK, xác suất mưa, ET0) |
| **Chống úng khi dự báo mưa** | Thường chỉ hoãn cứng 1–7 ngày hoặc bỏ qua hẳn lịch | **Tưới mồi 1/3 + Rain Headroom (v2):** giữ cây không héo mà vẫn chừa đất đón mưa |
| **Phát hiện lỗi nước/van** | Cần cảm biến lưu lượng vật lý (chỉ có ở dòng đắt tiền như LinkTap G2S/T1) | **"Cảm biến lưu lượng ảo" (v2):** dùng ADC biên + $\Delta Moisture$ sau tưới (không tốn thêm phần cứng) |
| **Hoạt động khi mất Internet** | Nhiều hệ thống phụ thuộc cloud/app kịch bản | **Offline-first triệt để:** toàn bộ lịch, đọc ẩm, failsafe chạy độc lập tại ESP32 |
| **Tùy biến theo giống cây** | Người dùng tự mò ngưỡng % độ ẩm phù hợp | **Nhận diện giống cây 3 lớp** (16 preset + CSDL >160 từ khóa + Wikipedia) tự đề xuất ngưỡng |

### Tại sao chọn kiến trúc "1 trung tâm cắm điện gần nhà + cảm biến có dây"?
Với phạm vi **bồn hoa và sân cỏ gần nhà**, việc đặt hộp trung tâm có nguồn điện cố định giải quyết triệt để hai điểm yếu lớn nhất của IoT ngoài trời là **hao pin** và **sóng yếu**:
- Cắt giảm chi phí cảm biến từ **>800.000đ/node không dây** xuống **vài chục nghìn đồng/cảm biến có dây** (có thể mở rộng nhiều vùng mà chi phí gần như không đổi).
- Nguồn Adapter 12V + mạch hạ áp cấp dòng khỏe để đóng/mở cuộn van điện từ dứt khoát, giữ kết nối Wi-Fi liên tục 24/24 không có độ trễ đánh thức.
- Tự động hóa độc lập tại chỗ (Offline-first) ngay cả khi rớt mạng Internet.

---

## 3. Kiến trúc hệ thống, Phần cứng (BOM) & Kỹ thuật thi công ngoài trời

### 3.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart LR
    S["Cảm biến độ ẩm đất điện dung<br/>(ADC1: GPIO 34, 35, 32, 33, 36, 39)"] -->|Tín hiệu Analog có dây| ESP["ESP32 DevKit V1<br/>(Trung tâm Offline-first<br/>MISRA-C:2012 + Watchdog)"]
    ESP -->|Điều khiển Active-LOW<br/>Relay GPIO động (tối đa 6 van)| RELAY["Module Relay 5V (Opto cách ly)<br/>+ Diode 1N4007"]
    RELAY -->|Nguồn 12V DC| VALVES["Van điện từ 12V NC<br/>(Tùy biến 0–6 khu vực)"]

    ESP <-->|"MQTT TLS (8883)"| BROKER["MQTT Broker<br/>(EMQX Cloud Serverless)"]
    BROKER <-->|"MQTT over WSS (8084)"| WEB["Web Dashboard PWA<br/>(Netlify HTTPS)"]

    METEO["Open-Meteo Weather API<br/>(Nhiệt độ, Ẩm KK, Xác suất mưa, ET0)"] -->|HTTPS JSON| WEB
    METEO -.->|"Kế hoạch v2: ESP32 tự gọi + Cache"| ESP
```

### 3.2. Danh mục linh kiện phần cứng cốt lõi (BOM)

Khớp 100% với cấu hình chân GPIO trong `firmware/include/irrigation_config.h`:

| STT | Linh kiện | Chân ESP32 / Thông số | Vai trò |
|---|---|---|---|
| 1 | **ESP32 DevKit V1** | Chip `ESP32-D0WD-V3` (Dual Core 240MHz, 4MB Flash) | Bộ điều khiển trung tâm, đọc ADC, Wi-Fi/MQTT |
| 2 | **Module Relay 5V (Opto cách ly)** | Relay GPIO động (mặc định `26, 27, 14, 25, 13, 18`; `RELAY_ACTIVE_LEVEL = 0U`) | Đóng/cắt tải 12V cho van điện từ |
| 3 | **Van điện từ nước 12V DC (Thường đóng - NC)** | Ren phi 21 (1/2 inch) | Tự động đóng an toàn khi mất điện |
| 4 | **Cảm biến độ ẩm đất điện dung** | Kênh **ADC1**: `GPIO 34, 35, 32, 33, 36, 39` (an toàn khi bật Wi-Fi) | Đo ẩm đất từng khu vực, không bị điện phân ăn mòn đầu dò |
| 5 | **Nguồn & Bảo vệ mạch** | Adapter 12V, mạch hạ áp LM2596 (12V→5V), Diode 1N4007 | Cấp nguồn van + ESP32; Diode dập xung ngược cuộn dây |
| 6 | **Vỏ bảo vệ & Phụ kiện** | Hộp nhựa chống nước IP65, dây tín hiệu, ống tưới & béc | Bảo vệ mạch trung tâm ngoài hiên/gần nhà |

### 3.3. Bốn giải pháp kỹ thuật thi công dây cảm biến ngoài trời (Lọc từ `Phương án.docx`)

Khi kéo dây cảm biến Analog từ hộp trung tâm ra bồn hoa/bãi cỏ, hệ thống giải quyết 4 vấn đề thực địa sau:
1. **Chống suy hao & nhiễu EMI trên dây dài (> 2–3m):**
   - Dùng dây tín hiệu bọc chống nhiễu hoặc tận dụng **dây mạng LAN (Cat5e/Cat6)** xoắn đôi, kết hợp **tụ lọc (mạch lọc thông thấp RC)** ở chân ADC (và lấy trung bình nhiều mẫu `SOIL_SAMPLE_COUNT = 5U` trong code). Nếu kéo rất xa (> 5–10m) có thể nâng cấp lên cảm biến chuẩn **RS485 (Modbus)**.
2. **Chống nước & oxi hóa đầu mạch cảm biến:**
   - Đổ **keo epoxy** hoặc bọc **ống co nhiệt có keo** kín phần linh kiện điện tử và mối hàn trên đầu cảm biến; khuyến nghị cấp nguồn cảm biến qua chân điều khiển (GPIO/MOSFET) chỉ bật 1–2 giây lúc đo rồi ngắt.
3. **Bảo vệ chân vi điều khiển & chống nước chảy ngược:**
   - Mắc nối tiếp điện trở hạn dòng **1kΩ – 4.7kΩ** trên đường tín hiệu về chân ADC phòng xung tĩnh điện/chập mạch.
   - Hộp IP65 lắp **ốc siết cáp (cable gland) ở đáy hộp** và uốn dây cáp võng hình chữ U (**drip loop**) để nước mưa nhỏ giọt xuống đất, không chảy men theo dây vào mạch.
4. **An toàn cơ học ngoài bãi cỏ:**
   - Đi dây sát chân tường, dưới mép gạch bồn hoa hoặc luồn trong **ống nhựa HDPE / ống ruột gà nhỏ** để tránh máy cắt cỏ hay vật nuôi làm đứt dây.

---

## 4. Sản phẩm hiện có gì? (Hiện trạng đã triển khai v1 + v2)

Toàn bộ các tính năng cốt lõi v1 và hệ thống thuật toán an toàn – tự động thông minh **v2** đã được hiện thực đầy đủ trên cả **Web Dashboard PWA** và **Firmware ESP32** (chi tiết luồng vận hành xem thêm tại `docs/WORKFLOW_GUIDE.md`):

### 4.1. Web Dashboard (PWA — `dashboard/`, Live trên Netlify)
- **Màn hình Đăng nhập EMQX đầu tiên & Vận hành thực tế mặc định:**
  - Mở Web mặc định vào thẳng **Chế độ Thực tế** (yêu cầu đăng nhập bằng tài khoản EMQX MQTT, ẩn sẵn cài đặt Broker URL/Topic Prefix trong mục nâng cao), hoặc chọn **Dùng thử Chế độ Giả lập** nếu muốn xem demo nhanh.
  - Khi tắt Giả lập, toàn bộ dữ liệu mẫu (van mẫu, lịch mẫu, biểu đồ 24h, biểu đồ lượng nước) được xóa sạch để chỉ hiển thị dữ liệu thật từ ESP32 (cảm biến chưa cắm gửi `null` → hiển thị `--` / *Chưa cắm cảm biến*).
- **Đồng bộ đa thiết bị qua MQTT Retained (`app/config`):**
  - Mọi cấu hình van, tên, chân GPIO, lịch tưới và tham số an toàn được lưu giữ trên EMQX (`retain: true`). Khi đăng nhập cùng tài khoản ở tablet/điện thoại/máy tính khác, Web tự động đồng bộ y hệt và tự kết nối lại khi tải lại trang.
- **Ứng dụng điện thoại (PWA) thay thế `.apk` / Google Play:**
  - Chọn chuẩn **Progressive Web App (PWA)** (`manifest.json` + `sw.js` Service Worker) để cài trực tiếp từ Chrome/Safari lên màn hình chính (dùng được cho cả **Android, iOS/iPadOS và Windows** chỉ với 1 bộ mã nguồn, cập nhật tức thì qua Netlify mà không tốn phí đăng ký Google Play/App Store hay cài file `.apk` thủ công).
  - Giao diện tự động phát hiện chế độ chạy độc lập (`standalone`) để **ẩn nút/thẻ "Cài App điện thoại"** khi người dùng đã mở từ App đã cài.
- **Giao diện hiện đại Liquid Glass (iPhone) + Liquid Acrylic (ColorOS 17):**
  - Hiệu ứng kính mờ bán trong suốt trên nền ambient mesh ở cả Light Mode & Dark Mode, bo góc lớn, viền sáng specular và dải ánh màu mảnh mềm chạy dọc mép đáy khung kính — tự đổi sắc độ theo trạng thái (*bình thường*, *đang tưới*, *chờ ngấm/cảnh báo*, *khóa lỗi*).
- **8 màn hình chức năng đầy đủ** (`dashboard/index.html`):
  1. **Trang chủ:** Global Fault Banner (chỉ hiện khi có cảnh báo/lỗi + nút Reset lỗi 1 chạm), thời tiết thật (nhiệt độ, xác suất mưa, độ ẩm không khí — đã loại bỏ số `lux` ảo), thẻ độ ẩm từng vùng kèm pha State Machine, điều khiển nhanh, biểu đồ 24h trực tiếp, Trung tâm Cảnh báo & Lỗi thiết bị.
  2. **Điều khiển van:** Hỗ trợ **thêm/sửa/xóa van linh hoạt (0–6 van)**, đặt tên khu vực, chọn chân **Relay GPIO** và tùy chọn gắn/tháo **cảm biến ẩm ADC1 GPIO**; van không cảm biến tự động chạy theo lịch mặc định và khóa không cho bật Chế độ Thông minh. Cửa sổ Cài đặt Van giữ nháp tạm và yêu cầu **kéo trượt để xác nhận (Slide-to-Confirm)** khi Áp dụng hoặc Xóa van.
  3. **Lịch tưới:** Tạo lịch lặp theo thứ (`T2–CN`), đồng bộ qua MQTT.
  4. **Thời tiết:** Tích hợp **Open-Meteo API** (nhiệt độ, độ ẩm KK, gió, xác suất mưa 5 ngày, fallback offline); ngưỡng hoãn/tưới mồi theo xác suất mưa mặc định **`70%`**.
  5. **Biểu đồ & Nhật ký:** Đồ thị độ ẩm 24h & lượng nước đã tưới 7 ngày (đã loại bỏ cột ước tính tiết kiệm mưa) + nhật ký hệ thống.
  6. **Chế độ Giả lập & Kết nối ESP32:** Công tắc Bật/Tắt Giả lập; khi BẬT cung cấp 8 nút kịch bản test nhanh (*Đất khô 22%*, *Mưa 80% + Khô Mồi 1/3*, *% Mưa tụt 20% Xả 2/3*, *Mưa thật*, *Lỗi tắc van*, *Lỗi đứt dây ADC = 0*, *Tua nhanh +15 phút*, *Reset lỗi*); khi TẮT kết nối ESP32 thật qua EMQX TLS (`wss://`).
  7. **Cài đặt & 8. Cẩm nang chăm sóc:** Chỉnh tham số an toàn (`INFILTRATION_DELAY`, `MIN_MOISTURE_DELTA`, `WAIT_RAIN_TIME`, `FAULT_RETRY_DELAY`, `MAX_VALVE_ON_TIME`, `EMERGENCY_DRY_PCT`, `SEQUENTIAL_QUEUE`) và đồng bộ xuống ESP32 (`system/config`, lưu NVS); Light/Dark Mode, song ngữ Việt–Anh.
- **Nhận diện giống cây & Tự cấu hình tưới 3 lớp (`dashboard/app.js`):** 16 giống cây/cỏ phổ biến + tự nhập tên cây bất kỳ qua CSDL >160 từ khóa, suy luận tiền tố và Wikipedia `vi`/`en` để tự đề xuất `minMoisture` – `maxMoisture` và đồng bộ xuống ESP32.

### 4.2. Firmware nhúng chuẩn công nghiệp (`firmware/`)
- **Lõi điều khiển C99 tách biệt phần cứng (`irrigation_ctrl.h` / `irrigation_ctrl.c`):**
  - Tuân thủ **MISRA-C:2012 & Ganssle Standard**: kiểu kích thước cố định, không cấp phát động, kiểm tra `NULL`/biên, 1 điểm `return`, chống tràn `uint32_t millis()`, bộ đếm chi tiết theo giây.
  - **Đã triển khai đầy đủ State Machine v2:** hàng đợi tuần tự 1 van/lúc, tưới mồi `1/3` + *Rain Headroom*, phát hiện mưa phần mềm khi van đóng, giám sát lỗi 2 tầng (ADC biên + $\Delta Moisture$) & khóa 2 nấc (`FAULT_LOCKED`), khóa trưa nắng gắt (`11h–14h > 33°C`) cho lịch thường nhưng cho phép tưới khẩn cấp (`<= 25%`) vượt khóa để cứu rễ kịp thời.
- **Adapter ESP32 (`firmware/esp32_firmware_sample.ino`):** Wi-Fi/MQTT **non-blocking**, **Captive Portal cấu hình 1 lần (`EcoGrow-Setup`, `192.168.4.1`)** gộp cả Wi-Fi + **EMQX Cloud Serverless (TLS port `8883` + Username/Password)** lưu vào NVS (không lộ mật khẩu trên GitHub, giao diện HTML/CSS/SVG nội bộ siêu nhẹ ~4 KB, hỗ trợ giữ nút **`BOOT` (`GPIO 0`) 3 giây** để đổi Wi-Fi/MQTT), **Hardware Watchdog 8s** (tương thích ESP-IDF v4/v5), đồng bộ giờ **NTP**, lưu cấu hình/lịch vào **NVS (`Preferences`)**, tự gọi **Open-Meteo** mỗi 30 phút (có cache), hàng đợi log cảnh báo offline, hỗ trợ đầy đủ MQTT topics v2 (`system/config`, `schedule/set`, `fault/reset`, `state`, `alert`).
- **Tối ưu triển khai Netlify (`netlify.toml`):** Cấu hình `ignore` theo thư mục `dashboard/` và quy ước `[skip ci]` khi chỉ sửa `firmware/`/`docs/` để tiết kiệm hạn mức build của Netlify.
- **Kiểm thử 2 lớp nghiêm ngặt:** Host Testing (`firmware/test/test_irrigation_ctrl.c`) pass GCC `-std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow` với **0 warnings** (`ALL MISRA-C v2 IRRIGATION TESTS PASSED`); Target Hardware Test đã xác thực trên mạch ESP32 thật (`COM3`, `ESP32-D0WD-V3`).

### 4.3. Tổng hợp 3 chế độ vận hành đã chuẩn hóa (`docs/WORKFLOW_GUIDE.md`)
- **Tự động thông minh:** Chạy theo Lịch hẹn làm khung chính, kết hợp độ ẩm đất & dự báo thời tiết (tăng `+25%` khi nóng `>34°C`, tưới mồi `1/3` nếu mưa cao + đất khô, bỏ qua nếu đủ ẩm/đang mưa, khóa lịch thường giữa trưa nắng `11h–14h >33°C`, không tưới đêm lắt nhắt). Ngoài lịch chỉ tự cứu khẩn cấp khi đất tụt sâu `<= 25%` (vượt khóa trưa để cứu rễ).
- **Theo lịch cố định:** Chạy đúng giờ & thời lượng cài sẵn (không nhân hệ số thời tiết/mồi 1/3), vẫn giữ hàng đợi 1 van/lúc, trần cứng `30p`, bắt lỗi $\Delta Moisture$ và cứu khẩn cấp `<= 25%`.
- **Thủ công:** Chỉ bật/tắt bằng tay qua Web (vẫn bảo vệ bởi Watchdog 8s & trần cứng `30p`).

---

## 5. Sáu điểm đặc biệt tạo sự khác biệt của sản phẩm (USP)

1. **Tối ưu chi phí gấp 5–10 lần hàng thương mại:** Tận dụng vị trí bồn hoa/sân cỏ gần nhà với 1 trung tâm ESP32 cắm điện + cảm biến điện dung có dây + van 12V, loại bỏ chi phí pin và các module cảm biến không dây ~800k–1.6M/chiếc.
2. **Offline-first thực thụ & An toàn cứng đa lớp:** Mất Wi-Fi không gián đoạn tưới; kết hợp Hysteresis chống bật/tắt lắt nhắt, giới hạn cứng `MAX_VALVE_ON_TIME`, van thường đóng (NC) tự ngắt khi mất điện và Hardware Watchdog 8s.
3. **Thuật toán tưới mồi 1/3 & *Rain Headroom*:** Giải quyết bài toán tiến thoái lưỡng nan khi dự báo có mưa nhưng đất đang khô — cứu cây không bị héo nếu dự báo sai, nhưng vẫn chừa khoảng trống đất chống úng rễ nếu mưa đến muộn.
4. **Thay thế cảm biến lưu lượng & cảm biến mưa bằng thuật toán $\Delta Moisture$:** Tự phát hiện vỡ ống/tắc van/hết nước/tuột cảm biến qua phản hồi độ ẩm đất sau 12 phút ngấm, và tự phát hiện trời mưa khi độ ẩm tăng trong lúc van đóng — giảm tối đa linh kiện phải lắp đặt ngoài trời.
5. **Nhận diện giống cây thông minh trên Web PWA:** Hỗ trợ người không chuyên chỉ cần chọn hoặc gõ tên cây bất kỳ, hệ thống tự tra cứu và cấu hình ngưỡng ẩm + lịch tưới tối ưu xuống phần cứng.
6. **Quy trình kỹ thuật nhúng bài bản:** Lõi điều khiển viết bằng C99 theo chuẩn **MISRA-C:2012**, tách biệt khỏi lớp Arduino, được kiểm thử tự động trên GCC (`0` warnings) trước khi nạp lên mạch thật.

---

## 6. Trạng thái hiện tại & Lộ trình tiếp theo

| Giai đoạn | Hạng mục | Trạng thái |
|---|---|---|
| **Giai đoạn 1 (Đã xong)** | Khảo sát thị trường, chốt kiến trúc phần cứng & 4 giải pháp thi công dây ngoài trời | Hoàn thành (`Phương án.docx`) |
| **Giai đoạn 2 (Đã xong)** | Web Dashboard PWA (8 màn hình, Open-Meteo, MQTT `wss://`, nhận diện giống cây 3 lớp, deploy Netlify) | Hoàn thành (`dashboard/`) |
| **Giai đoạn 3 (Đã xong)** | Firmware lõi v1 chuẩn MISRA-C:2012, pass unit test GCC `0` warnings & nạp test mạch ESP32 thật trên `COM3` | Hoàn thành (`firmware/`) |
| **Giai đoạn 4 (Đã xong)** | Thiết kế đặc tả v2 (`docs/smart_irrigation_v2_spec.md`) & Tài liệu quy trình chuẩn (`docs/WORKFLOW_GUIDE.md`) | Hoàn thành |
| **Giai đoạn 5 (Đã xong)** | Hiện thực State Machine v2 vào `irrigation_ctrl.c`, `esp32_firmware_sample.ino`, pass GCC `0` warnings; nâng cấp Web PWA (Liquid Glass, Chế độ Giả lập v2, Báo lỗi & Reset lỗi, Tham số an toàn v2) và deploy Netlify | Hoàn thành (`firmware/`, `dashboard/`) |
| **Giai đoạn 6 (Đã xong)** | Tích hợp Wi-Fi Captive Portal (`EcoGrow-Setup`) + EMQX Cloud Serverless TLS (`8883`) cấu hình 1 lần lưu NVS, nút `BOOT` reset Wi-Fi/MQTT, phát hiện cảm biến chưa cắm (`null`), tối ưu Netlify `ignore` (`dashboard/`), nạp kiểm thử thực tế trên ESP32 `COM3` | Hoàn thành (`firmware/`, `netlify.toml`) |
| **Giai đoạn 7 (Đã xong)** | Nâng cấp toàn diện Web & Firmware 6 van: Trang đăng nhập EMQX tách riêng (mặc định Chế độ Thực tế, không điền sẵn tài khoản, bỏ form HiveMQ cũ, nút Đăng xuất ở 3 vị trí), quản lý linh hoạt 0–6 van & đồng bộ chân GPIO động xuống ESP32 (`hardware/config` lưu NVS, sửa lỗi mất menu chọn chân khi MQTT cập nhật), bỏ số `L/phút` cố định & đổi biểu đồ 7 ngày sang Thời gian tưới (Phút), Slide-to-Confirm, ẩn nút cài App khi chạy standalone, tự ẩn/thu gọn Topbar khi cuộn trên điện thoại; nâng lõi MISRA-C lên 6 van (pass GCC `0` warnings) & nạp thực tế lên ESP32 `COM3` | Hoàn thành (`dashboard/`, `firmware/`) |
| **Giai đoạn 8 (Tiếp theo)** | Đẩy bản Web + Firmware mới lên GitHub/Netlify (bật `HTTPS` cài lại PWA), lắp hộp IP65 + đi dây chống nhiễu/chống nước ngoài vườn, hiệu chuẩn mốc `SOIL_DRY_RAW`/`SOIL_WET_RAW` thực tế & nghiệm thu | Kế hoạch thực địa |

### 6.1. Kiến trúc mở rộng thương mại nhiều người dùng (Multi-tenant IoT)
Khi thương mại hóa cho hàng nghìn hộ gia đình dùng chung hệ thống:
1. **Định danh phần cứng duy nhất (`Device ID` theo MAC):** Mỗi mạch ESP32 tự sinh mã định danh duy nhất từ eFuse MAC (ví dụ `a4f00f8e94d0`) và tách riêng toàn bộ topic theo `ecogrow/<DeviceID>/#` thay vì dùng chung một prefix cố định.
2. **Ghép nối qua mã QR & Lưu theo tài khoản:** Người dùng quét mã QR in trên hộp mạch để gắn `Device ID` vào tài khoản của mình. Nhờ mối liên kết `Tài khoản ↔ Danh sách Device ID` lưu trên Database (hoặc Retained theo User), **1 tài khoản quản lý được nhiều mạch ESP32** và đăng nhập trên mọi điện thoại/tablet đều tự hiện đúng thiết bị của nhà mình.
3. **Đăng ký tự động & Phân quyền ACL trên EMQX:** Backend (Node.js / Supabase / Firebase) xử lý đăng ký Email/SĐT của người dùng, tự động gọi API EMQX tạo tài khoản MQTT và gán luật **ACL (Authorization)** chỉ cho phép User đọc/ghi đúng `ecogrow/<DeviceID>/#` thuộc sở hữu — đảm bảo cách ly hoàn toàn dữ liệu và quyền đóng/mở van giữa các hộ gia đình.

---

## 7. Gợi ý khung 10 Slide thuyết trình

| Slide | Tiêu đề Slide | Nội dung cốt lõi trình bày | Gợi ý hình ảnh / Sơ đồ |
|---|---|---|---|
| **1** | **Trang bìa** | Tên dự án **EcoGrow Smart Care** — Hệ thống tưới tiêu thông minh tối ưu chi phí & Offline-first cho sân vườn gia đình | Logo EcoGrow + ảnh minh họa giao diện Web Dashboard |
| **2** | **Bài toán thực tế** | 3 nỗi đau: tưới lãng phí/úng khi mưa, không biết ngưỡng ẩm từng cây, hệ thống thương mại quá đắt & phụ thuộc pin | 3 icon minh họa (mưa ngập, cây héo, bảng giá đắt) |
| **3** | **Khảo sát thị trường & Định vị** | Tóm tắt 3 nhóm sản phẩm (Tuya, RainPoint, LinkTap, Gardena) & bảng so sánh chi phí/tính năng với EcoGrow | Bảng so sánh rút gọn (nhấn mạnh mức tiết kiệm 5–10x) |
| **4** | **Kiến trúc tổng thể & Phần cứng** | 1 trung tâm ESP32 cắm điện gần nhà + 3 van 12V + 3 cảm biến điện dung có dây + MQTT + Open-Meteo | Sơ đồ `flowchart` kiến trúc + ảnh sơ đồ chân GPIO |
| **5** | **Độ bền ngoài trời (4 kỹ thuật thi công)** | Dây chống nhiễu Cat5e/RC, đổ epoxy + cấp nguồn gián đoạn, điện trở hạn dòng + hộp IP65 drip-loop, ống bảo vệ HDPE | Hình vẽ mặt cắt hộp IP65 / drip loop & đầu dò chống nước |
| **6** | **Web Dashboard PWA & Nhận diện cây** | 8 màn hình quản lý, Light/Dark Mode, cài App PWA, nhập tên cây bất kỳ tự ra ngưỡng ẩm & lịch tưới | Ảnh chụp màn hình Web trên điện thoại & máy tính |
| **7** | **Thuật toán Tưới mồi 1/3 & Rain Headroom** | Chỉ kích hoạt khi *dự báo mưa cao + đất khô*: tưới 1/3 $\rightarrow$ chờ 12p $\rightarrow$ chờ mưa 60p (đủ ẩm hủy 2/3, tụt % mưa xả sớm, hết 60p dừng chống úng) | Sơ đồ luồng 3 kết cục của nhánh chờ mưa 60 phút |
| **8** | **Cảm biến "ảo" thay phần cứng đắt tiền** | Phát hiện mưa (ẩm tự tăng khi van đóng) + Phát hiện lỗi nước/van/đứt dây (ADC biên + $\Delta Moisture$ 2 nấc Retry 30p $\rightarrow$ `FAULT_LOCKED`) | Biểu đồ minh họa $\Delta Moisture$ bình thường vs khi tắc van/vỡ ống |
| **9** | **Chất lượng kỹ thuật & Kiểm thử** | Tách lõi C99 chuẩn **MISRA-C:2012**, Offline-first + Watchdog 8s, hàng đợi tuần tự; kiểm thử GCC `0` warnings & test mạch ESP32 thật | Kết quả test GCC pass + ảnh log Serial ESP32 `COM3` |
| **10** | **Kết quả hiện tại & Hướng phát triển** | Demo live trên Netlify + mạch ESP32; lộ trình hoàn thiện code v2, lắp đặt thực địa & mở rộng node không dây LoRa nếu vườn xa | Link demo / QR code truy cập `ecogrow-smart-care.netlify.app` |
