# Báo Cáo Tổng Quan Sản Phẩm — EcoGrow Smart Care

> **Mục đích tài liệu:** Tài liệu tổng hợp đầy đủ về bối cảnh thị trường, kiến trúc phần cứng – phần mềm, các tính năng đã hoàn thiện, kết quả kiểm thử định lượng, điểm khác biệt (USP) và dàn ý 10 slide thuyết trình cho dự án **EcoGrow Smart Care**.

---

## 1. Tổng quan sản phẩm (Executive Summary)

- **Tên sản phẩm:** **EcoGrow Smart Care** — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (`ESP32` + `Web Dashboard PWA`).
- **Địa chỉ Web trực tuyến:** https://ecogrow-smart-care.netlify.app
- **Phạm vi ứng dụng:** Khu vực bồn hoa, vườn rau gia đình và thảm cỏ sân vườn cố định gần nhà (mở rộng linh hoạt từ **0 đến 6 van tưới**).

### Bài toán thực tế giải quyết
Người trồng cây sân vườn và bồn hoa gia đình thường gặp 3 vấn đề lớn:
1. **Tưới lãng phí & úng rễ:** Bộ hẹn giờ cố định vẫn tưới khi trời sắp mưa hoặc đất còn ẩm; khi mưa đến ngay sau khi tưới dễ gây thối rễ.
2. **Chăm sai nhu cầu từng loại cây:** Cỏ nhung Nhật, rau ăn lá, hoa hồng hay sen đá có ngưỡng ẩm hoàn toàn khác nhau, người dùng phổ thông khó tự thiết lập đúng thông số.
3. **Chi phí hệ thống thương mại quá cao:** Các hệ sinh thái tưới thông minh có đủ cảm biến đất + dự báo thời tiết + điều khiển từ xa trên thị trường thường có giá vài triệu đến hơn chục triệu đồng và phụ thuộc vào nhiều node cảm biến không dây dùng pin.

### Giá trị cốt lõi
**EcoGrow Smart Care** kết hợp **đo độ ẩm đất trực tiếp tại gốc (có dây)** với **dự báo thời tiết trực tuyến (Open-Meteo API)**, **nhận diện giống cây 3 lớp trên Web PWA** và **kiến trúc điều khiển Offline-first chuẩn công nghiệp (MISRA-C:2012)** — đạt hiệu quả tương đương các hệ sinh thái thương mại đắt tiền nhưng tối ưu chi phí gấp **5–10 lần** và hoạt động ổn định cả khi mất Internet.

---

## 2. Khảo sát thị trường & So sánh cạnh tranh

Từ khảo sát các sản phẩm tưới tự động thực tế trên thị trường (tổng hợp trong tài liệu khảo sát `Phương án.docx`), có thể chia thành 3 nhóm chính:

1. **Nhóm van gắn đầu vòi dùng pin (bồn hoa, ban công):**
   - Ví dụ: *Van Tuya Moes Zigbee/Wi-Fi* (~895.000đ – 953.000đ), *Van 2 cổng Wi-Fi kèm hub* (~2.908.000đ).
   - *Hạn chế:* Phụ thuộc pin (phải thay định kỳ), van đơn lẻ hoặc chưa kèm cảm biến độ ẩm đất.
2. **Nhóm van tích hợp đo lưu lượng & thời tiết (tối ưu bãi cỏ):**
   - Ví dụ: *SONOFF Hydro ONE SWV-ZFE* (~1.078.000đ), *LinkTap G1S / G2S / T1* (~2.737.000đ – 7.481.000đ).
   - *Ưu điểm:* Có đo lưu lượng, cảnh báo rò rỉ/tắc ống (LinkTap G2S/T1), tự chỉnh theo thời tiết.
   - *Hạn chế:* Giá thành cao; chưa có cảm biến độ ẩm đất đi kèm ở các gói cơ bản.
