# Đặc tả Kiến trúc Lịch sử Độ ẩm & Thời gian tưới (31 ngày EMQX + Bộ chọn 7 ngày)

> **Tầm quan trọng:** Đây là một trong các thành phần cốt lõi của **EcoGrow Smart Care** — bảo đảm số liệu **Độ ẩm đất (1 giờ/lần)** và **Tổng thời gian tưới (giây thực tế, 0% sai số làm tròn)** không bị mất khi tắt trình duyệt, mất điện ESP32 hay rớt Wi-Fi, đồng thời **truy ngược được 1 tháng gần nhất** trên hạ tầng miễn phí **EMQX Cloud Serverless** mà không cần thuê database hoặc server riêng.

---

## 1. Bối cảnh: 5 lỗi nghiêm trọng ở phiên bản biểu đồ cũ đã khắc phục triệt để

Trước đợt nâng cấp trên nhánh `fix/charts-telemetry-sync`, cả 2 biểu đồ đều lấy/vẽ sai dữ liệu:

| # | Biểu đồ cũ | Lỗi thực tế phát hiện trong code | Cách khắc phục triệt để |
|---|---|---|---|
| **1** | **Độ ẩm đất `(24h)`** | ESP32 gửi `/sensors` mỗi `5s`, Web `push` thẳng vào mảng tối đa `24` phần tử → thực tế chỉ hiển thị **~2 phút gần nhất**, 12 điểm/phút bị trùng nhãn `HH:MM`. | Chuẩn hóa lấy mẫu **1 giờ/lần (`00h..23h`)** ngay tại ESP32 (tính **trung bình giờ** trước khi chốt ô giờ cũ). Trang chủ hiển thị **24h trượt gần nhất**; trang *Biểu đồ & Nhật ký* hiển thị đúng ngày được chọn (`spanGaps: false`). |
| **2** | **Độ ẩm đất & Tưới** | Chỉ lưu RAM trình duyệt (`liveMoistureHistory`, `liveWaterUsage`) → F5 hoặc mất mạng là **xóa trắng**, đóng web là mất hoàn toàn dữ liệu ESP32 tự tưới theo lịch. | Kiến trúc **3 tầng**: ESP32 NVS (đệm 7 ngày offline) → **EMQX Retained `31` slot** (`history/d/01..31`) → Web `localStorage` cache (`ecogrow_history_real_v1`). |
| **3** | **Thời gian tưới 7 ngày** | Cộng `Math.round((x + 1/60) * 100) / 100` mỗi giây → `1/60 ≈ 0.01667` bị làm tròn thành **`+0.02` phút/giây** (sai số **`+20%`**: 10 phút tưới bị đếm thành 12 phút), và **chưa bao giờ gọi `charts.usage.update()`** nên cột đứng im ở `0`. | ESP32 tích lũy bằng **số nguyên giây** + phần dư ms (`water_ms_rem`, chống tràn `millis()` 32-bit); Web tính `dtSec` thực tế từ `Date.now()`, chỉ hiển thị tạm trong `liveWaterInflightSec` (tự reset về `0` khi nhận bản tin authoritative từ ESP32) và gọi `charts.usage.update('none')`. |
| **4** | **Ánh xạ van & offline** | Handler `/sensors` map theo `state.zones[idx]` thay vì `id` (xóa Van 1 là gán nhầm dữ liệu sang van khác); `toggleValve()` & `mqttClient.on('close')` không chặn/reset nên vẫn cộng thời gian tưới ảo khi offline. | Map theo `state.zones.find((item) => item.id === idx + 1)` đồng nhất với `/state`; khóa mở van ảo khi offline và reset `z.isOpen = false`, `liveWaterInflightSec = 0` khi ngắt MQTT. |
| **5** | **Chế độ Giả lập & Subscription** | Giả lập dùng mảng cứng không bao giờ cập nhật; ESP32 gọi **`30` lệnh `s_mqtt.subscribe()`** (vượt trần **`10` topic/client** của EMQX Cloud Serverless). | Giả lập sinh `30` ngày dữ liệu (chừa `3` ngày trống để kiểm thử rõ/mờ) và cập nhật sống khi mở van/`+15p`; ESP32 gom còn **`8` wildcard subscriptions** (`8/10`), Web dùng **`6/10`**. |

---

## 2. Kiến trúc lưu trữ 3 tầng (31 ngày xoay vòng, không cần DB ngoài)

