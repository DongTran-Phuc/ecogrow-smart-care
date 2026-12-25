# Báo Cáo Tổng Quan Sản Phẩm — EcoGrow Smart Care

> **Mục đích tài liệu:** Tài liệu tổng hợp đầy đủ về bối cảnh thị trường, kiến trúc phần cứng – phần mềm, các tính năng đã hoàn thiện, kết quả kiểm thử định lượng và điểm khác biệt (USP) cho dự án **EcoGrow Smart Care**.

---

## 1. Tổng quan sản phẩm (Executive Summary)

- **Tên sản phẩm:** **EcoGrow Smart Care** — Hệ thống Chăm Cây & Tưới Tiêu Thông Minh (`ESP32` + `Web Dashboard PWA`).
- **Địa chỉ Web trực tuyến:** https://egrow32.pages.dev *(Cloudflare Pages)* · https://egrow32.netlify.app *(Netlify)*
- **Phiên bản hiện tại:** **`v3.5.1`** (`ecogrow-v39`, hoàn thiện PCB 4 lớp `ESP32-PICO-V3` & vỏ hộp kín treo tường ngoài trời OpenSCAD/STL).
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
| **Tùy biến theo giống cây** | Người dùng tự ước lượng ngưỡng % độ ẩm | **Nhận diện giống cây 3 lớp** (16 preset + 18 nhóm / 206 từ khóa + Wikipedia) tự đồng bộ thanh trượt |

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
    ESP -->|"Điều khiển Active-LOW<br/>Relay GPIO động (tối đa 6 van)"| RELAY["Module Relay 5V (Opto cách ly)<br/>+ Diode 1N4007"]
    RELAY -->|Nguồn 12V DC| VALVES["Van điện từ 12V NC<br/>(Linh hoạt 0–6 khu vực)"]

    ESP <-->|"MQTT TLS (8883)"| BROKER["MQTT Broker<br/>(EMQX Cloud Serverless)"]
    BROKER <-->|"MQTT over WSS (8084)"| WEB["Web Dashboard PWA<br/>(Cloudflare Pages / Netlify HTTPS)"]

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

> **Thiết kế mạch in tích hợp (PCB 4 lớp):** Ngoài bản thử nghiệm dùng ESP32 DevKit + module rời, dự án đã hoàn thiện bản mạch **PCB 4 lớp (`165 × 110 mm`)** tích hợp chip rời **`ESP32-PICO-V3` (QFN-48)**, nguồn `LM2596S-5.0` → `AMS1117-3.3`, USB-C + ESD + `CH340C`, 6 relay cách ly quang `PC817` và 6 ngõ ADC1 lọc RC (`RELAY_CH6 = GPIO 19`, tránh `GPIO 18` là Flash nội bộ) — đạt **ERC/DRC 0 lỗi · 0 chưa kết nối**. Xem chi tiết tại [hardware/pcb_4layer/README.md](../hardware/pcb_4layer/README.md).

### 3.3. Bốn giải pháp kỹ thuật thi công ngoài trời
1. **Chống suy hao & nhiễu EMI trên dây dài (> 2–3m):** Dùng dây tín hiệu bọc chống nhiễu hoặc cáp mạng LAN xoắn đôi kết hợp mạch lọc RC tại chân ADC (cộng trung bình `SOIL_SAMPLE_COUNT = 5U` mẫu).
2. **Chống nước & oxi hóa đầu mạch:** Đổ keo epoxy hoặc bọc ống co nhiệt có keo kín phần linh kiện đầu dò; khuyến nghị cấp nguồn cảm biến gián đoạn lúc đo.
3. **Bảo vệ chân ESP32 & chống nước chảy ngược:** Mắc điện trở hạn dòng `1kΩ–4.7kΩ` trước chân ADC; đi dây vào đáy hộp IP65 qua ốc siết cáp kèm vòng võng chữ U (**drip loop**).
4. **An toàn cơ học:** Luồn dây trong ống HDPE/ruột gà dọc mép bồn hoa để tránh máy cắt cỏ. *(Chi tiết kỹ thuật xem thêm tại [architecture.md](architecture.md).)*

