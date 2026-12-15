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
    S["3x Cảm biến độ ẩm đất điện dung<br/>(GPIO 34, 35, 32 - ADC1)"] -->|Tín hiệu Analog có dây| ESP["ESP32 DevKit V1<br/>(Trung tâm Offline-first<br/>MISRA-C:2012 + Watchdog)"]
    ESP -->|Điều khiển Active-LOW<br/>GPIO 26, 27, 14| RELAY["Module Relay 4 kênh 5V<br/>+ 3x Diode 1N4007"]
    RELAY -->|Nguồn 12V DC| VALVES["3x Van điện từ 12V NC<br/>(Bãi cỏ, Vườn rau, Hoa/Cảnh)"]

    ESP <-->|"MQTT TCP (1883 / TLS 8883)"| BROKER["MQTT Broker<br/>(HiveMQ / EMQX)"]
    BROKER <-->|"MQTT over WSS (8884)"| WEB["Web Dashboard PWA<br/>(Netlify HTTPS)"]

    METEO["Open-Meteo Weather API<br/>(Nhiệt độ, Ẩm KK, Xác suất mưa, ET0)"] -->|HTTPS JSON| WEB
    METEO -.->|"Kế hoạch v2: ESP32 tự gọi + Cache"| ESP
```

### 3.2. Danh mục linh kiện phần cứng cốt lõi (BOM)

Khớp 100% với cấu hình chân GPIO trong `firmware/include/irrigation_config.h`:

| STT | Linh kiện | Chân ESP32 / Thông số | Vai trò |
|---|---|---|---|
| 1 | **ESP32 DevKit V1** | Chip `ESP32-D0WD-V3` (Dual Core 240MHz, 4MB Flash) | Bộ điều khiển trung tâm, đọc ADC, Wi-Fi/MQTT |
| 2 | **Module Relay 4 kênh 5V (Opto cách ly)** | `GPIO 26, 27, 14` (`RELAY_ACTIVE_LEVEL = 0U`) | Đóng/cắt tải 12V cho 3 van (dư 1 kênh dự phòng) |
| 3 | **3x Van điện từ nước 12V DC (Thường đóng - NC)** | Ren phi 21 (1/2 inch) | Tự động đóng an toàn khi mất điện |
| 4 | **3x Cảm biến độ ẩm đất điện dung** | `GPIO 34, 35, 32` (**ADC1** — an toàn khi bật Wi-Fi) | Đo ẩm đất 3 vùng, không bị điện phân ăn mòn đầu dò |
| 5 | **Nguồn & Bảo vệ mạch** | Adapter 12V (3A–5A), hạ áp LM2596 (12V→5V), 3x Diode 1N4007 | Cấp nguồn van + ESP32; Diode dập xung ngược cuộn dây |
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

## 4. Sản phẩm hiện có gì? (Hiện trạng v1 & Nâng cấp v2)

Để báo cáo minh bạch và chính xác, sản phẩm gồm **2 lớp**: phần **đã hoàn thiện & kiểm thử (v1)** và phần **thuật toán nâng cao vừa chốt đặc tả (v2)**.

### 4.1. Phần đã hoàn thiện (v1)

#### A. Web Dashboard PWA (`dashboard/` — Live trên Netlify)
- **8 màn hình chức năng đầy đủ** (`dashboard/index.html`):
  1. **Trang chủ:** Tổng quan độ ẩm đất các vùng, thời tiết hiện tại, trạng thái van và lịch sắp chạy.
  2. **Điều khiển van:** Bật/tắt độc lập 3 van, chọn nhanh thời lượng (5/10/15/30 phút), đếm ngược thời gian mở, nút **Dừng tất cả** khẩn cấp, cài ngưỡng `min`/`max` theo từng vùng.
  3. **Lịch tưới:** Tạo lịch lặp theo thứ (`T2–CN`), đồng bộ qua MQTT.
  4. **Thời tiết:** Tích hợp trực tiếp **Open-Meteo API** (nhiệt độ, độ ẩm không khí, tốc độ gió, xác suất mưa 5 ngày, tự fallback offline khi mất mạng).
  5. **Biểu đồ & Nhật ký:** Đồ thị trực quan 24h & 7 ngày bằng Chart.js + nhật ký đóng/mở van và hệ thống.
  6. **Kết nối ESP32 (MQTT):** Cấu hình Broker (`wss://`), Topic Prefix, chuyển đổi giữa **Chế độ Mô phỏng ESP32** (chạy thử ngay trên trình duyệt) và **Kết nối MQTT thật**, kèm console log `PUB`/`SUB`.
  7. **Cài đặt & 8. Cẩm nang chăm sóc:** Chuyển đổi Light Mode / Dark Mode, song ngữ Việt–Anh, cài đặt thành ứng dụng điện thoại (**PWA** qua `manifest.json` + `sw.js`).
