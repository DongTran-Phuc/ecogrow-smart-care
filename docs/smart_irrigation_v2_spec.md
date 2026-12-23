# Đặc tả Thuật toán & Cơ chế An toàn Tưới Thông Minh v2 — EcoGrow Smart Care

> **Mục đích tài liệu:** Đặc tả đầy đủ các trạng thái (State Machine v2), thuật toán tưới mồi `1/3` (*Rain Headroom*), cơ chế phát hiện lỗi 2 tầng thay cảm biến lưu lượng, xử lý van không cảm biến và bộ tham số an toàn đã hiện thực trong `irrigation_ctrl.c` và `app.js`.

---

## 1. Nguyên tắc thiết kế cốt lõi

1. **Hỗ trợ linh hoạt 0–6 vùng tưới (`IRRIGATION_ZONE_COUNT = 6U`):**
   - Tối đa `6` van tương ứng với `6` kênh **ADC1** khả dụng khi ESP32 bật Wi-Fi (`GPIO 34, 35, 32, 33, 36, 39`), kết hợp `10` chân Relay an toàn có thể gán động qua Web.
   - **Van không gắn cảm biến (`hasSensor = false`):** Khi người dùng thêm van chỉ điều khiển relay mà chưa lắp cảm biến đất, ESP32 gửi `null` ở kênh đó, bỏ qua kiểm tra ADC và Web tự khóa van về chế độ **Theo lịch cố định (`Scheduled`)** — không cho chuyển sang *Tự động thông minh* cho tới khi gắn cảm biến.
2. **Offline-first tuyệt đối:** Mọi lịch hẹn, đọc ẩm đất, hàng đợi van, đồng hồ đếm giây và failsafe an toàn đều chạy cục bộ trên ESP32; mất Wi-Fi/EMQX không làm gián đoạn chu trình tưới.
3. **Không dùng phần cứng thừa:** Thay thế cảm biến mưa vật lý, cảm biến ánh sáng và cảm biến lưu lượng bằng kết hợp **Open-Meteo API** + biến thiên độ ẩm đất **$\Delta Moisture$**.

---

## 2. Thứ tự ưu tiên điều khiển (6 cấp) & Dừng khẩn cấp 15 phút

Khi nhiều sự kiện xảy ra đồng thời, cả Web và ESP32 tuân thủ cùng thứ tự ưu tiên từ cao xuống thấp:

1. **Dừng khẩn cấp (`EMERGENCY_STOP` — mặc định `15` phút):** Ưu tiên cao nhất. Đóng ngay tất cả van đang mở, chặn mọi lệnh bật tay, lịch hẹn, hàng đợi và cả cứu hạn `≤ 25%`. ESP32 tự đếm ngược offline bằng `millis()` (chống tràn 32-bit); Web yêu cầu **Slide-to-Confirm** khi bật lẫn khi hủy sớm. Giữ nguyên lệnh đang tưới dở (`remaining_sec` trong `PHASE_QUEUED` với `pending_remain = true`) và hàng đợi chờ; khi hết 15 phút hoặc hủy sớm sẽ **kiểm tra lại điều kiện độ ẩm / mưa / trưa nắng** rồi mới chạy tiếp (vùng đã đủ ẩm `≥ maxMoisture` tự bỏ qua về `IDLE`).
2. **Khóa lỗi phần cứng / đường nước (`FAULT_LOCKED`):** ADC ngoài biên `< 100` hoặc `> 4000` (3 lần liên tiếp) hoặc $\Delta Moisture < 4\%$ sau lần thử lại thứ 2. Được giữ nguyên trạng thái khóa ngay cả sau khi hết Dừng khẩn cấp — chỉ mở khi người dùng **Reset lỗi**.
3. **Cứu hạn khẩn cấp (`soil_pct ≤ emergencyDryPct`, mặc định `25%`):** Chỉ chạy trên vùng có cảm biến khi không bị Dừng khẩn cấp hay Khóa lỗi; **vượt qua khóa trưa nắng** để cứu rễ kịp thời.
4. **Khóa trưa nắng (`11:00–14:59` & `> 33°C`) và Phát hiện mưa phần mềm (`≥ 4%`):** Áp dụng cho vùng **Tự động thông minh** (`smartMode && hasSensor`).
5. **Tưới mồi `1/3` + *Rain Headroom* (`rainProb ≥ 70%` & `soil_pct < minMoisture`):** Chỉ áp dụng cho vùng **Tự động thông minh**.
6. **Hàng đợi tuần tự 1 van/lúc + Trần cứng `MAX_VALVE_ON_TIME` (`30p`) + Watchdog `8s`.**