---

## 4. Các tính năng & Cơ chế lõi đã triển khai hoàn chỉnh

### 4.1. Web Dashboard PWA (`dashboard/` — Live trên Cloudflare Pages & Netlify HTTPS)
- **Trang đăng nhập EMQX tách riêng & mặc định Chế độ Thực tế:** Mở Web vào thẳng màn hình đăng nhập EMQX tối giản (giữ nguyên không sửa khi làm gọn dashboard; không lưu sẵn tài khoản/mật khẩu), kèm nút **Dùng thử Chế độ Giả lập** và nút **Đăng xuất** tại 3 vị trí.
- **Giao diện tối giản nền trắng / đen tinh + OPPO/ColorOS Weather & nền bầu trời động 48 cảnh WMO:** Nền trang Sáng `#ffffff`, nền trang Tối `#000000`, giữ trọn vẹn hiệu ứng kính lỏng (`Liquid Glass`) và màu xanh thương hiệu EcoGrow; module độc lập `dashboard/weather-sky/` chạy thuần **WebP + CSS + Canvas 2D** (**8** nhóm mã WMO Open-Meteo × **6** khung giờ theo `sunrise`/`sunset`, ánh sáng chiều tà thực tế, mưa/sét rẽ nhánh/tuyết, áp dụng đồng bộ cho `#smartBanner` & `#weatherStage`, tự nghỉ khi ẩn tab/view); giao diện **Thời tiết OPPO/ColorOS** (`34` tỉnh/thành A–Z, tự cập nhật mỗi `15p`, biểu đồ đường đôi 7 ngày); tối ưu responsive 8 màn hình, căn giữa chính xác nút menu mobile & nút mở rộng thanh bên, trượt xóa van màu đỏ; song ngữ Việt–Anh; PWA Service Worker **`ecogrow-v39`**.
- **Quản lý 0–6 van linh hoạt & Đồng bộ đa thiết bị:**
  - Thêm/sửa/xóa van, chọn chân **Relay GPIO** (10 chân an toàn) và tùy chọn gắn/bỏ **cảm biến ADC1** (van không cảm biến tự khóa về chế độ Theo lịch).
  - Đồng bộ cấu hình đa thiết bị qua `app/config` (`retain: true`, bao gồm `soilDryRaw`/`soilWetRaw`), đẩy bản đồ chân xuống ESP32 qua `hardware/config`, đồng bộ lịch chuẩn hóa `{zone, hour, minute, daysMask, durationMin, enabled}` (`schedule/set`) và chế độ từng van (`zone/{1..6}/mode`).
  - Thao tác **Dừng tất cả (`15p`)**, áp dụng cài đặt van hoặc xóa van đều yêu cầu kéo trượt **Slide-to-Confirm** chống bấm nhầm.
- **8 màn hình đầy đủ:** *Trang chủ* (biểu đồ độ ẩm 24h trượt gần nhất), *Điều khiển van*, *Lịch tưới*, *Thời tiết (Open-Meteo, mưa mặc định `70%`)*, *Biểu đồ & Nhật ký (Lịch truy ngược 31 ngày trên EMQX Retained, hiển thị tối đa 7 ngày, phân biệt rõ/mờ ngày còn/mất dữ liệu, độ ẩm 1 giờ/lần `00h–23h`)*, *Chế độ Giả lập (kèm nút `+15p` test dừng khẩn cấp & dữ liệu mẫu 30 ngày)*, *Cài đặt*, *Cẩm nang chăm sóc*.