- **Tính năng nổi bật — Nhận diện giống cây & Tự cấu hình tưới 3 lớp (`dashboard/app.js`):**
  - **16 giống cây/cỏ phổ biến** chia 5 nhóm (*Thảm cỏ sân vườn, Rau sạch & Gia vị, Hoa & Cây cảnh, Cây nội thất & Mọng nước, Cây ăn quả*) với ngưỡng ẩm và lịch chăm sóc chuẩn.
  - **Tự nhập tên cây bất kỳ:** Hệ thống nhận diện qua 3 tầng: CSDL thực vật cục bộ (>160 từ khóa) $\rightarrow$ suy luận tiền tố/ngôn ngữ $\rightarrow$ tra cứu Wikipedia (`vi`/`en`) để tự đề xuất ngưỡng `minMoisture` – `maxMoisture` và đồng bộ xuống ESP32.

#### B. Firmware nhúng chuẩn công nghiệp (`firmware/`)
- **Lõi điều khiển C99 tách biệt phần cứng (`irrigation_ctrl.h` / `irrigation_ctrl.c`):**
  - Tuân thủ **MISRA-C:2012 & Ganssle Standard**: kiểu dữ liệu kích thước cố định (`uint8_t`, `uint16_t`, `uint32_t`), không cấp phát động (`malloc`/`String`), kiểm tra `NULL` và biên mảng, 1 điểm `return` cuối hàm.
  - Bộ đếm thời gian chống tràn `uint32_t millis()` (`wraparound-safe`), đọc trung bình 5 mẫu ADC (`SOIL_SAMPLE_COUNT = 5U`), hiệu chuẩn từ `SOIL_DRY_RAW = 3200U` đến `SOIL_WET_RAW = 1200U`, và điều khiển tự động có **Hysteresis** (`MIN_HYSTERESIS_GAP_PCT >= 5%`).
- **Kiểm thử 2 lớp nghiêm ngặt:**
  - **Host Testing (`firmware/test/test_irrigation_ctrl.c`):** Biên dịch bằng GCC `-std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow` đạt **0 warnings**, pass toàn bộ test case trên máy tính.
  - **Target Hardware Test (`firmware/esp32_hardware_test/esp32_hardware_test.ino` & `check_esp32_connection.py`):** Đã kiểm tra và nạp thử nghiệm trên mạch ESP32 thật (`COM3`, xác thực chip `ESP32-D0WD-V3`, test lệnh Serial `INFO`, `ADC`, `STREAM ON`, `R1..R3 ON/OFF`, `SWEEP`, `WIFI`, `MQTT`).

---

### 4.2. Bộ thuật toán thông minh & an toàn v2 (Đã chốt đặc tả trong `docs/smart_irrigation_v2_spec.md`)

Để giải quyết triệt để yêu cầu vận hành thực tế ngoài vườn mà không tốn thêm cảm biến đắt tiền, phiên bản v2 bổ sung hệ thống State Machine mới trên ESP32 và đồng bộ hiển thị lên Web:

1. **Offline-first toàn phần tại ESP32:**
   - ESP32 **tự gọi Open-Meteo API** định kỳ (30–60 phút) và cache kết quả (thay vì phụ thuộc trình duyệt đang mở); đồng bộ giờ thực **NTP** và lưu toàn bộ lịch/ngưỡng/cấu hình vào bộ nhớ **NVS (`Preferences`)**.
   - Nếu mất điện + mất Wi-Fi cùng lúc khi khởi động lại (chưa có NTP), ESP32 tự chuyển sang chế độ giám sát ngưỡng khô khẩn cấp (`emergency_dry_pct`) cho tới khi có mạng.
   - Chuyển kết nối Wi-Fi sang **non-blocking** để tương thích **Hardware Watchdog 8 giây** (tự reset và đóng hết van nếu treo) kết hợp trần cứng **`MAX_VALVE_ON_TIME` (30 phút)**.
2. **Hàng đợi tuần tự (Sequential Queue):**
   - Các zone đến giờ hoặc cần tưới được xếp hàng mở **lần lượt từng van một**, đảm bảo áp lực nước luôn đủ mạnh và không quá tải nguồn 12V.
