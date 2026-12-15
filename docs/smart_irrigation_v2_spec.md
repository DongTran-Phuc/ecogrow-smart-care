# Đặc tả & Ghi chú Thiết kế Tưới Thông Minh v2 — EcoGrow Smart Care

> **Mục đích tài liệu:** Ghi lại toàn bộ kiến trúc, logic điều khiển, ngưỡng an toàn, các quyết định đã thống nhất và những lưu ý kỹ thuật quan trọng trước khi triển khai code cho ESP32 và Web Dashboard. Tài liệu này là điểm tham chiếu chung cho cả người vận hành và AI khi mở lại dự án.

---

## 1. Bối cảnh phần cứng & Nguyên tắc hệ thống

- **Bộ điều khiển trung tâm:** 1 mạch ESP32 cấp nguồn trực tiếp (cắm điện cố định gần nhà), kết nối Wi-Fi để đồng bộ giờ (NTP), gọi API dự báo thời tiết và giao tiếp MQTT với Web Dashboard.
- **Thiết bị chấp hành & cảm biến (nối dây trực tiếp về trung tâm):**
  - 3 van điện từ 12V điều khiển qua relay (`GPIO 26`, `27`, `14`).
  - 3 cảm biến độ ẩm đất điện dung đọc qua ADC1 (`GPIO 34`, `35`, `32`).
  - **Không sử dụng:** cảm biến không dây rời, cảm biến lưu lượng vật lý, cảm biến mưa vật lý hay cảm biến ánh sáng vật lý.
- **Phạm vi tưới:** Khu vực bồn hoa và sân cỏ cố định.
- **Nguyên tắc Offline-first (Bắt buộc):**
  - Mọi lịch tưới, State Machine, logic đọc cảm biến, hàng đợi van và cơ chế an toàn (failsafe) phải chạy độc lập 100% trên ESP32.
  - Mất Wi-Fi hoặc mất kết nối MQTT/Internet **tuyệt đối không được làm gián đoạn** chu trình tưới tự động. ESP32 chỉ ghi nhận sự kiện mất mạng / lỗi vào hàng đợi log nội bộ và đồng bộ lên Web khi có kết nối trở lại.

---

## 2. Phân vai kiến trúc: ESP32 vs Web Dashboard

Hệ thống triển khai trên **cả hai phía** nhưng tách bạch trách nhiệm — ESP32 là **Single Source of Truth** cho thực thi và an toàn:

| Thành phần | Vai trò chính | Trách nhiệm cụ thể |
|---|---|---|
| **ESP32 (`firmware/`)** | Bộ não thực thi & An toàn (Offline-first) | - Chạy toàn bộ State Machine tưới thường & tưới mồi 2 giai đoạn.<br>- Quản lý hàng đợi van tuần tự (chỉ 1 van mở tại 1 thời điểm).<br>- Đọc ADC trung bình, kiểm tra lỗi phần cứng biên, tính $\Delta Moisture$ và phát hiện mưa.<br>- Tự gọi Open-Meteo API định kỳ (30–60 phút/lần), cache dữ liệu và tự fallback về logic thuần cảm biến đất khi mất Wi-Fi.<br>- Đồng bộ giờ thực tế qua NTP; lưu cấu hình, tham số và lịch tưới vào NVS (`Preferences`).<br>- Giữ an toàn cứng bằng `MAX_VALVE_ON_TIME` và Hardware Watchdog (`8s`). |
| **Web Dashboard (`dashboard/`)** | Cấu hình, Giám sát & Cảnh báo | - **Không** tự ra quyết định đóng/mở van từ xa khi đang chạy ESP32 thật (tránh phụ thuộc trình duyệt đang mở).<br>- Cho phép chỉnh ngưỡng ẩm, lịch tưới và toàn bộ tham số an toàn/thời tiết rồi đồng bộ xuống ESP32 qua MQTT.<br>- Hiển thị trực quan pha hiện tại của từng zone (*Tưới mồi 1/3*, *Đang chờ ngấm*, *Đang chờ mưa*, *Xả nốt 2/3*, *Khóa lỗi FAULT_LOCKED*...).<br>- Hiển thị cảnh báo lỗi, log mất mạng và cung cấp nút **Xác nhận / Reset lỗi**.<br>- Cập nhật **Simulation Mode** trên Web khớp State Machine mới để demo/test khi không cắm mạch. |