### 4.2. Firmware nhúng chuẩn công nghiệp (`firmware/`)
- **Lõi điều khiển thuần v2 C99 chuẩn MISRA-C:2012 & Ganssle Standard (`irrigation_ctrl.h` / `.c`):** Không cấp phát động, kiểm tra `NULL`/biên chặt chẽ (bao gồm toàn bộ biên `system/config`), **1 điểm `return` duy nhất** mỗi hàm, chống tràn `uint32_t millis()`, đã dọn sạch API cũ v1 (`irrigation_evaluate_auto_zone`) và trường/macro `night_guard` thừa; tích hợp thêm **lõi lịch sử telemetry 7 ngày** (`1.288 B` NVS, tích lũy giây mở van chính xác + phần dư ms, trung bình độ ẩm mỗi giờ, xuất JSON tĩnh `≤ 781 B`).
- **Adapter ESP32 (`esp32_firmware_sample.ino`):** Wi-Fi/MQTT non-blocking, **Captive Portal `EcoGrow-Setup` (`192.168.4.1`)** + giữ **`BOOT` (`GPIO 0`) 3 giây** lưu Wi-Fi & EMQX TLS (`8883`) vào NVS, nhận động chân GPIO (`hardware/config`), `zone/{1..6}/mode`, `zone/{1..6}/calibrate`, `emergency/stop`, tương thích ngược cả 2 định dạng `schedule/set`, buffer tĩnh `1536` bytes dùng chung, rút gọn **`30 → 8` wildcard MQTT subscriptions** (đạt trần `≤ 10` của EMQX Cloud Serverless), chuyển serializer sang `snprintf` giảm RAM tĩnh **ròng ~1.9 KB** dù đã thêm lịch sử 7 ngày, gửi `soilRaw` + `soil` (`null` khi chưa cắm cảm biến), Hardware Watchdog `8s`, NTP và hàng đợi log offline.
- **Sketch kiểm thử phần cứng 6 kênh (`esp32_hardware_test.ino`):** Đã sửa triệt để lỗi thiếu phần tử mảng `RELAY_PINS`/`SOIL_PINS`, hỗ trợ lệnh động `R1..R6 ON/OFF`, `SWEEP`, `ADC`.

### 4.3. Các cơ chế vận hành cốt lõi & Lưu ý kỹ thuật quan trọng

#### A. Thứ tự ưu tiên điều khiển 6 cấp (Priority Hierarchy)
1. **Dừng khẩn cấp `15` phút (`EMERGENCY_STOP` — Ưu tiên cao nhất):** Nút đỏ chữ trắng đếm ngược; bắt buộc **Slide-to-Confirm** cả khi kích hoạt lẫn khi hủy sớm. Đóng mọi van đang mở và **chặn mọi lệnh mở van** (bật tay, lịch, hàng đợi, cứu hạn `≤ 25%`). ESP32 tự đếm ngược offline bằng `millis()` (vẫn dừng kể cả khi mất Wi-Fi). Các lệnh đang tưới dở (`remaining_sec`) và lệnh chờ được giữ lại; khi hết giờ/hủy sớm hệ thống **kiểm tra lại điều kiện độ ẩm, mưa, trưa nắng** rồi mới chạy tiếp (vùng đủ ẩm tự hủy về `IDLE`, vùng đang `FAULT_LOCKED` giữ nguyên khóa).
2. **Khóa lỗi phần cứng / đường nước (`FAULT_LOCKED`):** ADC ngoài biên `< 100` hoặc `> 4000` (3 lần liên tiếp) hoặc $\Delta Moisture < 4\%$ lần thứ 2 liên tiếp → ngắt hết van, chờ người dùng kiểm tra & Reset lỗi.
3. **Cứu hạn khẩn cấp (`soil_pct ≤ 25%`):** Chỉ áp dụng cho vùng có cảm biến khi không bị Dừng khẩn cấp hay Khóa lỗi; **vượt qua khóa trưa nắng** để cứu rễ kịp thời.
4. **Khóa trưa nắng (`11:00–14:59` & `> 33°C`) và Phát hiện mưa phần mềm (`≥ 4%` khi van đóng):** Áp dụng cho vùng *Tự động thông minh* (`smartMode && hasSensor`).
5. **Tưới mồi `1/3` + *Rain Headroom* (`rainProb ≥ 70%` & đất `< minMoisture`):** Chờ ngấm `12p` → chờ mưa `60p` (đủ ẩm hủy `2/3`, mưa tụt `< 70%` xả sớm `2/3`, hết `60p` dừng ở `1/3` chống úng).
6. **Hàng đợi tuần tự 1 van/lúc + Trần cứng `MAX_VALVE_ON_TIME` (`30p`) + Watchdog `8s`.**