3. **Tưới mồi 2 giai đoạn (1/3) & Nguyên tắc *Rain Headroom* chống úng:**
   - **Chỉ kích hoạt** khi **đồng thời** dự báo xác suất mưa cao (`>= 60%`) **VÀ** đất đang khô (`< min_moisture_pct`):
     1. Mở van tưới mồi **1/3 thời lượng định mức** (sàn tối thiểu **2 phút**).
     2. **Mốc 1 (sau `INFILTRATION_DELAY` = 12 phút):** Kiểm tra $\Delta Moisture \ge 4\%$ để xác nhận nước thực sự đã ra vườn. Nếu không đạt $\rightarrow$ chuyển nhánh lỗi, tuyệt đối không xả tiếp 2/3.
     3. **Mốc 2 (chờ mưa tối đa `WAIT_RAIN_TIME` = 60 phút):**
        - *Nếu độ ẩm tăng đạt `>= max_moisture_pct`:* Đã mưa thật $\rightarrow$ **Hủy 2/3 còn lại**.
        - *Nếu `% dự báo mưa` tụt xuống `< 60%` khi API cập nhật lại:* Hết nguy cơ mưa $\rightarrow$ **Xả sớm 2/3 còn lại**.
        - *Nếu hết 60 phút mà `% mưa` vẫn `>= 60%`:* **Hủy 2/3, dừng ở 1/3 đã tưới** để chừa khoảng trống đón mưa (*Rain Headroom*), tránh úng rễ nếu 1–2 giờ sau trời mới mưa.
4. **"Cảm biến mưa ảo" bằng phần mềm:**
   - Khi van đang ĐÓNG và đã qua thời gian nước ngấm (`> 20 phút`), nếu độ ẩm đất tự tăng liên tục ($\ge 3\text{--}5\%$ trong 15–30 phút) $\rightarrow$ xác nhận đang/vừa có mưa $\rightarrow$ tự bỏ qua lịch tưới.
5. **Tự bù thời lượng theo nắng nóng & ET0 (không cần cảm biến ánh sáng):**
   - Lấy thêm dữ liệu nhiệt độ, độ ẩm không khí và bốc thoát hơi nước (`et0_fao_evapotranspiration`) từ Open-Meteo để cộng thêm `+15%` đến `+30%` thời lượng khi trời nắng nóng/khô hanh (chặn trần bởi `MAX_VALVE_ON_TIME`).
6. **"Cảm biến lưu lượng ảo" — Giám sát lỗi 2 tầng & Xử lý 2 nấc:**
   - **Tầng 1 (Raw ADC biên):** Phát hiện ngay đứt dây, chập mạch hoặc tuột jack nếu `raw_adc < ~100` hoặc `> ~4000` kéo dài.
   - **Tầng 2 ($\Delta Moisture$ sau tưới):** Sau `INFILTRATION_DELAY` (12 phút) ở cả tưới thường và tưới mồi 1/3, nếu độ ẩm không tăng tối thiểu `MIN_MOISTURE_DELTA` (`4%`) $\rightarrow$ nghi ngờ hết nước cấp, kẹt van, vỡ ống hoặc cảm biến bị tuột khỏi đất.
   - **Xử lý 2 nấc:** Lỗi lần 1 $\rightarrow$ cảnh báo **Warning** lên Web, chờ **30 phút** tự thử lại 1 lần (tránh báo oan do sụt áp tạm thời). Nếu lỗi lần 2 liên tiếp $\rightarrow$ chuyển sang **`FAULT_LOCKED`**, ngắt toàn bộ van và khóa tưới tự động, gửi cảnh báo đỏ yêu cầu người dùng kiểm tra và bấm **Reset lỗi** trên Web.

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
| **Giai đoạn 4 (Đã xong đặc tả)** | Thiết kế chi tiết State Machine v2 (tưới mồi 1/3, *Rain Headroom*, lỗi 2 tầng/2 nấc, hàng đợi van, ESP32 tự gọi Open-Meteo & NTP/NVS) | Hoàn thành đặc tả (`docs/smart_irrigation_v2_spec.md`) |
| **Giai đoạn 5 (Tiếp theo)** | Hiện thực State Machine v2 vào `irrigation_ctrl.c`, `esp32_firmware_sample.ino`, mở rộng unit test GCC & cập nhật UI pha tưới/Reset lỗi trên `dashboard/` | Chưa triển khai code |
| **Giai đoạn 6 (Hoàn thiện)** | Lắp đặt hộp IP65 + đi dây chống nhiễu/chống nước ngoài vườn, hiệu chuẩn mốc `SOIL_DRY_RAW`/`SOIL_WET_RAW` thực tế & nghiệm thu | Kế hoạch thực địa |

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