---

## 3. Logic điều khiển tưới v2 chi tiết

### 3.1. Hàng đợi tuần tự, `smartMode` & Van không cảm biến
- **Hàng đợi tuần tự (`Sequential Queue`):** Khi nhiều van cùng đến giờ tưới hoặc chạm ngưỡng khẩn cấp, ESP32 xếp hàng và chỉ mở **1 van tại một thời điểm** (`active_queue_zone`) để giữ ổn định áp lực ống nước và bảo vệ nguồn 12V.
- **Tự động thông minh (`smartMode = true`, bắt buộc `hasSensor = true`):** Bỏ qua nếu đủ ẩm/mưa, áp dụng khóa trưa nắng, bù trừ thời tiết (`+25%` khi `> 34°C`, `-30%` khi mát ẩm), tưới mồi `1/3`, và kiểm tra $\Delta Moisture$ sau `12p`.
- **Theo lịch cố định (`smartMode = false` hoặc `hasSensor = false`):** Mở đúng thời lượng cố định đã cài (chặn trần `max_valve_on_sec`), không bị khóa trưa nắng, không tưới mồi `1/3`. Riêng van **không cảm biến (`hasSensor = false`)** còn bỏ qua đọc ADC, bỏ qua phát hiện mưa, bỏ qua cứu hạn `≤ 25%` và bỏ qua kiểm tra $\Delta Moisture$ để chuyển thẳng về `PHASE_IDLE` khi đóng van (không báo lỗi giả).
- **Đồng nhất ngưỡng ẩm & khoảng chênh tối thiểu `≥ 10%`:** Thanh trượt *Tự tưới / Tự ngắt* trên Web là nguồn dữ liệu duy nhất (chọn giống cây hoặc nhóm ẩm tự đồng bộ lên thanh trượt). Cả Web và ESP32 (`MIN_HYSTERESIS_GAP_PCT = 10U`) **chặn cứng khoảng chênh `< 10%`** (lọc nhiễu cảm biến điện dung `±2–4%` và tránh van ngắt sớm trước khi đạt $\Delta Moisture \ge 4\%$).

### 3.2. Phát hiện mưa bằng phần mềm (không cần cảm biến mưa vật lý)
- Khi **van đang ĐÓNG** (vùng có cảm biến) và đã qua thời gian nước ngấm sau lần tưới gần nhất (`RAIN_DETECT_SETTLE_SEC = 1200s` = `20` phút), nếu độ ẩm đất **tự tăng $\ge 4\%$ (`RAIN_DETECT_DELTA_PCT = 4U`)**, hệ thống đánh dấu `rain_detected = true` và tự động bỏ qua chu kỳ tưới hiện tại (tự reset cờ khi độ ẩm rơi xuống `< minMoisture`).

### 3.3. Hai nhánh thực thi: Tưới thường vs Tưới mồi 1/3 (*Rain Headroom*)

1. **Nhánh A — Tưới bình thường (`100%` thời lượng):**
   - Áp dụng khi `rainProb < RAIN_PROB_THRESHOLD` (mặc định `< 70%`) hoặc khi mất mạng không có dự báo mới (hoặc van Theo lịch cố định).
   - Mở van đủ thời lượng đã hiệu chỉnh thời tiết, sau khi đóng van (nếu có cảm biến) chờ `INFILTRATION_DELAY` (`12` phút) để đo $\Delta Moisture$.