```mermaid
flowchart LR
    ESP["ESP32 DevKit V1<br/>Lõi C99 MISRA-C:2012<br/>(Tích lũy giây + TB giờ)"]
    NVS["Tầng 1: NVS Flash<br/>Namespace ecogrow_hist<br/>(7 ngày offline, 1.288 B)"]
    EMQX["Tầng 2: EMQX Serverless<br/>31 slot Retained<br/>history/d/01 .. history/d/31"]
    WEB["Tầng 3: Web Dashboard PWA<br/>Cache localStorage (31 ngày)<br/>Lịch hiển thị tối đa 7 ngày"]

    ESP <-->|"Ghi khi đóng van / đầu giờ<br/>(giảm mòn Flash)"| NVS
    ESP -->|"Publish Retained<br/>(tối đa 815 B JSON/ngày)"| EMQX
    EMQX -->|"Subscribe 1 wildcard<br/>history/d/+"| WEB
    WEB -->|"Lưu đệm cục bộ"| WEB
```

### Nguyên lý hoạt động
1. **ESP32 (Nguồn dữ liệu chuẩn — Single Source of Truth):**
   - Đồng bộ ngày/giờ cục bộ **UTC+7** từ **NTP** có sẵn (`configTime(...)` / `getLocalTime(...)`), **không cần gắn thêm mạch RTC**.
   - Nếu mới cấp nguồn chưa kịp đồng bộ NTP: thời gian tưới vẫn được cộng chính xác vào bộ đệm `pending_water_sec[]` và tự xả vào đúng ngày hôm nay ngay khi NTP sẵn sàng.
   - **Thời gian tưới:** tích lũy mỗi `1s` (và ngay khi có cạnh đóng/mở van `valve_edge`) với `uint32_t dt_ms` chống tràn `millis()` 32-bit; giữ phần lẻ mili-giây (`water_ms_rem`) → **0% sai số làm tròn**.
   - **Độ ẩm đất (1 giờ/lần):** lấy mẫu mỗi `5s` vào bộ cộng dồn giờ (`hour_soil_sum`, `hour_soil_cnt`). Ngay đầu giờ (hoặc nếu vùng trước đó `-1` nay có dữ liệu hợp lệ) ghi điểm khởi đầu; khi chuyển sang giờ mới, chốt **trung bình làm tròn của giờ vừa qua** rồi reset bộ cộng dồn.
2. **EMQX Cloud Serverless (31 slot Retained tự xoay vòng):**
   - Topic cố định theo ngày trong tháng: `ecogrow/esp32/history/d/01` … `ecogrow/esp32/history/d/31`.
   - Sang tháng sau, ngày `DD` mới tự ghi đè slot `d/DD` cũ → **không bao giờ rác topic hay phình dung lượng**.
   - Gói tin cũ hơn `31` ngày so với ngày hiện tại (ví dụ slot `d/31` của tháng trước trong tháng có 30 ngày) bị Web tự động lọc bỏ dựa trên trường `"d": "YYYY-MM-DD"`.
3. **Web Dashboard PWA (Cache + Bộ chọn lịch tối đa 7 ngày):**
   - Lưu đệm tối đa 31 ngày tại `localStorage` (`ecogrow_history_real_v1`), tự xóa sạch khi người dùng bấm **Đăng xuất** để không lộ dữ liệu giữa các tài khoản.
   - Luôn xử lý ngày theo **múi giờ cục bộ** (`formatDateKey` / `parseDateKey`), tuyệt đối không dùng `toISOString().slice(0,10)` (tránh lệch ngày ở Việt Nam UTC+7).

---

## 3. Hợp đồng JSON MQTT (`ecogrow/esp32/history/d/01..31`, `retain = true`)

```json
{
  "d": "2026-12-24",
  "w": 1260,
  "wz": [600, 420, 240, 0, 0, 0],
  "m": [
    [48, 47, 46, null, 45, 44, 66, 63, 60, 58, 55, 52, 49, 47, 46, 48, 50, 62, 60, 58, 56, 54, 52, 50],
    [55, 54, 54, 53, 52, 52, 70, 68, 66, 63, 60, 57, 55, 53, 52, 53, 55, 65, 63, 61, 59, 58, 57, 56],
    [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null]
  ]
}
```

- **`d`:** ngày theo giờ địa phương (`YYYY-MM-DD`).
- **`w`:** tổng thời gian mở van của toàn hệ thống trong ngày (đơn vị: **giây**).
- **`wz`:** mảng `6` phần tử — số giây mở van của từng vùng `Van 1 .. Van 6`.
- **`m`:** ma trận `6 × 24` — độ ẩm trung bình từng giờ `00h .. 23h` (`0..100` hoặc `null` nếu chưa gắn cảm biến / lỗi ADC / mất điện giờ đó).

---