3. **Nhóm hệ sinh thái đầy đủ (Cảm biến đất + Thời tiết + App):**
   - Ví dụ: *RainPoint Wi-Fi Hose Timer + Gateway* (~2.370.000đ) + *RainPoint Soil Meter* (~1.094.000đ); *Tuya Soil Detector QT-07S* (~886.000đ – 1.676.000đ/cảm biến); *Gardena smart Sensor / Soil Moisture Sensor* (~2.004.000đ – 8.282.000đ).
   - *Hạn chế:* Để phủ nhiều vùng tưới với các cảm biến không dây rời (mỗi cảm biến 880k–1.67M+) cùng hub/van thương mại, tổng chi phí lên tới **5 – 15 triệu đồng**, đồng thời phải thay pin định kỳ ngoài trời.

### Bảng so sánh: Giải pháp thương mại vs EcoGrow Smart Care

| Tiêu chí | Hệ sinh thái thương mại (Tuya / RainPoint / LinkTap / Gardena) | EcoGrow Smart Care (Giải pháp của nhóm) |
|---|---|---|
| **Chi phí cảm biến & mở rộng vùng** | Rất cao (mỗi cảm biến không dây ~800k – 1.67M+, chưa kể hub & van) | **Siêu tiết kiệm:** Cảm biến điện dung có dây ~25k–50k/chiếc (hoặc loại đúc chống nước ~150k–250k), mở rộng linh hoạt 0–6 van |
| **Nguồn điện & Độ ổn định sóng** | Van/cảm biến rời dùng pin, dễ tụt sóng hoặc trễ đánh thức | **1 trung tâm ESP32 cắm điện gần nhà**, Wi-Fi ổn định 24/24, đóng/mở van 12V dứt khoát |
| **Tùy biến phần cứng** | Cố định theo bộ sản phẩm đóng gói | Tùy chọn thêm/bớt **0–6 van**, đổi chân Relay/ADC1 trực tiếp trên Web, hỗ trợ **van không cảm biến** |
| **Chống úng khi dự báo mưa** | Thường chỉ hoãn cứng 1–7 ngày hoặc bỏ qua hẳn lịch | **Tưới mồi 1/3 + Rain Headroom (v2):** giữ cây không héo mà vẫn chừa khoảng trống đất đón mưa |
| **Phát hiện lỗi nước/van** | Cần cảm biến lưu lượng vật lý (chỉ có ở dòng cao cấp) | **"Cảm biến lưu lượng ảo" (v2):** dùng ADC biên + $\Delta Moisture$ sau tưới (không tốn thêm phần cứng) |
| **Hoạt động khi mất Internet** | Nhiều hệ thống phụ thuộc cloud/app kịch bản | **Offline-first triệt để:** toàn bộ lịch, đọc ẩm, hàng đợi, failsafe chạy độc lập tại ESP32 |
| **Tùy biến theo giống cây** | Người dùng tự ước lượng ngưỡng % độ ẩm | **Nhận diện giống cây 3 lớp** (16 preset + CSDL >160 từ khóa + Wikipedia) tự đề xuất ngưỡng |

### Lý do chọn kiến trúc "1 trung tâm cắm điện gần nhà + cảm biến có dây"
Với phạm vi **bồn hoa và sân cỏ gần nhà**, đặt hộp trung tâm có nguồn điện cố định giải quyết triệt để hai điểm yếu lớn nhất của IoT ngoài trời là **hao pin** và **mất sóng**:
- Cắt giảm chi phí cảm biến từ **>800.000đ/node không dây** xuống **vài chục nghìn đồng/cảm biến có dây**.
- Nguồn Adapter 12V + mạch hạ áp cấp dòng khỏe để đóng/mở cuộn van điện từ dứt khoát và giữ kết nối Wi-Fi liên tục 24/24.
- Mất Internet vẫn tự tưới và bảo vệ cây bình thường nhờ bộ điều khiển **Offline-first** lưu trong NVS.

---

## 3. Kiến trúc hệ thống, Linh kiện phần cứng (BOM) & Thi công thực địa