#### B. Cơ chế nhận diện giống cây 3 lớp (đồng nhất với dữ liệu thực trong code)
1. **Lớp 1 — CSDL nội bộ offline (tức thì):**
   - **16 giống cây chọn sẵn** (`PLANT_PRESETS`, chia thành `5` nhóm: thảm cỏ, rau sạch, hoa/cây cảnh, nội thất/mọng nước, cây ăn quả).
   - **18 nhóm quy tắc tự động** (`CUSTOM_PLANT_RULES`) gồm **206 từ khóa** (tên tiếng Việt không dấu, tiếng Anh & tên khoa học).
2. **Lớp 2 — Suy luận tiền tố thực vật Việt Nam:** Tên chưa có trong 206 từ khóa nhưng bắt đầu bằng `cỏ`, `rau`, `cải`, `lan`, `hoa`, `cây` sẽ được xếp vào nhóm gần đúng.
3. **Lớp 3 — Tra cứu Wikipedia Việt/Anh (`lookupPlantWikipedia`):**
   - Khi chưa khớp ở Lớp 1–2, Web gọi `vi.wikipedia.org` rồi fallback `en.wikipedia.org` (timeout `2.5s`, lấy kết quả đầu tiên `srlimit=1`), quét đoạn mở đầu bằng **7 nhóm từ khóa sinh học** để **quy về 1 trong 5 hồ sơ ẩm mẫu** (`SOIL_ARCHETYPES`: `18–48%`, `32–62%`, `42–72%`, `50–76%`, `55–82%`).
   - *Lưu ý trung thực:* Wikipedia **không** cung cấp bảng độ ẩm riêng biệt cho mọi loài trên thế giới; nếu gõ tên ngắn trùng nghĩa đời thường, giống lai địa phương chưa có bài, hoặc mất mạng/chậm `> 2.5s`, hệ thống tự về mặc định **Tiêu chuẩn sân vườn (`42%–72%`)** để người dùng chọn lại.

#### C. Đồng nhất ngưỡng ẩm & Khoảng chênh tối thiểu `≥ 10%`
- **Một nguồn dữ liệu duy nhất:** Khi chọn giống cây hoặc nhóm ẩm trong modal *Cài đặt van*, thanh trượt *Tự tưới / Tự ngắt* và nút *Thời lượng* được cập nhật ngay lập tức. Chỉnh tay sẽ gắn nhãn *Ngưỡng tùy chỉnh* kèm nút *Đặt lại theo cây*; bấm Áp dụng luôn lưu đúng giá trị hiển thị trên thanh trượt.
- **Chặn cứng khoảng chênh `< 10%`:** Cả Web (`MIN_MOISTURE_GAP_PCT = 10`, có thông báo nhắc) và ESP32 (`MIN_HYSTERESIS_GAP_PCT = 10U`, báo `INVALID_THRESHOLD_GAP` nếu sai) đều bắt buộc `maxMoisture - minMoisture ≥ 10%` — nhằm lọc nhiễu cảm biến điện dung (`±2–4%`) và tránh ngắt van sớm trước khi đạt điều kiện kiểm tra rò/nghẹt ống ($\Delta Moisture \ge 4\%$).

#### D. Hiệu chuẩn cảm biến độ ẩm đất 2 điểm theo từng van
- **Đo độc lập từng kênh cảm biến:**
  1. Giữ đầu dò khô ngoài không khí → **`Đo không khí (0%)`** (`dryRaw`).
  2. Nhúng đầu dò vào cốc nước **chỉ đến vạch trắng** (giữ khô phần linh kiện phía trên) → **`Đo cốc nước (100%)`** (`wetRaw`).
  3. Bấm **`Bỏ qua / Mặc định`** → chạy mốc chuẩn `3200 / 1200`.