2. **Nhánh B — Tưới mồi 2 giai đoạn (CHỈ kích hoạt khi vùng Smart Auto ĐỒNG THỜI `rainProb >= 70%` VÀ đất `< minMoisture`):**
   - **Bước 1 — Tưới mồi `1/3`:** Mở van `1/3` thời lượng định mức (sàn tối thiểu `MIN_PRIMING_DURATION_SEC = 120s` = `2` phút để nước kịp thấm tới đầu dò), lưu mốc `moisture_before`.
   - **Bước 2 — Kiểm tra sức khỏe đường nước sau `12` phút ngấm:**
     - Nếu $\Delta Moisture = \text{moisture\_after} - \text{moisture\_before} < 4\%$ (`MIN_MOISTURE_DELTA`): chuyển ngay sang **Xử lý lỗi** — tuyệt đối không xả tiếp `2/3`.
     - Nếu $\Delta Moisture \ge 4\%$: chuyển sang trạng thái chờ mưa `PHASE_WAIT_RAIN` (tối đa `WAIT_RAIN_TIME = 60` phút).
   - **Bước 3 — Ba kết cục trong lúc chờ mưa (`60` phút):**
     1. **Độ ẩm tăng đạt `>= maxMoisture`:** Mưa thật đã rơi $\rightarrow$ **Hủy `2/3` còn lại**, kết thúc chu kỳ.
     2. **`% dự báo mưa` hạ xuống `< RAIN_PROB_THRESHOLD` (`< 70%`):** Hết nguy cơ mưa $\rightarrow$ **Xả sớm `2/3` còn lại**, kết thúc chu kỳ.
     3. **Hết đủ `60` phút mà `% mưa` vẫn `>= 70%`:** **Hủy `2/3` còn lại và dừng ở `1/3` (*Rain Headroom*)** để giữ khoảng trống đất đón mưa, tránh ngập úng rễ.

### 3.4. Sơ đồ State Machine v2

```mermaid
stateDiagram-v2
    [*] --> IDLE
    state "EMERGENCY_STOP (15p, Ưu tiên #1)" as ESTOP
    IDLE --> ESTOP : Bấm Dừng tất cả (Slide-to-Confirm)
    ESTOP --> QUEUED : Hết 15p / Hủy sớm (kiểm tra lại điều kiện)

    IDLE --> QUEUED : Đến lịch / Khô khẩn cấp (<= 25%)
    IDLE --> SKIPPED_RAIN : Ẩm tự tăng >= 4% khi van đóng
    SKIPPED_RAIN --> IDLE : Bỏ qua chu kỳ

    QUEUED --> FAULT_LOCKED : ADC chạm biên (<100 hoặc >4000) x3 lần
    QUEUED --> WATER_FULL : Dự báo mưa < 70% / Offline / Theo lịch
    QUEUED --> WATER_PRIME : Smart Auto & mưa >= 70% & Đất < minMoisture

    WATER_FULL --> CHECK_INFILTRATION : Hết 100% thời lượng (vùng có cảm biến)
    WATER_FULL --> IDLE : Hết thời lượng (van không cảm biến)
    WATER_PRIME --> CHECK_INFILTRATION : Hết 1/3 thời lượng (tối thiểu 2 phút)

    CHECK_INFILTRATION --> FAULT_RETRY_WAIT : Hết 12p & delta < 4% (Lỗi lần 1 -> chờ 30p)
    CHECK_INFILTRATION --> FAULT_LOCKED : Lỗi lần 2 liên tiếp -> Ngắt toàn bộ van
    CHECK_INFILTRATION --> IDLE : Đạt delta >= 4% (từ WATER_FULL)
    CHECK_INFILTRATION --> WAIT_RAIN : Đạt delta >= 4% (từ WATER_PRIME)

    FAULT_RETRY_WAIT --> QUEUED : Hết 30p -> Tự thử lại lần 2
    FAULT_LOCKED --> IDLE : Người dùng kiểm tra & Reset lỗi trên Web

    WAIT_RAIN --> IDLE : Ẩm >= maxMoisture (Có mưa) -> Hủy 2/3
    WAIT_RAIN --> WATER_REMAIN : % mưa tụt < 70% -> Xả sớm 2/3
    WAIT_RAIN --> IDLE : Hết 60p & % mưa >= 70% -> Dừng ở 1/3 (Rain Headroom)
    WATER_REMAIN --> IDLE : Hết 2/3 thời lượng (hoặc đạt maxMoisture)
```