### 3.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart LR
    S["Cảm biến độ ẩm đất điện dung<br/>(ADC1: GPIO 34, 35, 32, 33, 36, 39)"] -->|Tín hiệu Analog có dây| ESP["ESP32 DevKit V1<br/>(Trung tâm Offline-first<br/>MISRA-C:2012 + Watchdog)"]
    ESP -->|Điều khiển Active-LOW<br/>Relay GPIO động (tối đa 6 van)| RELAY["Module Relay 5V (Opto cách ly)<br/>+ Diode 1N4007"]
    RELAY -->|Nguồn 12V DC| VALVES["Van điện từ 12V NC<br/>(Linh hoạt 0–6 khu vực)"]

    ESP <-->|"MQTT TLS (8883)"| BROKER["MQTT Broker<br/>(EMQX Cloud Serverless)"]
    BROKER <-->|"MQTT over WSS (8084)"| WEB["Web Dashboard PWA<br/>(Netlify HTTPS)"]

    METEO["Open-Meteo Weather API<br/>(Nhiệt độ, Ẩm KK, Xác suất mưa, ET0)"] -->|HTTPS JSON| WEB
    METEO -->|Đồng bộ chu kỳ 30p| ESP
```

### 3.2. Danh mục linh kiện phần cứng cốt lõi (BOM)

*(Khớp cấu hình chân GPIO trong `firmware/include/irrigation_config.h`; tối đa `6` van do giới hạn `6` chân **ADC1** khả dụng khi ESP32 bật Wi-Fi.)*

| STT | Linh kiện | Chân ESP32 / Thông số kỹ thuật | Vai trò trong hệ thống |
|---|---|---|---|
| 1 | **ESP32 DevKit V1** | Chip `ESP32-D0WD-V3` (Dual Core 240MHz, 4MB Flash, Wi-Fi 2.4GHz) | Bộ điều khiển trung tâm, đọc ADC, chạy State Machine v2 & MQTT TLS |
| 2 | **Module Relay 5V (Opto cách ly)** | Hỗ trợ 10 chân Relay an toàn: `26, 27, 14, 25, 13, 18, 19, 21, 22, 23` (`RELAY_ACTIVE_LEVEL = 0U`) | Đóng/cắt tải 12V cho van điện từ; có thể gán chân động từ Web |
| 3 | **Van điện từ nước 12V DC (Thường đóng - NC)** | Ren phi 21 (1/2 inch) | Tự động đóng an toàn khi mất điện |
| 4 | **Cảm biến độ ẩm đất điện dung** | Kênh **ADC1**: `GPIO 34, 35, 32, 33, 36, 39` (an toàn khi bật Wi-Fi) | Đo ẩm đất từng khu vực, chống điện phân ăn mòn đầu dò |
| 5 | **Nguồn & Bảo vệ mạch** | Adapter 12V, mạch hạ áp LM2596 (12V→5V), Diode 1N4007, điện trở hạn dòng ADC | Cấp nguồn ổn định cho van + ESP32; Diode dập xung ngược cuộn cảm |
| 6 | **Vỏ bảo vệ & Phụ kiện thi công** | Hộp nhựa chống nước IP65, ốc siết cáp, dây tín hiệu chống nhiễu/cáp LAN, ống luồn HDPE, ống tưới & béc | Bảo vệ mạch trung tâm ngoài hiên và bảo vệ đường dây ngoài vườn |

### 3.3. Bốn giải pháp kỹ thuật thi công ngoài trời
1. **Chống suy hao & nhiễu EMI trên dây dài (> 2–3m):** Dùng dây tín hiệu bọc chống nhiễu hoặc cáp mạng LAN xoắn đôi kết hợp mạch lọc RC tại chân ADC (cộng trung bình `SOIL_SAMPLE_COUNT = 5U` mẫu).
2. **Chống nước & oxi hóa đầu mạch:** Đổ keo epoxy hoặc bọc ống co nhiệt có keo kín phần linh kiện đầu dò; khuyến nghị cấp nguồn cảm biến gián đoạn lúc đo.
3. **Bảo vệ chân ESP32 & chống nước chảy ngược:** Mắc điện trở hạn dòng `1kΩ–4.7kΩ` trước chân ADC; đi dây vào đáy hộp IP65 qua ốc siết cáp kèm vòng võng chữ U (**drip loop**).
4. **An toàn cơ học:** Luồn dây trong ống HDPE/ruột gà dọc mép bồn hoa để tránh máy cắt cỏ. *(Chi tiết kỹ thuật xem thêm tại [architecture.md](architecture.md).)*

---

## 4. Các tính năng đã triển khai hoàn chỉnh (Web PWA + Firmware v2)

### 4.1. Web Dashboard PWA (`dashboard/` — Live trên Netlify HTTPS)
- **Trang đăng nhập EMQX tách riêng & mặc định Chế độ Thực tế:** Mở Web vào thẳng màn hình đăng nhập EMQX tối giản (không lưu sẵn tài khoản/mật khẩu, ẩn cấu hình Broker URL/Topic Prefix vào nền), kèm nút **Dùng thử Chế độ Giả lập** và nút **Đăng xuất** tại 3 vị trí (topbar, Cài đặt → Hệ thống, cuối sidebar). Khi tắt Giả lập, toàn bộ dữ liệu test bị xóa sạch.
- **Quản lý 0–6 van linh hoạt & Đồng bộ đa thiết bị:**
  - Thêm/sửa/xóa van, đặt tên, chọn chân **Relay GPIO** (10 chân an toàn) và tùy chọn gắn/bỏ **cảm biến ADC1** (van không cảm biến tự khóa về chế độ Theo lịch).
  - Mọi cấu hình đồng bộ đa thiết bị qua `app/config` (`retain: true`) và đẩy bản đồ chân xuống ESP32 qua `hardware/config` (`retain: true`).
  - Thao tác áp dụng cài đặt van hoặc xóa van yêu cầu kéo trượt **Slide-to-Confirm** chống bấm nhầm.
- **Ứng dụng điện thoại (PWA) & UX di động:**
  - Cài đặt trực tiếp từ Chrome/Edge/Safari lên màn hình chính (Android, iOS, Windows) qua `manifest.json` + Service Worker (`ecogrow-v21`), không cần file `.apk` hay phí cửa hàng ứng dụng; tự ẩn nút Cài App khi đang mở từ App đã cài (`standalone`).
  - Thanh tiêu đề trên điện thoại tự trượt ẩn mượt khi cuộn xuống (`initMobileTopbarAutoHide`) và thu gọn 1 dòng gọn gàng trên màn hình hẹp.
- **Giao diện Liquid Glass (Light/Dark Mode), Song ngữ Việt–Anh & 8 màn hình đầy đủ:**
  1. *Trang chủ:* Global Fault Banner + Reset lỗi 1 chạm, thời tiết thật (Open-Meteo, bỏ số `lux` ảo), độ ẩm từng vùng kèm pha State Machine, điều khiển nhanh, biểu đồ 24h, Trung tâm Cảnh báo & Lỗi.
  2. *Điều khiển van:* Hỗ trợ 0–6 van động, tùy chỉnh cây trồng 3 lớp (16 preset + CSDL >160 từ khóa + Wikipedia), khóa Smart Auto nếu thiếu cảm biến.
  3. *Lịch tưới:* Lịch lặp theo thứ (`T2–CN`), đồng bộ NVS xuống ESP32.
  4. *Thời tiết:* Open-Meteo 5 ngày, ngưỡng xác suất mưa mặc định **`70%`**.
  5. *Biểu đồ & Nhật ký:* Đồ thị độ ẩm 24h + **Tổng thời gian tưới 7 ngày qua (Phút)** dựa trên thời gian mở van thực tế (bỏ chỉ số `L/phút` cố định và cột ước tính mưa) + nhật ký hệ thống.
  6. *Chế độ Giả lập:* Công tắc Bật/Tắt Giả lập với 8 kịch bản test nhanh toàn bộ State Machine v2 và luồng gói tin MQTT trực tiếp.
  7. *Cài đặt* & 8. *Cẩm nang chăm sóc:* Đồng bộ tham số an toàn v2 (`system/config`), nút Đăng xuất & Đặt lại, cẩm nang tưới theo loại cây.

### 4.2. Firmware nhúng chuẩn công nghiệp (`firmware/`)
- **Lõi điều khiển C99 chuẩn MISRA-C:2012 & Ganssle Standard (`irrigation_ctrl.h` / `.c`):** Không cấp phát động, kiểm tra `NULL`/biên, 1 điểm `return`, chống tràn `uint32_t millis()`, timer theo giây, State Machine v2 cho đủ `6` vùng (hàng đợi tuần tự 1 van/lúc, tưới mồi `1/3` + *Rain Headroom*, phát hiện mưa phần mềm, lỗi 2 tầng ADC + $\Delta Moisture$, khóa trưa nắng `11h–14h > 33°C` nhưng cho phép cứu hạn khẩn cấp `<= 25%`).
- **Adapter ESP32 (`esp32_firmware_sample.ino`):** Wi-Fi/MQTT non-blocking, **Captive Portal `EcoGrow-Setup` (`192.168.4.1`)** nhập Wi-Fi + EMQX TLS (`8883`) 1 lần lưu NVS, giữ **`BOOT` (`GPIO 0`) 3 giây** để đổi mạng, nhận động chân GPIO từ `hardware/config`, gửi `null` khi chưa cắm cảm biến, Hardware Watchdog `8s`, NTP, lưu lịch/cấu hình NVS, gọi Open-Meteo mỗi 30 phút và hàng đợi log offline.

---

## 5. Sáu điểm đặc biệt tạo sự khác biệt (USP)

1. **Chi phí chỉ bằng 1/5–1/10 hệ thống thương mại:** Tận dụng vị trí bồn hoa/sân cỏ gần nhà với 1 trung tâm ESP32 cắm điện + cảm biến điện dung có dây + van 12V, bỏ hoàn toàn chi phí pin và node không dây ~800k–1.6M/chiếc.
2. **Offline-first thực thụ & An toàn đa lớp:** Mất Wi-Fi không gián đoạn tưới; kết hợp Hysteresis $\ge 5\%$, giới hạn cứng `MAX_VALVE_ON_TIME` (`30p`), van thường đóng (NC) tự ngắt khi mất điện và Watchdog `8s`.
3. **Thuật toán tưới mồi `1/3` & *Rain Headroom*:** Giải bài toán dự báo mưa cao (`>= 70%`) nhưng đất đang khô — cứu cây không héo nếu dự báo sai, nhưng chừa khoảng trống đất chống úng rễ nếu mưa ập xuống sau đó.
4. **Cảm biến "ảo" thay phần cứng đắt tiền:** Tự phát hiện mưa (độ ẩm tăng $\ge 4\%$ lúc van đóng) và tự phát hiện tắc van/hết nước/vỡ ống/tuột dây qua kiểm tra biên ADC + $\Delta Moisture$ 2 nấc sau 12 phút ngấm.
5. **Tùy biến phần cứng 0–6 van & Nhận diện cây 3 lớp:** Hỗ trợ thêm/bớt van, đổi chân Relay/ADC1 ngay trên Web (tự đồng bộ xuống NVS ESP32), hỗ trợ cả van có cảm biến lẫn van không cảm biến, gõ tên cây bất kỳ tự ra ngưỡng ẩm.
6. **Chất lượng kỹ thuật nhúng & Bảo mật chuẩn sản phẩm:** Lõi C99 tách khỏi phần cứng đạt **MISRA-C:2012**, giao tiếp **EMQX Cloud TLS (`8883`/`8084`)**, cấp phát mạng bằng **Captive Portal + NVS** không hardcode mật khẩu trong code.

---

## 6. Kết quả Kiểm thử & Thông số Định lượng (Tư liệu đưa lên Slide)

| Hạng mục kiểm thử | Công cụ / Môi trường | Kết quả thực tế đã xác thực |
|---|---|---|
| **Unit Test lõi điều khiển C99** | `gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow` | **`ALL MISRA-C v2 IRRIGATION TESTS PASSED (6 zones).`** — **`0` warnings / `0` errors** |
| **Biên dịch Firmware ESP32** | `Arduino CLI 1.6.0` (ESP32 Core `3.3.8`, `PubSubClient 2.8.0`, `ArduinoJson 7.4.3`) | **`1.125.116` bytes Flash (`85%` / 1.31MB)**, **`62.584` bytes RAM (`19%` / 327KB)** |
| **Nạp & chạy trên mạch thật** | `ESP32-D0WD-V3 (rev v3.1)`, cổng `COM3`, `115200` baud | Nạp thành công (`Hash verified`), kết nối Wi-Fi qua Captive Portal NVS & **EMQX Cloud TLS `8883`** thành công |
| **Triển khai Web PWA & Tối ưu CI** | Netlify (`HTTPS`), Service Worker `ecogrow-v21`, `netlify.toml ignore` | Hoạt động trên PC, Tablet, Điện thoại (cài được App PWA qua `HTTPS`), đồng bộ đa thiết bị tức thì |

---

## 7. Tiến độ Công việc & Lộ trình Thương mại hóa

### Bảng tiến độ các hạng mục của dự án

| Trạng thái | Hạng mục công việc | Chi tiết đã / sẽ thực hiện |
|---|---|---|
| **Hoàn thành** | Khảo sát thị trường & chốt kiến trúc | Phân tích các dòng Tuya/RainPoint/LinkTap/Gardena, chọn kiến trúc 1 trung tâm ESP32 cắm điện + cảm biến điện dung có dây + Offline-first |
| **Hoàn thành** | Xây dựng Web Dashboard PWA | 8 màn hình Liquid Glass (Light/Dark, Việt–Anh), Open-Meteo API, nhận diện giống cây 3 lớp, cài App PWA đa nền tảng, deploy lên Netlify HTTPS |
| **Hoàn thành** | Lõi điều khiển MISRA-C:2012 & State Machine v2 | Hàng đợi tuần tự 1 van/lúc, tưới mồi `1/3` + *Rain Headroom* (mưa `>= 70%`), phát hiện mưa phần mềm, lỗi 2 tầng ADC + $\Delta Moisture$, pass GCC `0` warnings (`6 zones`) |
| **Hoàn thành** | Tích hợp Wi-Fi Captive Portal & EMQX TLS | Mở điểm phát `EcoGrow-Setup` (`192.168.4.1`) + nút `BOOT` `3s` lưu Wi-Fi & EMQX Cloud (`8883`/`8084`) vào NVS, chạy non-blocking kèm Watchdog `8s` |
| **Hoàn thành** | Đồng bộ 0–6 van động & Trải nghiệm thực tế | Trang đăng nhập EMQX tách riêng, chọn chân Relay/ADC1 động (`hardware/config`), đồng bộ đa thiết bị (`app/config`), biểu đồ Phút tưới 7 ngày, UX mobile & nạp firmware 6 van lên ESP32 (`COM3`) |
| **Hiện tại** | Hoàn thiện tài liệu & chuẩn bị slide | Đồng bộ toàn bộ tài liệu kỹ thuật (`README.md`, `docs/*`) và tư liệu báo cáo phục vụ thuyết trình sản phẩm |
| **Chưa làm** | Thi công lắp đặt phần cứng ngoài vườn | Đấu dây hoàn chỉnh Module Relay, Van điện từ 12V và Cảm biến độ ẩm đất vào hộp chống nước IP65 kèm ống bảo vệ HDPE & drip-loop |
| **Chưa làm** | Hiệu chuẩn thực địa & nghiệm thu vườn thật | Đo 2 mốc `SOIL_DRY_RAW` / `SOIL_WET_RAW` theo loại đất thực tế, chạy thử nghiệm chu trình tưới thực địa và đánh giá độ ổn định dài ngày |
| **Chưa làm** *(Mở rộng)* | Thương mại hóa nhiều người dùng (Multi-tenant) | Định danh `Device ID` theo eFuse MAC + ghép nối mã QR + backend phân quyền EMQX ACL |

### Kiến trúc mở rộng thương mại nhiều người dùng (Multi-tenant IoT)
1. **Định danh thiết bị duy nhất (`Device ID` theo eFuse MAC):** Tách toàn bộ topic theo `ecogrow/<DeviceID>/#` thay cho một prefix cố định.
2. **Ghép nối qua mã QR & Quản lý đa thiết bị:** Quét mã QR trên hộp mạch để gắn `Device ID` vào tài khoản người dùng — 1 tài khoản điều khiển nhiều bộ tưới và đăng nhập trên mọi thiết bị đều tự nạp đúng vườn của mình.
3. **Đăng ký tự động & Phân quyền EMQX ACL:** Backend tự tạo tài khoản MQTT khi người dùng đăng ký và gán luật **ACL** cách ly hoàn toàn dữ liệu/quyền điều khiển van giữa các hộ gia đình.

---

## 8. Dàn ý 10 Slide Thuyết trình Sản phẩm

| Slide | Tiêu đề Slide | Nội dung cốt lõi trình bày | Gợi ý hình ảnh / Sơ đồ |
|---|---|---|---|
| **1** | **Trang bìa** | **EcoGrow Smart Care** — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh Offline-first (ESP32 + Web PWA) | Logo EcoGrow + ảnh mockup Web & App điện thoại |
| **2** | **Bài toán thực tế** | 3 nỗi đau: tưới lãng phí/úng khi sắp mưa, khó nhớ ngưỡng ẩm từng cây, hệ thống thương mại quá đắt & phụ thuộc pin | 3 icon minh họa (mưa ngập, cây héo, bảng giá đắt) |
| **3** | **Khảo sát thị trường & Định vị** | Tóm tắt 3 nhóm sản phẩm (Tuya, RainPoint, LinkTap, Gardena) & bảng so sánh cho thấy mức tiết kiệm **5–10x** | Bảng so sánh rút gọn từ Mục 2 |
| **4** | **Kiến trúc tổng thể & Phần cứng** | 1 trung tâm ESP32 cắm điện gần nhà + cảm biến điện dung có dây (ADC1, tối đa 6 van) + Relay 5V + Van 12V NC + EMQX TLS + Open-Meteo | Sơ đồ Mermaid kiến trúc (Mục 3.1) + ảnh bộ mạch thật |
| **5** | **Độ bền ngoài trời (4 kỹ thuật thi công)** | Dây chống nhiễu/RC, đổ epoxy + cấp nguồn gián đoạn, điện trở hạn dòng + hộp IP65 drip-loop, ống HDPE bảo vệ | Sơ đồ hộp IP65 đặt ốc siết cáp ở đáy & drip-loop |
| **6** | **Web Dashboard PWA & Trải nghiệm người dùng** | Đăng nhập EMQX, cài App PWA đa nền tảng, thêm/sửa 0–6 van động (kể cả van không cảm biến), nhận diện cây 3 lớp, Slide-to-Confirm, biểu đồ Phút tưới 7 ngày | Ảnh chụp màn hình Web trên máy tính & điện thoại |
| **7** | **Thuật toán Tưới mồi 1/3 & *Rain Headroom*** | Kích hoạt khi mưa $\ge 70\%$ + đất khô: tưới `1/3` $\rightarrow$ chờ ngấm `12p` $\rightarrow$ chờ mưa `60p` (đủ ẩm hủy `2/3`, tụt `< 70%` xả sớm, hết `60p` dừng chống úng) | Sơ đồ 3 kết cục nhánh chờ mưa 60 phút |
| **8** | **Cảm biến "ảo" thay phần cứng đắt tiền** | Phát hiện mưa (ẩm tăng $\ge 4\%$ khi van đóng) + Phát hiện tắc van/hết nước/vỡ ống (ADC biên + $\Delta Moisture$ 2 nấc Retry 30p $\rightarrow$ `FAULT_LOCKED`) | Biểu đồ minh họa $\Delta Moisture$ đạt vs lỗi |
| **9** | **Chất lượng kỹ thuật & Kết quả kiểm thử** | Lõi C99 **MISRA-C:2012**, Captive Portal `EcoGrow-Setup` + NVS, Watchdog 8s; kết quả **`0` GCC warnings (6 zones)**, `85%` Flash / `19%` RAM, nạp thật `COM3` | Ảnh terminal GCC pass + log kết nối EMQX TLS từ `COM3` |
| **10** | **Demo thực tế & Hướng phát triển** | Demo trực tiếp Web PWA (`ecogrow-smart-care.netlify.app`) + mạch ESP32; lộ trình hiệu chuẩn thực địa & mở rộng Multi-tenant (`Device ID` + QR + EMQX ACL) | Mã QR truy cập `https://ecogrow-smart-care.netlify.app` |
