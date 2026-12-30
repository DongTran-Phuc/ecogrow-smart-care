# Đặc tả Thuật toán & Cơ chế An toàn Tưới Thông Minh v2 — EcoGrow Smart Care

> **Mục đích tài liệu:** Đặc tả State Machine v2, thuật toán tưới mồi `1/3` (*Rain Headroom*), hiệu chuẩn 2 điểm, cơ chế phát hiện lỗi 2 tầng thay cảm biến lưu lượng và bảng tham số an toàn đồng nhất giữa [`irrigation_ctrl.c`](../firmware/src/irrigation_ctrl.c) và [`dashboard/js/11-simulation.js`](../dashboard/js/11-simulation.js).

---

## 1. Nguyên tắc thiết kế cốt lõi

1. **Hỗ trợ linh hoạt `0–6` vùng tưới (`IRRIGATION_ZONE_COUNT = 6U`):** tương ứng `6` kênh **ADC1** khả dụng khi bật Wi-Fi (`GPIO 34, 35, 32, 33, 36, 39`) + `10` chân Relay gán động từ Web.
2. **Van không gắn cảm biến (`hasSensor = false`):** ESP32 gửi `null` (không báo lỗi ADC giả), bỏ qua kiểm tra `ΔMoisture`, Web tự khóa van ở chế độ **Theo lịch cố định**.
3. **Offline-first & không phần cứng thừa:** Lịch, đọc ẩm, hàng đợi, failsafe chạy cục bộ trên ESP32; thay cảm biến mưa/ánh sáng/lưu lượng bằng **Open-Meteo API + biến thiên độ ẩm `ΔMoisture`**.

---

## 2. Thứ tự ưu tiên điều khiển (6 cấp)

1. **Dừng khẩn cấp `15p` (`EMERGENCY_STOP` — cao nhất):** Đóng ngay mọi van, chặn tay/lịch/hàng đợi/cứu hạn `≤ 25%`; ESP32 tự đếm ngược offline bằng `millis()`. Giữ nguyên lệnh đang tưới dở (`pending_remain = true`); khi hết giờ/hủy sớm sẽ **kiểm tra lại độ ẩm/mưa/trưa nắng** trước khi chạy tiếp.
2. **Khóa lỗi phần cứng / đường nước (`FAULT_LOCKED`):** ADC ngoài biên `< 100` hoặc `> 4000` (3 lần liên tiếp) hoặc `ΔMoisture < 4%` lần 2 liên tiếp. Giữ khóa ngay cả sau Dừng khẩn cấp, chỉ mở khi **Reset lỗi**.
3. **Cứu hạn khẩn cấp (`soil_pct ≤ emergencyDryPct`, mặc định `25%`):** Chỉ vùng có cảm biến khi không bị Dừng khẩn cấp / Khóa lỗi; **vượt qua khóa trưa nắng**.
4. **Khóa trưa nắng (`11:00–14:59` & `> 33°C`) & Phát hiện mưa phần mềm (`≥ 4%`):** Áp dụng cho vùng *Tự động thông minh* (`smartMode && hasSensor`).
5. **Tưới mồi `1/3` + *Rain Headroom* (`rainProb ≥ 70%` & `soil_pct < minMoisture`):** Chỉ vùng *Tự động thông minh*.
6. **Hàng đợi tuần tự `1` van/lúc + Trần cứng `MAX_VALVE_ON_TIME` (`30p`) + Watchdog `8s`.**

---

## 3. Logic điều khiển tưới v2 chi tiết

### 3.1. Hàng đợi tuần tự, chế độ van & khóa chênh `≥ 10%`
- **Hàng đợi tuần tự (`active_queue_zone`):** Chỉ mở **1 van tại 1 thời điểm** để giữ áp lực nước và bảo vệ nguồn 12V.
- **Tự động thông minh (`smartMode && hasSensor`):** bỏ qua nếu đủ ẩm/mưa, áp khóa trưa nắng, bù thời tiết (`+25%` khi `> 34°C`, `-30%` khi mát ẩm), tưới mồi `1/3`, kiểm tra `ΔMoisture` sau `12p`.
- **Theo lịch cố định (`!smartMode` hoặc `!hasSensor`):** mở đúng phút cài sẵn (trần `30p`), không tưới mồi `1/3`. Riêng van `!hasSensor` bỏ qua luôn ADC, phát hiện mưa, cứu hạn và `ΔMoisture`.
- **Khóa chênh tối thiểu `≥ 10%`:** Cả Web và ESP32 (`MIN_HYSTERESIS_GAP_PCT = 10U`) chặn cứng `maxMoisture - minMoisture < 10%` để lọc nhiễu cảm biến `±2–4%`.