---

## 3. Logic điều khiển tưới chi tiết

### 3.1. Cơ chế kích hoạt & Hàng đợi tuần tự
- **Hàng đợi tuần tự (`Sequential Queue`):** Nếu nhiều zone đến lịch tưới hoặc đạt ngưỡng kích hoạt cùng lúc, ESP32 đưa vào hàng đợi và chỉ mở **từng van một** (1 van/lúc). Mục đích:
  1. Giữ áp lực nước ổn định để nước ra đều, tránh tụt áp gây báo lỗi $\Delta Moisture$ oan.
  2. Giảm tải tức thời cho nguồn 12V (chỉ nuôi 1 cuộn van tại một thời điểm).
- **Nguồn kích hoạt chính:** Chạy theo **Lịch hẹn giờ (Schedule)**.
- **Tưới chêm khẩn cấp:** Ngoài lịch hẹn, nếu cảm biến đất tụt xuống dưới ngưỡng khô nguy hiểm (`emergency_dry_pct`) thì tự động đưa zone vào hàng đợi tưới bổ sung để cứu cây.
- **Tự động bù thời lượng theo thời tiết nắng nóng/khô:**
  - Khi ESP32 gọi Open-Meteo API, lấy thêm nhiệt độ, độ ẩm không khí và/hoặc `et0_fao_evapotranspiration` (bốc thoát hơi nước chuẩn) trong cùng 1 request — **không cần lắp cảm biến ánh sáng vật lý**.
  - Nếu dự báo ngày nắng nóng / khô hanh, tự tăng thời lượng tưới định mức thêm khoảng `+15%` đến `+30%`, nhưng luôn bị chặn trần bởi `MAX_VALVE_ON_TIME` và ngưỡng dừng `max_moisture_pct`.

### 3.2. Phát hiện mưa bằng phần mềm (không cần cảm biến mưa vật lý)
- Khi **van đang ĐÓNG** và đã qua thời gian nước ngấm của lần tưới gần nhất (ví dụ `> 20 phút` sau khi đóng van), nếu giá trị độ ẩm đất **tự tăng liên tục** (ví dụ tăng $\ge 3\text{--}5\%$ trong vòng 15–30 phút):
  - Kết hợp thêm điều kiện xác suất mưa cao (nếu có mạng) hoặc mức tăng ổn định liên tục (khi offline).
  - Hệ thống xác nhận **đang/vừa có mưa** $\rightarrow$ tự động **bỏ qua lịch tưới** của chu kỳ hiện tại.

### 3.3. Hai nhánh thực thi khi đến giờ tưới (và đất đang cần tưới)

1. **Nhánh A — Tưới bình thường (không có dự báo mưa cao):**
   - Áp dụng khi `rain_prob < RAIN_PROB_THRESHOLD` (hoặc khi mất Wi-Fi không có dữ liệu dự báo mới).
   - Mở van chạy **100% thời lượng định mức** (đã cộng bù nắng nóng nếu có, vẫn dừng sớm nếu đạt `max_moisture_pct` hoặc chạm trần `MAX_VALVE_ON_TIME`).
   - Sau khi đóng van, chờ hết `INFILTRATION_DELAY` (mặc định 12 phút) rồi kiểm tra $\Delta Moisture \ge \text{MIN\_MOISTURE\_DELTA}$ để xác nhận nước thực sự đã ra tới vườn.