## 4. Số đo bộ nhớ thực tế & Hạn mức EMQX Cloud Serverless

### A. Số đo thực tế trên lõi C99 (đã đo bằng `sizeof` & worst-case formatter)

| Thành phần | Kích thước thực đo | Ghi chú kỹ thuật |
|---|---:|---|
| `history_day_record_t` (1 ngày, 6 van × 24 giờ) | **`184` bytes** | Gồm `date_ymd`, `water_sec_total`, `water_sec_zone[6]`, `soil_hourly[6][24]`, `hour_sampled_mask`, `dirty_sync` |
| `days[7]` (lưu trong NVS `ecogrow_hist`) | **`1.288` bytes** | Chưa đến 7% phân vùng NVS mặc định (~20 KB) |
| `irrigation_history_t` (tổng RAM lõi lịch sử) | **`1.392` bytes** (~1.36 KB) | Đã được bù dư bằng tối ưu buffer tĩnh ở Captive Portal & MQTT TX |
| JSON 1 ngày — trường hợp nặng nhất (6×24 toàn `null`) | **`781` bytes** | Chỉ ~51% của `MQTT_PAYLOAD_BUF_SIZE` (`1.536` bytes) |
| JSON 1 ngày — tất cả giá trị `100` | **`665` bytes** | ~43% của `MQTT_PAYLOAD_BUF_SIZE` |
| Tổng 31 ngày trên EMQX | **~21 – 24 KB** | Tải về Web dưới 1 giây khi mở ứng dụng |

### B. Tần suất ghi Flash (bảo vệ tuổi thọ NVS)
- **KHÔNG ghi NVS mỗi 1s hay 5s.**
- Chỉ gọi `save_history_to_nvs()` khi:
  1. Một van vừa chuyển từ mở sang đóng (hoặc vừa xả xong giây chờ trước NTP) — khoảng 2–10 lần/ngày.
  2. Bước sang giờ mới (chốt trung bình giờ trước + ghi điểm đầu giờ mới) hoặc một vùng chuyển từ `-1` sang hợp lệ — khoảng 24–30 lần/ngày.
- Khi van đang mở, ESP32 chỉ đánh dấu publish tiến độ MQTT live **mỗi `60` giây** (`HISTORY_LIVE_PUBLISH_MS`) mà **không ghi Flash**.
- Tổng lượt ghi NVS: **~30–40 lần/ngày** (hoàn toàn an toàn cho hàng chục năm sử dụng với wear-leveling của NVS ESP32).

### C. Hạn mức EMQX Cloud Serverless

| Hạng mục EMQX Serverless | Giới hạn gói miễn phí | Mức sử dụng thực tế của EcoGrow |
|---|---|---|
| Số bản tin Retained tối đa | `2.000` bản tin | **`31` slot ngày + `2` cấu hình = `33` (`1,65%`)** |
| Kích thước tối đa 1 bản tin Retained | `1 MB` | **`≤ 781` bytes (`< 0,1%`)** |
| Thời hạn lưu Retained | **Vĩnh viễn (`Never`)** | Giữ xuyên suốt 31 ngày gần nhất |
| Số subscription tối đa / 1 client | **`10` topic** | **ESP32: `8/10`** *(đã gom từ `30`)* • **Web: `6/10`** |

---

## 5. Tối ưu Flash & RAM trên ESP32 (`esp32_firmware_sample.ino`)

Vì bản build ESP32 trước đó đã sử dụng khoảng **`85%` Flash (`1.125.116 / 1.310.720` bytes)** và **`19%` RAM (`62.584` bytes)**, bản cập nhật này chủ động tối ưu thêm:

1. **Dùng chung 1 buffer TX MQTT tĩnh (`s_mqtt_tx_buf[1536]`)** thay vì khai báo mảng cục bộ `payload[1536]` trong `publish_telemetry_and_state` và `payload[256]` trên stack của `flush_alert_queue` → **tiết kiệm `1.536` bytes static RAM + `256` bytes stack**.
2. **Dùng chung buffer Captive Portal (`s_portal_html_buf[8192]`, `s_portal_esc_a[288]`, `s_portal_esc_b[576]`)** giữa `handle_portal_root` và `handle_portal_save` (loại bỏ `body_buf[1024]` và 2 mảng escape trùng lặp) → **tiết kiệm `~1.798` bytes static RAM**.
   - **Tổng kết RAM tĩnh:** Giảm ~`3.334` bytes, thêm `1.392` bytes `s_history` → **vẫn giảm ròng ~`1.9 KB` static RAM**.