### 3.2. Phát hiện mưa bằng phần mềm
Khi **van đang đóng** (có cảm biến) và đã qua `RAIN_DETECT_SETTLE_SEC = 1200s` (`20p`) sau lần tưới gần nhất, nếu độ ẩm tự tăng **`≥ 4%`** (`RAIN_DETECT_DELTA_PCT`), hệ thống đặt `rain_detected = true` để bỏ qua chu kỳ hiện tại (tự reset khi đất xuống `< minMoisture`).

### 3.3. Hai nhánh thực thi: Tưới thường vs Tưới mồi `1/3` (*Rain Headroom*)
- **Nhánh A — Tưới bình thường (`100%`):** Khi `rainProb < 70%`, mất mạng không có dự báo, hoặc van Theo lịch cố định.
- **Nhánh B — Tưới mồi 2 giai đoạn** *(khi Smart Auto đồng thời `rainProb ≥ 70%` VÀ `soil < minMoisture`)*:
  1. **Tưới mồi `1/3`** thời lượng (tối thiểu `120s` = `2` phút), lưu `moisture_before`.
  2. **Kiểm tra sau `12p` ngấm:** nếu `ΔMoisture < 4%` → chuyển ngay sang xử lý lỗi (tuyệt đối không xả `2/3`). Nếu đạt `≥ 4%` → vào `PHASE_WAIT_RAIN` tối đa **`60` phút**.
  3. **3 kết cục chờ mưa (`60p`):**
     - Độ ẩm đạt `≥ maxMoisture` → Mưa thật đã rơi → **Hủy `2/3`**.
     - `% mưa` tụt `< 70%` → Hết nguy cơ mưa → **Xả sớm `2/3`**.
     - Hết `60p` mà `% mưa` vẫn `≥ 70%` → **Dừng ở `1/3` (*Rain Headroom*)** tránh úng rễ.

### 3.4. Sơ đồ State Machine v2

```mermaid
stateDiagram-v2
    [*] --> IDLE
    state "EMERGENCY_STOP (15p, Ưu tiên #1)" as ESTOP
    IDLE --> ESTOP : Dừng tất cả (Slide-to-Confirm)
    ESTOP --> QUEUED : Hết 15p / Hủy sớm (kiểm tra lại điều kiện)

    IDLE --> QUEUED : Đến lịch / Khô khẩn cấp (<= 25%)
    IDLE --> SKIPPED_RAIN : Ẩm tự tăng >= 4% khi van đóng
    SKIPPED_RAIN --> IDLE : Bỏ qua chu kỳ

    QUEUED --> FAULT_LOCKED : ADC biên (<100 hoặc >4000) x3
    QUEUED --> WATER_FULL : Mưa < 70% / Offline / Theo lịch
    QUEUED --> WATER_PRIME : Smart Auto & mưa >= 70% & Đất < minMoisture

    WATER_FULL --> CHECK_INFILTRATION : Hết 100% (có cảm biến)
    WATER_FULL --> IDLE : Hết thời lượng (không cảm biến)
    WATER_PRIME --> CHECK_INFILTRATION : Hết 1/3 (tối thiểu 2p)

    CHECK_INFILTRATION --> FAULT_RETRY_WAIT : Hết 12p & delta < 4% (Lỗi 1 -> chờ 30p)
    CHECK_INFILTRATION --> FAULT_LOCKED : Lỗi lần 2 -> Ngắt toàn bộ van
    CHECK_INFILTRATION --> IDLE : Đạt delta >= 4% (từ WATER_FULL)
    CHECK_INFILTRATION --> WAIT_RAIN : Đạt delta >= 4% (từ WATER_PRIME)

    FAULT_RETRY_WAIT --> QUEUED : Hết 30p -> Tự thử lại lần 2
    FAULT_LOCKED --> IDLE : Người dùng Reset lỗi trên Web

    WAIT_RAIN --> IDLE : Ẩm >= maxMoisture -> Hủy 2/3
    WAIT_RAIN --> WATER_REMAIN : % mưa tụt < 70% -> Xả sớm 2/3
    WAIT_RAIN --> IDLE : Hết 60p & mưa >= 70% -> Dừng ở 1/3
    WATER_REMAIN --> IDLE : Hết 2/3 (hoặc đạt maxMoisture)
```