2. **Nhánh B — Tưới mồi 2 giai đoạn (CHỈ kích hoạt khi ĐỒNG THỜI `rain_prob >= RAIN_PROB_THRESHOLD` VÀ đất khô `< min_moisture_pct`):**
   - **Bước 1 (Tưới mồi 1/3):** Mở van **1/3 thời lượng định mức** (có sàn tối thiểu **2 phút** để nước đủ thấm tới đầu dò, tránh báo lỗi giả khi định mức ngắn). Ghi nhận mốc độ ẩm trước tưới `moisture_before`.
   - **Bước 2 — Mốc 1 (Kiểm tra sức khỏe hệ thống nước sau `INFILTRATION_DELAY` = 12 phút):**
     - Tính $\Delta Moisture = \text{moisture\_after\_infiltration} - \text{moisture\_before}$.
     - Nếu $\Delta Moisture < \text{MIN\_MOISTURE\_DELTA}$: Chuyển ngay sang **nhánh Xử lý lỗi** (Mục 4). **Tuyệt đối không xả tiếp 2/3.**
     - Nếu $\Delta Moisture \ge \text{MIN\_MOISTURE\_DELTA}$: Xác nhận van/bơm/ống/cảm biến bình thường $\rightarrow$ chuyển sang Mốc 2.
   - **Bước 3 — Mốc 2 (Chờ mưa tối đa `WAIT_RAIN_TIME` = 60 phút, áp dụng nguyên tắc *Rain Headroom*):**
     - Trong thời gian chờ 60 phút, hệ thống theo dõi song song độ ẩm đất và bản tin thời tiết định kỳ. Có 3 kết cục:
       1. **Độ ẩm đất tăng lên đạt ngưỡng đủ (`>= max_moisture_pct`):** Trời đã mưa thật $\rightarrow$ **Hủy 2/3 còn lại**, kết thúc chu trình.
       2. **`% dự báo mưa` hạ xuống dưới ngưỡng cài (`< RAIN_PROB_THRESHOLD`) khi API cập nhật lại**, trong khi đất vẫn chưa đủ ẩm: Hết nguy cơ mưa $\rightarrow$ **Xả sớm 2/3 còn lại** (không cần đợi hết 60 phút), kết thúc chu trình.
       3. **Hết đủ 60 phút mà `% dự báo mưa` VẪN cao (`>= RAIN_PROB_THRESHOLD`) và đất chưa đạt `max_moisture_pct`:** **Hủy 2/3 còn lại và dừng hẳn ở 1/3 đã tưới.**
          - *Lý do (Rain Headroom — chừa khoảng trống đón mưa):* Lượng nước mồi 1/3 đủ giữ cây an toàn trong điều kiện trời râm mát/ẩm cao mà vẫn chừa độ rỗng trong đất; nếu 1–2 giờ sau mưa mới đổ xuống thì cây **không bị úng rễ**. Nếu trời thực sự không mưa cả ngày, lần lịch tưới kế tiếp (hoặc ngưỡng khô khẩn cấp) sẽ tự động bù lại.

> **Điểm mở cần chốt lại trước khi viết code (tùy chọn bổ sung cho kết cục 3):**
> - **Phương án mặc định (khuyến nghị, an toàn chống úng nhất):** Hết 60 phút mà dự báo mưa vẫn cao $\rightarrow$ dừng hẳn ở 1/3.
> - **Phương án tùy chọn (nếu muốn thêm công tắc cấu hình):** Nếu sau 60 phút mà độ ẩm đất **vẫn dưới `min_moisture_pct`** (đất ban đầu quá kiệt), cho phép tưới thêm tối đa **1/3 nữa** (tổng tối đa 2/3) rồi dừng hẳn, vẫn giữ lại 1/3 khoảng trống đón mưa.

### 3.4. Sơ đồ State Machine tổng quan

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> QUEUED : Đến lịch / Khô khẩn cấp
    IDLE --> SKIPPED_RAIN : Phát hiện ẩm đất tự tăng khi van đóng
    SKIPPED_RAIN --> IDLE : Bỏ qua chu kỳ

    QUEUED --> SENSOR_ERR : ADC chạm biên (<100 hoặc >4000)
    QUEUED --> WATER_FULL : Mưa thấp hoặc Offline
    QUEUED --> WATER_PRIME : Dự báo mưa >= 60% VÀ Đất < min_moisture

    WATER_FULL --> CHECK_INFILTRATION : Hết 100% thời lượng (hoặc đạt max_moisture)
    WATER_PRIME --> CHECK_INFILTRATION : Hết 1/3 thời lượng (tối thiểu 2 phút)

    CHECK_INFILTRATION --> FAULT_CHECK : Đủ INFILTRATION_DELAY (12p) & delta < MIN_DELTA
    CHECK_INFILTRATION --> IDLE : Đủ delta (từ WATER_FULL)
    CHECK_INFILTRATION --> WAIT_RAIN : Đủ delta (từ WATER_PRIME)

    WAIT_RAIN --> IDLE : Ẩm >= max_moisture (Có mưa) -> Hủy 2/3
    WAIT_RAIN --> WATER_REMAIN : % mưa tụt < 60% -> Xả sớm 2/3
    WAIT_RAIN --> IDLE : Hết 60p & % mưa >= 60% -> Hủy 2/3 (chừa khoảng trống đón mưa)
    WATER_REMAIN --> IDLE : Hết 2/3 thời lượng (hoặc đạt max_moisture)

    FAULT_CHECK --> FAULT_RETRY_WAIT : Lỗi lần 1 -> Cảnh báo Warning, chờ 30p
    FAULT_RETRY_WAIT --> QUEUED : Hết 30p -> Tự thử lại lần 2
    FAULT_CHECK --> FAULT_LOCKED : Lỗi lần 2 liên tiếp -> Ngắt hết van, báo đỏ
    FAULT_LOCKED --> IDLE : Người dùng kiểm tra & bấm Reset trên Web