- **Kiểm tra an toàn & lưu trữ:** Bắt buộc trong biên `100..4000` và **`dryRaw ≥ wetRaw + 300`** (`SOIL_CAL_MIN_SPAN_RAW = 300U`), lưu bền vào NVS (`zX_dry` / `zX_wet`), đồng bộ giữa Web và ESP32 qua `zone/{id}/calibrate`, `sensors.soilRaw`, `state.zones[].dryRaw/wetRaw` và `app/config`.

#### E. Lưu trữ lịch sử 3 tầng (31 ngày EMQX Retained + Lấy mẫu 1 giờ/lần + Lịch tối đa 7 ngày)
*(Tài liệu đặc tả chi tiết xem tại [telemetry_history_spec.md](telemetry_history_spec.md).)*
- **Khắc phục triệt để 5 lỗi của biểu đồ cũ:** (1) `24 điểm × 5s = 2 phút` giả danh `(24h)`, (2) sai số làm tròn `+20%` (`1/60 → +0.02p/s`), (3) thiếu `charts.usage.update()` làm biểu đồ cột đứng im ở `0`, (4) map sai `state.zones[idx]` và đếm ảo khi offline, (5) ESP32 đăng ký `30` topic vượt trần `10` của EMQX Cloud Serverless.
- **Kiến trúc 3 tầng không tốn database ngoài:**
  1. **ESP32 NVS (`ecogrow_hist`):** đệm **7 ngày** (`1.288` bytes nhị phân, ~30–40 lần ghi/ngày bảo vệ Flash), tích lũy **giây mở van chính xác** qua tràn `millis()` và chốt **độ ẩm trung bình mỗi giờ (`00h–23h`)**.
  2. **EMQX Cloud Serverless (`ecogrow/esp32/history/d/01..31`, Retained):** xoay vòng **31 ngày gần nhất** (`≤ 781` B/gói, tổng ~21–24 KB, chiếm `1,65%` hạn mức `2.000` bản tin Retained).
  3. **Web Dashboard PWA (`ecogrow_history_real_v1`):** cache `localStorage`, bộ chọn lịch tương tác **tối đa 7 ngày** (**ngày còn dữ liệu sáng rõ + chấm xanh**, **ngày mất dữ liệu mờ hơn**), click cột ngày trên biểu đồ tưới chuyển thẳng sang đường cong độ ẩm `00h–23h` tương ứng.

#### F. Các lưu ý vận hành & kỹ thuật nhanh (Tư liệu phản biện)
| Lưu ý | Giải thích kỹ thuật |
|---|---|
| **Nhiễu quanh mốc `45%` (vd tụt `44%`)** | Không gây bật/tắt van liên tục vì ngoài lịch hệ thống chỉ cứu hạn ở `≤ 25%`, cộng trung bình `5` mẫu ADC mỗi chu kỳ đọc. |
| **Giới hạn `6` van tối đa** | Khi ESP32 bật Wi-Fi, chỉ `ADC1` hoạt động ổn định và có đúng `6` chân (`GPIO 34, 35, 32, 33, 36, 39`). |
| **Van không có cảm biến** | Tự khóa về *Theo lịch*, trả `null` trên `sensors`, bỏ qua kiểm tra $\Delta Moisture$ và không báo lỗi giả. |
| **Hiệu chuẩn không ảnh hưởng dây khác** | Mỗi van có cặp `dryRaw`/`wetRaw` riêng trong NVS, xử lý sai lệch từng cảm biến và chiều dài dây. |
| **Giới hạn lịch sử 1 tháng không cần DB** | `31` slot Retained giữ tải Web `< 1s`; nếu nâng cấp lên lưu nhiều năm sẽ bổ sung xuất CSV hoặc database cloud (Supabase/InfluxDB). |

---

## 5. Sáu điểm đặc biệt tạo sự khác biệt (USP)