---

## 4. Hiệu chuẩn cảm biến 2 điểm & Giám sát lỗi 2 tầng

- **Công thức hiệu chuẩn tuyến tính theo từng van (lưu NVS `zX_dry` / `zX_wet`):**
  $$\text{moisture (\%)} = \text{clamp}_{0..100}\left(\frac{\text{dryRaw} - \text{rawAdc}}{\text{dryRaw} - \text{wetRaw}} \times 100\right)$$
  - Đo **Không khí (`0%`)** và **Cốc nước đến vạch trắng (`100%`)**, hoặc dùng mặc định `3200 / 1200`.
  - Bắt buộc trong biên `[100 .. 4000]` và **`dryRaw ≥ wetRaw + 300`** (`CAL_INVALID_RANGE` nếu sai).
- **Lỗi Tầng 1 (ADC tức thời):** `raw_adc < 100` hoặc `> 4000` `3` lần liên tiếp → khóa `FAULT_SENSOR_ADC_LOW` / `HIGH`. Chưa cắm cảm biến trả `null`.
- **Lỗi Tầng 2 (`ΔMoisture` 2 nấc):** Lần 1 cảnh báo vàng (`FAULT_NO_MOISTURE_RISE_WARN`), chờ `30p` thử lại. Lần 2 liên tiếp khóa cứng `FAULT_LOCKED` chờ người dùng **Reset lỗi**.

---

## 5. Bảng tham số an toàn v2 (`firmware/include/irrigation_config.h`)

| Tham số | Mặc định | Biên hợp lệ | Ý nghĩa |
| --- | :---: | :---: | --- |
| `DEFAULT_EMERGENCY_STOP_MIN` | **`15 phút`** | `1 – 120 phút` | Khóa dừng khẩn cấp toàn bộ van (offline-safe) |
| `DEFAULT_RAIN_PROB_THRESHOLD_PCT` | **`70%`** | `30% – 95%` | Ngưỡng mưa bật tưới mồi `1/3` & mốc xả sớm `2/3` |
| `DEFAULT_INFILTRATION_DELAY_MIN` | **`12 phút`** | `5 – 20 phút` | Thời gian chờ nước ngấm trước khi đo `ΔMoisture` |
| `DEFAULT_MIN_MOISTURE_DELTA_PCT` | **`4%`** | `1% – 20%` | Độ tăng ẩm tối thiểu xác nhận có nước ra vườn |
| `DEFAULT_WAIT_RAIN_TIME_MIN` | **`60 phút`** | `15 – 120 phút` | Thời gian chờ mưa tối đa sau tưới mồi `1/3` |
| `DEFAULT_FAULT_RETRY_DELAY_MIN` | **`30 phút`** | `5 – 60 phút` | Thời gian chờ trước khi tự thử lại lần 2 |
| `DEFAULT_MAX_VALVE_ON_MIN` | **`30 phút`** | `5 – 60 phút` | Giới hạn cứng mở van liên tục mỗi lần |
| `DEFAULT_EMERGENCY_DRY_PCT` | **`25%`** | `0%` hoặc `10% – 40%` | Ngưỡng cứu hạn khẩn cấp ngoài lịch |
| `MIN_HYSTERESIS_GAP_PCT` | **`10%`** | Cứng (Web + ESP32) | Khoảng chênh tối thiểu `max - min` |
| `SOIL_CAL_MIN_SPAN_RAW` | **`300` (ADC)** | Cứng (Web + ESP32) | Khoảng cách tối thiểu `dryRaw - wetRaw` |
| `WATCHDOG_TIMEOUT_SEC` | **`8 giây`** | Cứng | Hardware Watchdog tự reset & đóng van nếu treo |

- **Chi tiết kỹ thuật nhúng đã giải quyết:** timer theo giây `uint32_t` chống tràn `millis()` 32-bit (~49.7 ngày); mạng non-blocking hoàn toàn; buffer tĩnh `1.536 B`; 1 điểm `return`/hàm; fallback giữ an toàn & cứu hạn `≤ 25%` khi chưa kịp đồng bộ NTP.