```

---

## 4. Cơ chế giám sát lỗi 2 tầng & Xử lý 2 nấc (thay cảm biến lưu lượng)

Thay cho cảm biến lưu lượng vật lý, hệ thống dùng kiểm tra điện áp ADC kết hợp biến thiên độ ẩm đất ($\Delta Moisture$):

1. **Tầng 1 — Kiểm tra phần cứng tức thời (Raw ADC biên):**
   - Nếu `raw_adc < ~100` hoặc `raw_adc > ~4000` (trên thang 12-bit `0..4095`) kéo dài liên tục $\rightarrow$ xác định **đứt dây, chập mạch hoặc tuột jack cảm biến**. Khóa không dựa vào giá trị lỗi đó để mở van và gửi cảnh báo lỗi phần cứng cảm biến.
2. **Tầng 2 — Kiểm tra phản hồi nước thực tế ($\Delta Moisture$ sau tưới):**
   - Áp dụng cho **cả tưới bình thường lẫn tưới mồi 1/3**.
   - Sau khi đóng van và chờ hết `INFILTRATION_DELAY` (12 phút), nếu độ ẩm đất không tăng tối thiểu `MIN_MOISTURE_DELTA` (`4%`):
     - Nghi ngờ: **hết nước cấp / bồn cạn, van điện từ kẹt không mở, tuột/vỡ đường ống, hoặc cảm biến bị tuột khỏi đất**.
     - Tuyệt đối không xả tiếp 2/3 (nếu đang ở nhánh tưới mồi).
3. **Cơ chế xử lý lỗi 2 nấc (chống vòng lặp mở van vô hạn và tránh báo oan do tụt áp tạm thời):**
   - **Lỗi lần 1:**
     - Dừng chu trình hiện tại, gửi cảnh báo mức **Warning** lên Web/App.
     - Chờ `FAULT_RETRY_DELAY` (**30 phút**) rồi tự động kích hoạt chạy thử lại 1 lần (đề phòng trường hợp bồn nước đang bơm lại hoặc nhà vừa mở vòi khác gây sụt áp tạm thời).
   - **Lỗi lần 2 liên tiếp (thử lại vẫn không tăng $\Delta Moisture$):**
     - Chuyển trạng thái sang **`FAULT_LOCKED`**.
     - **Ngắt toàn bộ van và khóa cứng tưới tự động** (tránh cháy cuộn van chạy khô hoặc làm ngập vườn nếu vỡ ống).
     - Gửi cảnh báo đỏ khẩn cấp lên Web/App yêu cầu người dùng kiểm tra thực tế và bấm **Reset lỗi** để hệ thống hoạt động trở lại.

---

## 5. Bảng tham số an toàn & cấu hình mặc định

Tất cả các tham số dưới đây cho phép chỉnh từ Web Dashboard, đồng bộ qua MQTT và lưu bền vững vào NVS của ESP32:

| Tham số | Giá trị mặc định | Phạm vi gợi ý | Ý nghĩa |
|---|---|---|---|
| `PRIMING_RATIO` | `1/3` (tối thiểu `2 phút`) | `1/4` – `1/2` | Tỷ lệ tưới mồi khi đồng thời dự báo mưa cao + đất khô |
| `RAIN_PROB_THRESHOLD` | `60%` | `40%` – `90%` | Ngưỡng % mưa kích hoạt tưới mồi 1/3 (và mốc xả sớm nếu tụt dưới) |
| `INFILTRATION_DELAY` | `12 phút` | `5` – `20 phút` | Thời gian chờ nước thấm xuống đầu dò trước khi đo $\Delta Moisture$ |
| `MIN_MOISTURE_DELTA` | `4%` | `2%` – `10%` | Mức tăng ẩm tối thiểu để xác nhận nước đã ra tới vườn |
| `WAIT_RAIN_TIME` | `60 phút` | `15` – `120 phút` | Thời gian chờ mưa tối đa sau tưới mồi 1/3 |
| `FAULT_RETRY_DELAY` | `30 phút` | `10` – `60 phút` | Thời gian chờ trước khi tự thử lại lần 2 sau lỗi lần 1 |
| `MAX_VALVE_ON_TIME` | `30 phút` | `5` – `60 phút` | Giới hạn cứng tổng thời gian mở van liên tục (bảo vệ phần cứng/chống ngập) |
| `WATCHDOG_TIMEOUT` | `8 giây` | Cứng trong firmware | Hardware Watchdog tự reset ESP32 và đóng tất cả van nếu tác vụ treo |
| `HYSTERESIS_GAP` | $\ge 5\%$ (VD: `< 38%` bật, `> 55%` tắt) | Tuỳ preset cây | Tách biệt ngưỡng bật và ngưỡng dừng để chống tưới lắt nhắt do nhiễu |
| `QUEUE_MODE` | Tuần tự (`1 van/lúc`) | Cứng hoặc cấu hình | Xếp hàng lần lượt các zone để giữ áp lực nước & an toàn nguồn 12V |

---

## 6. Các lưu ý kỹ thuật bắt buộc khi triển khai (Pitfalls)

1. **Chuyển bộ đếm nội bộ sang đơn vị giây (`duration_sec`):**
   - Code hiện tại (`irrigation_ctrl.h` / `irrigation_ctrl.c`) đang nhận tham số theo phút (`uint16_t duration_min`).
   - Khi chia `1/3` và `2/3` (ví dụ định mức 10 phút $\rightarrow$ 200 giây mồi + 400 giây còn lại), bắt buộc phải tính theo **giây** (`uint32_t duration_sec`) để không bị sai số làm tròn phút, trong khi vẫn hỗ trợ chống tràn `millis()` 32-bit.
2. **Loại bỏ Wi-Fi blocking để tương thích Hardware Watchdog:**
   - Trong `esp32_firmware_sample.ino`, hàm `ensure_network_connected()` hiện có vòng `while` chờ kết nối Wi-Fi tới **10 giây** (blocking).
   - Nếu bật Hardware Watchdog 8 giây, ESP32 sẽ bị **reset liên tục mỗi khi rớt Wi-Fi**. Cần viết lại kết nối Wi-Fi & gọi Open-Meteo theo kiểu **non-blocking** (hoặc tách task FreeRTOS riêng có feed Watchdog chuẩn, tách biệt hoàn toàn với task điều khiển van).
3. **Trường hợp mất điện + mất Wi-Fi cùng lúc khi khởi động lại:**
   - Bình thường khi có Wi-Fi, ESP32 sync NTP và đồng hồ nội bộ tự chạy chính xác kể cả khi rớt Wi-Fi sau đó.
   - Tuy nhiên nếu cúp điện rồi có điện lại trong lúc router/Wi-Fi chưa có mạng, ESP32 không có module RTC ngoài (DS3231) sẽ chưa biết giờ thực (`time_synced == false`). Khi đó phải tự fallback sang chế độ chỉ giám sát ngưỡng khô khẩn cấp (`emergency_dry_pct`) cho tới khi có Wi-Fi đồng bộ lại NTP.
4. **Lưu trữ bền vững (NVS) & Hàng đợi Log Offline:**
   - Lịch tưới (`schedules`), ngưỡng từng zone, tham số an toàn v2 và trạng thái `FAULT_LOCKED` phải lưu vào NVS (`Preferences`) để không bị mất sau khi reset hoặc mất điện.
   - Log mất mạng và sự kiện tưới/cảnh báo khi offline lưu trong ring-buffer (RAM/NVS) và tự đẩy lên MQTT khi kết nối lại.
5. **Tuân thủ chuẩn MISRA-C:2012 & Unit Test trên host:**
   - Phần logic thuần C (`firmware/include/irrigation_config.h`, `irrigation_ctrl.h`, `firmware/src/irrigation_ctrl.c`) không được cấp phát động (`malloc`), không phụ thuộc thư viện Arduino, phải biên dịch sạch với GCC và mở rộng bộ test trong `firmware/test/test_irrigation_ctrl.c` cho mọi nhánh của State Machine v2 (tưới thường, tưới mồi 1/3, xả sớm khi % mưa tụt, hết 60p dừng ở 1/3, lỗi 2 nấc, mất mạng).

---

## 7. Kế hoạch thay đổi tệp & Đề xuất MQTT Topics mở rộng (khi bắt đầu code)

### 7.1. Các tệp dự kiến cập nhật
- **Firmware ESP32:**
  - `firmware/include/irrigation_config.h`: bổ sung hằng số mặc định cho v2 (`INFILTRATION_DELAY`, `MIN_MOISTURE_DELTA`, `WAIT_RAIN_TIME`, `FAULT_RETRY_DELAY`, `MAX_VALVE_ON_TIME`, `RAIN_PROB_THRESHOLD`, ADC bounds...).
  - `firmware/include/irrigation_ctrl.h` & `firmware/src/irrigation_ctrl.c`: nâng cấp State Machine v2, timer theo giây, hàng đợi tuần tự, phát hiện mưa từ $\Delta Moisture$, kiểm tra lỗi 2 tầng & khóa lỗi 2 nấc.
  - `firmware/test/test_irrigation_ctrl.c`: bổ sung unit test GCC bao phủ toàn bộ State Machine và edge cases.
  - `firmware/esp32_firmware_sample.ino`: Wi-Fi/MQTT non-blocking, Hardware Watchdog 8s, NTP, HTTP client gọi Open-Meteo có cache, lưu NVS, hàng đợi log offline.
- **Web Dashboard:**
  - `dashboard/index.html`, `dashboard/styles.css`, `dashboard/app.js`: thêm phần cấu hình tham số v2, đồng bộ lịch & cấu hình qua MQTT, hiển thị pha tưới chi tiết của từng zone, bảng cảnh báo lỗi + nút **Reset lỗi**, cập nhật Simulation Mode khớp logic v2.
- **Tài liệu:**
  - `docs/architecture.md`: cập nhật sơ đồ luồng mới và bảng MQTT topics sau khi hoàn tất code.

### 7.2. Đề xuất MQTT Topics bổ sung (với `TOPIC_PREFIX = "ecogrow/esp32"`)

| Hướng truyền | Topic | Mục đích / Payload dự kiến |
|---|---|---|
| Web $\rightarrow$ ESP32 | `ecogrow/esp32/system/config` | Đồng bộ tham số v2 (`infiltrationDelayMin`, `waitRainMin`, `minMoistureDelta`, `rainProbThreshold`, `faultRetryMin`, `maxValveOnMin`, tọa độ thời tiết `lat`/`lon`) |
| Web $\rightarrow$ ESP32 | `ecogrow/esp32/schedule/set` | Đồng bộ toàn bộ lịch tưới của các zone để ESP32 lưu NVS và tự chạy offline |
| Web $\rightarrow$ ESP32 | `ecogrow/esp32/fault/reset` | Lệnh từ người dùng xác nhận đã kiểm tra thực tế và mở khóa `FAULT_LOCKED` (`{"zone": 1}` hoặc `{"all": true}`) |
| ESP32 $\rightarrow$ Web | `ecogrow/esp32/state` | Trạng thái chi tiết từng zone (pha đang chạy, thời gian còn lại, bộ đếm chờ ngấm/chờ mưa, số lần lỗi, trạng thái hàng đợi, đồng bộ NTP/Offline) |
| ESP32 $\rightarrow$ Web | `ecogrow/esp32/alert` | Sự kiện cảnh báo tức thời hoặc log đồng bộ lại sau khi mất mạng (lỗi ADC, lỗi lần 1 Warning, khóa `FAULT_LOCKED`, phát hiện mưa, mất mạng từ-đến) |