3. **Loại bỏ 3 bộ template `StaticJsonDocument` xuất JSON** (`flush_alert_queue`, `/sensors`, `/state`, `/status`) chuyển sang `snprintf` trực tiếp có kiểm tra biên; 2 chỗ deserialize (`mqtt_message_callback`, `maybe_fetch_weather`) dùng `JsonDocument` trên **ArduinoJson v7+** (tương thích ngược v6 qua `#if ARDUINOJSON_VERSION_MAJOR >= 7`).
4. **Rút gọn `30` lệnh `s_mqtt.subscribe()` xuống `8` wildcard** (`valve/+/set`, `zone/+/+` + 6 topic hệ thống) và phân tích topic một lần trong `mqtt_message_callback` (loại bỏ 30 lần `snprintf(expected_topic, ...)` mỗi gói tin đến).
5. **Chống publish trùng lặp trong `loop()`** bằng cờ `valve_edge`.
6. **Gợi ý phân vùng Flash nếu tiếp tục mở rộng tính năng:** Khi biên dịch bằng `arduino-cli` trên chip 4 MB Flash, có thể thêm `--fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs` để nâng vùng chứa Firmware APP từ **`1,31 MB`** lên **`1,9 MB`** (hạ mức chiếm Flash từ ~85% xuống ~58–60%).

---

## 6. Thiết kế UX Bộ chọn Lịch (tối đa 7 ngày, phân biệt rõ / mờ)

Trong màn hình **Biểu đồ & Nhật ký (`#view-analytics`)**:
- **Thanh công cụ lịch sử (`analytics-toolbar`):** hiển thị khoảng ngày đang xem, nút **`Chọn lịch`** mở popover lịch tháng, nút nhanh **`7 ngày gần nhất`**, và chú thích trực quan:
  - **Ngày có dữ liệu (`.cal-day.has-data`):** hiển thị rõ nét (`opacity: 1`, chữ đậm, nền xanh nhẹ + chấm tròn xanh `.cal-dot`).
  - **Ngày mất / chưa có dữ liệu (`.cal-day.no-data`):** hiển thị **mờ hơn rõ rệt (`opacity: 0.34`, không chấm)** để nhìn vào lịch biết ngay ngày nào còn truy về được.
  - **Ngày tương lai (`.cal-day.is-future`):** vô hiệu hóa (`opacity: 0.18`).
- **Quy tắc chọn khoảng ngày:** Click 1 chọn ngày bắt đầu → Click 2 chọn ngày kết thúc. Có thể xem **1 đến tối đa 7 ngày liên tiếp**; nếu chọn xa hơn 7 ngày, hệ thống tự kẹp đúng **7 ngày** và hiện thông báo toast nhắc.
- **Liên kết 2 biểu đồ:**
  - **Biểu đồ Tổng thời gian tưới (`#waterUsageChart`):** cột ngày có dữ liệu màu xanh đậm, cột ngày mất dữ liệu mờ hơn (tooltip hiện *"Chưa có / đã mất dữ liệu"*). Bấm vào bất kỳ cột ngày nào → biểu đồ **Độ ẩm đất 24h** bên cạnh lập tức chuyển sang đúng ngày đó.
  - **Biểu đồ Độ ẩm đất 24h (`#zonesMoistureChart`):** hiển thị dải **pill tối đa 7 ngày** ngay phía trên biểu đồ (rõ/mờ đồng bộ với lịch), trục X cố định `00h..23h` (`1 giờ / lần`), `spanGaps: false` để không nối bịa qua khoảng mất dữ liệu; ngày trống hiện thông báo gọn *"Không có dữ liệu độ ẩm cho ngày dd/mm/yyyy"*.
- **Trang chủ (`#overviewChart`):** hiển thị **24 giờ trượt gần nhất** (1 giờ/lần, ghép từ hôm qua + hôm nay).

---

## 7. Hạn chế đã biết & Hướng nâng cấp dài hạn

- **Giới hạn lưu ~1 tháng:** MQTT Retained không hỗ trợ truy vấn lọc theo khoảng thời gian phía server, nên mô hình 31 slot chỉ phù hợp tối ưu ở quy mô ~1 tháng (`~25–50 KB` khi mở app). Nếu về sau cần truy vấn 6 tháng – nhiều năm, có thể bổ sung xuất **CSV** hoặc đồng bộ thêm vào database time-series/cloud (Supabase / Firestore / InfluxDB).
- **Phụ thuộc deployment EMQX hiện tại:** Nếu xóa hoặc tạo cụm EMQX mới, dữ liệu Retained trên cụm cũ không tự chuyển sang; 7 ngày gần nhất vẫn tự đồng bộ lại từ NVS ESP32 khi mạch kết nối vào cụm mới.