---

## 4. Hiệu chuẩn cảm biến độ ẩm đất 2 điểm theo từng van

Vì mỗi cảm biến điện dung và chiều dài dây tín hiệu có sai số ADC khác nhau, hệ thống hỗ trợ hiệu chuẩn **2 điểm độc lập cho từng van** (lưu bền NVS `zX_dry` / `zX_wet`):

- **Công thức quy đổi tuyến tính (`irrigation_soil_raw_to_pct_cal`):**
  $$\text{moisture (\%)} = \text{clamp}_{0..100}\left(\frac{\text{dryRaw} - \text{rawAdc}}{\text{dryRaw} - \text{wetRaw}} \times 100\right)$$
- **Quy trình 2 bước trên Web (trong Cài đặt van):**
  1. **Đo không khí (`0%` — `dryRaw`):** Giữ đầu dò khô ngoài không khí → bấm *Đo không khí (0%)*.
  2. **Đo cốc nước (`100%` — `wetRaw`):** Nhúng đầu dò vào cốc nước **chỉ đến vạch trắng** (giữ khô phần linh kiện phía trên) → bấm *Đo cốc nước (100%)*.
  3. **Bỏ qua / Mặc định:** Nếu không hiệu chuẩn, hệ thống chạy mốc mặc định `SOIL_DRY_RAW = 3200` / `SOIL_WET_RAW = 1200`.
- **Ràng buộc an toàn:** Cả hai giá trị phải nằm trong `[100 .. 4000]` và thỏa mãn **`dryRaw ≥ wetRaw + 300`** (`SOIL_CAL_MIN_SPAN_RAW = 300U`). Nếu đo ngược hoặc khoảng cách quá hẹp, cả Web và ESP32 từ chối lưu và báo cảnh báo `CAL_INVALID_RANGE`.

---

## 5. Giám sát lỗi 2 tầng (thay cảm biến lưu lượng vật lý)

1. **Tầng 1 — Kiểm tra điện áp phần cứng ADC tức thời:**
   - Đọc mẫu `raw_adc` thang 12-bit (`0..4095`). Nếu ngoài dải hợp lệ (`< 100` hoặc `> 4000`) trong `3` lần đọc liên tiếp (`ADC_FAULT_CONSECUTIVE_LIMIT = 3U`) $\rightarrow$ khóa vùng với mã `FAULT_SENSOR_ADC_LOW` / `FAULT_SENSOR_ADC_HIGH`.
   - Khi chân ADC chưa cắm cảm biến lúc mới chạy thực tế, firmware đồng thời gửi `null` lên topic `sensors.soil` để Web hiển thị trạng thái *Chưa cắm cảm biến* thay vì số ngẫu nhiên.
2. **Tầng 2 — Phản hồi $\Delta Moisture$ 2 nấc chống báo oan:**
   - **Lỗi lần 1 (`FAULT_NO_MOISTURE_RISE_WARN`):** Cảnh báo vàng lên Web và chờ `FAULT_RETRY_DELAY = 30` phút rồi tự thử mở lại 1 lần (tránh khóa oan khi nhà vừa tụt áp tạm thời).
   - **Lỗi lần 2 liên tiếp (`FAULT_NO_MOISTURE_RISE_LOCKED`):** Chuyển ngay sang `FAULT_LOCKED`, ngắt cứng tất cả van để tránh cháy cuộn dây chạy khô hoặc ngập vườn do vỡ ống, chỉ mở lại khi người dùng bấm **Reset lỗi** (`fault/reset`).

---

## 6. Bảng tham số an toàn v2 (`irrigation_config.h`)