1. **Chi phí chỉ bằng 1/5–1/10 hệ thống thương mại:** Tận dụng vị trí bồn hoa/sân cỏ gần nhà với 1 trung tâm ESP32 cắm điện + cảm biến điện dung có dây + van 12V, bỏ hoàn toàn chi phí pin và node không dây ~800k–1.6M/chiếc.
2. **Offline-first thực thụ & An toàn đa lớp:** Mất Wi-Fi không gián đoạn tưới lẫn dừng khẩn cấp `15p`; kết hợp **Hysteresis $\ge 10\%$**, **Slide-to-Confirm**, giới hạn cứng `MAX_VALVE_ON_TIME` (`30p`), van thường đóng (NC) và Watchdog `8s`.
3. **Thuật toán tưới mồi `1/3` & *Rain Headroom*:** Giải bài toán dự báo mưa cao (`>= 70%`) nhưng đất đang khô — cứu cây không héo nếu dự báo sai, nhưng chừa khoảng trống đất chống úng rễ nếu mưa ập xuống sau đó.
4. **Cảm biến "ảo" & Hiệu chuẩn 2 điểm từng van:** Tự phát hiện mưa (độ ẩm tăng $\ge 4\%$ lúc van đóng), tự phát hiện tắc van/hết nước/vỡ ống qua ADC biên + $\Delta Moisture$ 2 nấc, và hiệu chuẩn 2 điểm (Không khí `0%` / Cốc nước `100%` / Bỏ qua mặc định `3200/1200`).
5. **Tùy biến phần cứng 0–6 van & Lịch sử 31 ngày không cần Database:** Thêm/bớt van, đổi chân Relay/ADC1 ngay trên Web (tự đồng bộ NVS), nhận diện cây 3 lớp (`16` preset + `206` từ khóa + Wikipedia), kèm **31 slot Retained EMQX** cho biểu đồ độ ẩm 1 giờ/lần & thời gian tưới chính xác từng giây với bộ chọn lịch tối đa 7 ngày (rõ/mờ).
6. **Chất lượng kỹ thuật nhúng & Bảo mật chuẩn sản phẩm:** Lõi C99 thuần v2 đạt **MISRA-C:2012** (1 điểm `return`, `0` warnings GCC nghiêm ngặt, tối ưu RAM/JSON & `8/10` wildcard MQTT), giao tiếp **EMQX Cloud TLS (`8883`/`8084`)**, cấp phát mạng qua **Captive Portal + NVS**.

---

## 6. Kết quả Kiểm thử & Thông số Định lượng (Tư liệu đưa lên Slide)

| Hạng mục kiểm thử | Công cụ / Môi trường | Kết quả thực tế đã xác thực |
|---|---|---|
| **Unit Test lõi điều khiển & lịch sử C99** | `gcc -std=c99 -Wall -Wextra -Werror -Wpedantic -Wconversion -Wshadow -Wstrict-prototypes -Wmissing-prototypes` | **`ALL MISRA-C v2 IRRIGATION TESTS PASSED (6 zones).`** — **`0` warnings / `0` errors** (bao gồm Emergency Stop `15p`, gap `≥ 10%`, bounds, calibration 2 điểm, `smartMode`/sensorless, **ring buffer 7 ngày, tích lũy giây qua tràn `millis()`, TB ẩm theo giờ, JSON tĩnh**) |
| **Kích thước lịch sử & Tối ưu RAM ESP32** | `sizeof` C99 + kiểm tra tĩnh `esp32_firmware_sample.ino` | **`days[7] = 1.288 B` NVS**, **`irrigation_history_t = 1.392 B` RAM**, JSON worst-case **`781 B`** (`<< 1.536 B`); dùng chung buffer TX/Portal **giảm ròng ~1,9 KB static RAM**; tối ưu **`30 → 8` subscriptions** |
| **Biên dịch Firmware ESP32 (mốc v2.1 trước tối ưu)** | `Arduino CLI 1.6.0` (ESP32 Core `3.3.8`, `PubSubClient 2.8.0`, `ArduinoJson 7.4.3`) | **`1.125.116` bytes Flash (`85%` / 1.31MB)**, **`62.584` bytes RAM (`19%` / 327KB)** *(khuyến nghị biên dịch lại với `PartitionScheme=min_spiffs` mở rộng APP lên `1.9MB`)* |
| **Nạp & chạy trên mạch thật** | `ESP32-D0WD-V3 (rev v3.1)`, cổng `COM3`, `115200` baud | Nạp thành công (`Hash verified`), kết nối Wi-Fi qua Captive Portal NVS & **EMQX Cloud TLS `8883`** thành công |
| **Triển khai Web PWA & Tối ưu CI** | Cloudflare Pages & Netlify (`HTTPS`), Service Worker `ecogrow-v39`, `netlify.toml ignore` | Bản **`v3.5.1`** (Web `v3.1.1` / SW `ecogrow-v39`) hoạt động trên PC, Tablet, Điện thoại (cài được App PWA qua `HTTPS`), đồng bộ đa thiết bị, lịch sử 31 ngày Retained (`6/10` subscriptions), nền bầu trời động 48 cảnh WMO & chuẩn Accessibility WCAG AA |
| **Thiết kế & Kiểm tra mạch PCB 4 lớp** | `KiCad 10.0.9` (`kicad-cli sch erc` / `pcb drc --schematic-parity --refill-zones`) | **ERC `0` lỗi · `0` cảnh báo**, **DRC `0` lỗi · `0` chưa kết nối · `0` lỗi parity** (`155` footprints · `745` đoạn mạch · `226` vias · `0` góc vuông 90° khu USB-C/CH340C); đã xuất đầy đủ Gerber ZIP, BOM JLCPCB, CPL & STEP 3D |