Toàn bộ tham số cấu hình động được kiểm tra biên chặt chẽ ở cả Web và `irrigation_set_sys_config()` trước khi lưu NVS:

| Tham số | Giá trị mặc định | Biên cấu hình | Ý nghĩa kỹ thuật |
|---|---|---|---|
| `DEFAULT_EMERGENCY_STOP_MIN` | **`15 phút`** | `1 – 120 phút` | Thời gian khóa cứng dừng khẩn cấp toàn bộ van (offline-safe) |
| `DEFAULT_RAIN_PROB_THRESHOLD_PCT` | **`70%`** | `30% – 95%` | Ngưỡng xác suất mưa kích hoạt tưới mồi `1/3` và mốc xả sớm `2/3` |
| `DEFAULT_INFILTRATION_DELAY_MIN` | **`12 phút`** | `5 – 20 phút` | Thời gian chờ nước ngấm trước khi đo $\Delta Moisture$ |
| `DEFAULT_MIN_MOISTURE_DELTA_PCT` | **`4%`** | `1% – 20%` | Độ tăng ẩm tối thiểu xác nhận nước đã ra vườn |
| `DEFAULT_WAIT_RAIN_TIME_MIN` | **`60 phút`** | `15 – 120 phút` | Thời gian chờ mưa tối đa sau khi tưới mồi `1/3` |
| `DEFAULT_FAULT_RETRY_DELAY_MIN` | **`30 phút`** | `5 – 60 phút` | Thời gian chờ trước khi tự thử lại lần 2 sau lỗi lần 1 |
| `DEFAULT_MAX_VALVE_ON_MIN` | **`30 phút`** | `5 – 60 phút` | Giới hạn cứng thời gian mở van liên tục mỗi lần |
| `DEFAULT_EMERGENCY_DRY_PCT` | **`25%`** | `0%` (tắt) hoặc `10% – 40%` | Ngưỡng đất quá kiệt tự kích hoạt tưới khẩn cấp ngoài lịch |
| `MIN_HYSTERESIS_GAP_PCT` | **`10%`** | Cứng (Web + ESP32) | Khoảng cách tối thiểu giữa `minMoisture` và `maxMoisture` chống nhiễu & báo lỗi giả |
| `SOIL_CAL_MIN_SPAN_RAW` | **`300` (ADC)** | Cứng (Web + ESP32) | Khoảng cách tối thiểu `dryRaw - wetRaw` khi hiệu chuẩn 2 điểm (mặc định `3200 / 1200`) |
| `WATCHDOG_TIMEOUT_SEC` | **`8 giây`** | Cứng trong firmware | Hardware Watchdog tự reset mạch và đóng van nếu vòng lặp treo |

---

## 7. Các điểm kỹ thuật nhúng đã giải quyết triệt để trong cài đặt

- **Timer theo giây (`uint32_t duration_sec`):** Quy đổi toàn bộ chu kỳ sang giây để chia chính xác `1/3` và `2/3` mà không sai số làm tròn phút, đồng thời an toàn trước tràn `millis()` 32-bit (~49.7 ngày).
- **Non-blocking Network + Watchdog 8s:** Hoàn toàn non-blocking ở cả Wi-Fi, Captive Portal, MQTT TLS và gọi HTTP Open-Meteo.
- **Tối ưu bộ nhớ stack & buffer cố định:** `MQTT_PAYLOAD_BUF_SIZE = 1536U`, bộ đệm nhận/gửi MQTT dùng `static` buffer tránh tràn stack ESP32; lõi C99 thuần v2 (1 điểm `return` duy nhất mỗi hàm, 0 macro/API thừa).
- **Fallback mất điện + mất Wi-Fi đồng thời:** Khi khởi động lại sau cúp điện mà chưa kịp có Wi-Fi đồng bộ NTP (`time_synced == false`), ESP32 tự giữ mạch ở trạng thái an toàn và giám sát ngưỡng khô khẩn cấp (`<= 25%`) cho tới khi nhận được giờ NTP.