---

## 7. Tiến độ Công việc & Lộ trình Thương mại hóa

### Bảng tiến độ các hạng mục của dự án

| Trạng thái | Hạng mục công việc | Chi tiết đã / sẽ thực hiện |
|---|---|---|
| **Hoàn thành** | Khảo sát thị trường & chốt kiến trúc | Phân tích các dòng Tuya/RainPoint/LinkTap/Gardena, chọn kiến trúc 1 trung tâm ESP32 cắm điện + cảm biến điện dung có dây + Offline-first |
| **Hoàn thành** | Xây dựng Web Dashboard PWA (`v3.1.0`) | 8 màn hình Liquid Glass tối ưu responsive, Thời tiết OPPO/ColorOS + module nền bầu trời động 48 cảnh chuẩn WMO (`dashboard/weather-sky/`, `34` tỉnh/thành A–Z, tự cập nhật `15p`, biểu đồ đường đôi 7 ngày), nhận diện cây 3 lớp (`16` preset + `206` từ khóa + Wikipedia), cài App PWA (`ecogrow-v32`) |
| **Hoàn thành** | Lõi điều khiển thuần v2 MISRA-C:2012 | Dừng khẩn cấp `15p` offline, hàng đợi tuần tự 1 van/lúc, tưới mồi `1/3` + *Rain Headroom* (`>= 70%`), lỗi 2 tầng, khóa chênh `≥ 10%`, hiệu chuẩn 2 điểm từng van, pass GCC `0` warnings (`6 zones`) |
| **Hoàn thành** | Tích hợp Wi-Fi Captive Portal & EMQX TLS | Điểm phát `EcoGrow-Setup` (`192.168.4.1`) + nút `BOOT` `3s` lưu Wi-Fi & EMQX Cloud (`8883`/`8084`) vào NVS, Watchdog `8s` |
| **Hoàn thành** | Đồng bộ 0–6 van động & Hợp đồng MQTT | Đồng bộ 15 MQTT topic (gồm `schedule/set`, `zone/{id}/mode`, `zone/{id}/calibrate`, `emergency/stop`, `history/d/{01..31}`), gom `8/10` wildcard ESP32 & `6/10` Web |
| **Hoàn thành** | Lịch sử 31 ngày Retained, Thời tiết OPPO/ColorOS & phát hành `v3.0.0` | Đã gộp PR #4 vào `main`, gắn tag **`v3.0.0`** & deploy Cloudflare Pages & Netlify (`ecogrow-v31`): sửa 5 lỗi biểu đồ, lịch rõ/mờ tối đa 7 ngày, tối ưu RAM/JSON ESP32, làm mới Thời tiết OPPO/ColorOS & tối ưu 8 màn hình. |
| **Hoàn thành** | Nâng cấp bầu trời thời tiết động 48 cảnh WMO (`v3.1.0`) | Tách module độc lập `dashboard/weather-sky/` (WebP + CSS + Canvas 2D, không WebGL, chỉ thêm 2 dòng vào `index.html`), tích hợp `sunrise`/`sunset`, tách mã tuyết & mưa dông (sét rẽ nhánh), sửa ánh sáng chiều tà thực tế, chuyển demo sang `tools/weather-sky-demo.html` (chỉ test cục bộ, không deploy), dọn bản nháp cũ & nâng SW **`ecogrow-v32`**. |
| **Hoàn thành** | UI/UX, Accessibility, đếm ngược van nhanh & nhãn WMO (`v3.1.1`) | Cải thiện tương phản WCAG AA, focus trap bàn phím & hỗ trợ mobile UX, đồng bộ live đếm ngược + độ ẩm ở van nhanh Trang chủ, chuẩn hóa nhãn thời tiết tiếng Việt theo mã WMO Open-Meteo (`ecogrow-v39`). |
| **Hoàn thành** | Thiết kế mạch PCB 4 lớp `ESP32-PICO-V3` & bộ file sản xuất (`v3.5.0`) | Hoàn thiện schematic A2 + PCB 4 lớp `165 × 110 mm` (`hardware/pcb_4layer/`), tối ưu đi dây khu USB-C / `U_ESD` / `CH340C` (xóa sạch góc vuông 90° trên `Net-(U3-RXD)`), xuất Gerber ZIP, BOM JLCPCB, CPL, STEP 3D & ảnh 2D/3D; dọn bỏ thư mục 2 lớp cũ. |
| **Hoàn thành** | Thiết kế vỏ hộp kín treo tường ngoài trời (`v3.5.1`) | Vỏ hộp tham số hóa OpenSCAD (`hardware/enclosure/`, phủ bì `210.2 × 149.2 × 35.6 mm`, nắp đục kín 100%, gioăng liên tục 360° + vành chụp mưa `3.5 mm`, 4 lỗ ốc siết cáp `1× PG9` + `3× PG13.5` ở đáy, nẹp U + cầu buộc dây rút + 4 tai treo `M5`) kèm 3 file STL in 3D & ảnh render. |
| **Chưa làm** | Thi công lắp đặt phần cứng ngoài vườn | Đấu dây hoàn chỉnh Module Relay, Van điện từ 12V và Cảm biến độ ẩm đất vào hộp chống nước IP65 kèm ống bảo vệ HDPE & drip-loop |
| **Chưa làm** | Hiệu chuẩn thực địa & biên dịch nạp bản mới | Đo 2 mốc `dryRaw` / `wetRaw` trên cảm biến thật ngoài vườn, biên dịch (`PartitionScheme=min_spiffs`) & nạp firmware mới lên ESP32 (`COM3`), đánh giá dài ngày |
| **Chưa làm** *(Mở rộng)* | Thương mại hóa nhiều người dùng (Multi-tenant) | Định danh `Device ID` theo eFuse MAC + ghép nối mã QR + backend phân quyền EMQX ACL |

### Kiến trúc mở rộng thương mại nhiều người dùng (Multi-tenant IoT)
1. **Định danh thiết bị duy nhất (`Device ID` theo eFuse MAC):** Tách toàn bộ topic theo `ecogrow/<DeviceID>/#` thay cho một prefix cố định.
2. **Ghép nối qua mã QR & Quản lý đa thiết bị:** Quét mã QR trên hộp mạch để gắn `Device ID` vào tài khoản người dùng — 1 tài khoản điều khiển nhiều bộ tưới và đăng nhập trên mọi thiết bị đều tự nạp đúng vườn của mình.
3. **Đăng ký tự động & Phân quyền EMQX ACL:** Backend tự tạo tài khoản MQTT khi người dùng đăng ký và gán luật **ACL** cách ly hoàn toàn dữ liệu/quyền điều khiển van giữa các hộ gia đình.
