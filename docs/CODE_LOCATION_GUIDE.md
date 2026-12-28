# Hướng dẫn vị trí mã nguồn các kịch bản (EcoGrow Smart Care)

> **Lưu ý khi báo cáo:** Tài liệu này giúp tra nhanh đúng file và dòng code của từng phần kịch bản trên **Dashboard** (kèm tham chiếu sang firmware ESP32 để đối chiếu khi được hỏi).

---

## 1. Xác nhận phạm vi chỉnh sửa (ẩn "Kịch bản kiểm thử nhanh")

- **Chỉ sửa trên Dashboard (HTML + CSS)**, **KHÔNG sửa** `dashboard/app.js` và **KHÔNG sửa** bất kỳ file nào trong `firmware/` (code ESP32).
- Các thay đổi đã thực hiện:
  1. [dashboard/index.html](../dashboard/index.html#L549) — thêm `hidden aria-hidden="true"` vào thẻ `<div class="sim-test-actions" id="simTestActions">`.
  2. [dashboard/styles.css](../dashboard/styles.css#L2489-L2498) — đổi `display: flex;` thành `display: none !important;` trong rule `.sim-test-actions`.
- Lý do giữ nguyên markup các nút bên trong HTML: `app.js` (`renderMqttView()` dòng 7400–7403 và các listener dòng 8650–8736) vẫn tham chiếu `#simTestActions` và các ID nút (`#simDryBtn`, `#simPrimeRainBtn`, ...). Ẩn bằng `hidden` + `display: none !important;` đảm bảo khối này luôn ẩn kể cả khi bật/tắt công tắc giả lập (`simActions.hidden = !state.simMode`) mà **không gây lỗi runtime** hay ảnh hưởng logic khác.

---

## 2. Chuyển thời tiết & Hiệu ứng bầu trời

### a) Trong `dashboard/app.js`
| Chức năng | Hàm / Khối code | Vị trí dòng |
|---|---|---|
| Tạo danh sách chọn thành phố | `renderCitySelectOptions()` | [app.js:L1450](../dashboard/app.js#L1450) |
| Xử lý sự kiện đổi thành phố (`#citySelect`) | `document.getElementById('citySelect').addEventListener('change', ...)` | [app.js:L8500-L8509](../dashboard/app.js#L8500-L8509) |
| Kiểm tra chu kỳ tự làm mới thời tiết | `maybeRefreshWeather()` | [app.js:L4131](../dashboard/app.js#L4131) |
| Gọi API Open-Meteo lấy hiện tại / theo giờ / 7 ngày | `fetchWeather()` | [app.js:L4137-L4214](../dashboard/app.js#L4137-L4214) |
| Chuyển mã thời tiết WMO sang mô tả & icon | `weatherCodeToVi()` | [app.js:L3935](../dashboard/app.js#L3935) |
| Chuyển mã WMO sang class nền bầu trời (`sky-clear`, `sky-rain`, `sky-storm`, `sky-night`, ...) | `getWeatherSkyClass()` | [app.js:L3967](../dashboard/app.js#L3967) |
| Áp class bầu trời và gọi engine hiệu ứng | `applyWeatherSkyClass()` | [app.js:L3976](../dashboard/app.js#L3976) |
| Render toàn bộ màn hình Thời tiết (hero, theo giờ, biểu đồ 7 ngày, quyết định tưới) | `renderWeather()` | [app.js:L7178-L7329](../dashboard/app.js#L7178-L7329) |

### b) Engine hiệu ứng bầu trời: `dashboard/weather-sky/weather-sky.js`
| Thành phần | Tên | Vị trí dòng |
|---|---|---|
| Bảng 8 trạng thái thời tiết chuẩn WMO | `WEATHER_META` | [weather-sky.js:L4-L13](../dashboard/weather-sky/weather-sky.js#L4-L13) |
| Cấu hình 6 khung giờ (`morning`, `noon`, `afternoon`, `sunset`, `evening`, `midnight`) | `TIME_CFG` | [weather-sky.js:L24-L63](../dashboard/weather-sky/weather-sky.js#L24-L63) |
| Ánh xạ mã WMO → trạng thái bầu trời | `wmoToWeather()` | [weather-sky.js:L74-L85](../dashboard/weather-sky/weather-sky.js#L74-L85) |
| Xác định khung giờ dựa trên sunrise/sunset/isDay | `resolveTimePeriod()` | [weather-sky.js:L97-L122](../dashboard/weather-sky/weather-sky.js#L97-L122) |
| Cập nhật cảnh thời tiết động lên phần tử DOM | `update()` | [weather-sky.js:L782-L815](../dashboard/weather-sky/weather-sky.js#L782-L815) |

### c) Trang demo chuyển nhanh 48 cảnh (8 thời tiết × 6 khung giờ)
- File: [tools/weather-sky-demo.html](../tools/weather-sky-demo.html#L221-L250) (không deploy lên web, dùng trực tiếp `dashboard/weather-sky/weather-sky.css` & `weather-sky.js`).

---

## 3. Tra tên cây 3 tầng (3-Tier Plant Lookup)

Toàn bộ logic nằm trong `dashboard/app.js`:

### Dữ liệu nền
| Dữ liệu | Tên biến | Vị trí dòng |
|---|---|---|
| Danh sách cây mẫu dựng sẵn | `PLANT_PRESETS` | [app.js:L46](../dashboard/app.js#L46) |
| 5 nhóm ngưỡng độ ẩm chuẩn (hydro / moist / balanced / semi-dry / succulent) | `SOIL_ARCHETYPES` | [app.js:L250](../dashboard/app.js#L250) |
| Từ điển từ khóa cây trồng cục bộ | `CUSTOM_PLANT_RULES` | [app.js:L306](../dashboard/app.js#L306) |
| Hàm chuẩn hóa tiếng Việt bỏ dấu | `normalizeViText()` | [app.js:L2448](../dashboard/app.js#L2448) |

### Luồng nhận diện 3 tầng
| Tầng | Cơ chế | Hàm / Vị trí dòng |
|---|---|---|
| **Tầng 1** | Khớp chính xác hoặc cụm từ dài nhất trong từ điển cục bộ `CUSTOM_PLANT_RULES` (`confidence: 'high'`). | `recognizeCustomPlant()` — [app.js:L2473-L2525](../dashboard/app.js#L2473-L2525) |
| **Tầng 2** | Suy luận theo tiền tố & nhóm thực vật tiếng Việt (`co `, `rau `, `cai `, `lan `, `hoa `, `bong `, `xuong rong`, `sen da`, `cay `) → ánh xạ về `SOIL_ARCHETYPES`. | `recognizeCustomPlant()` — [app.js:L2527-L2628](../dashboard/app.js#L2527-L2628) |
| **Tầng 3** | Nếu kết quả cục bộ chưa đạt `confidence === 'high'`, tra cứu trực tuyến **Wikipedia tiếng Việt (`vi`) → tiếng Anh (`en`)** rồi phân loại theo từ khóa trong đoạn trích. | `recognizeCustomPlantAsync()` [L2770-L2777](../dashboard/app.js#L2770-L2777) → `lookupPlantWikipedia()` [L2758-L2768](../dashboard/app.js#L2758-L2768) → `fetchWikiSummaryByLang()` [L2735-L2756](../dashboard/app.js#L2735-L2756) → `classifyWikipediaExtract()` [L2630-L2733](../dashboard/app.js#L2630-L2733) |

### Nơi gọi trong giao diện
- **Modal cài đặt van**: [app.js:L6693](../dashboard/app.js#L6693), [L6707](../dashboard/app.js#L6707), [L6748](../dashboard/app.js#L6748), [L6783](../dashboard/app.js#L6783).
- **Modal lịch tưới tự động**: [app.js:L8311](../dashboard/app.js#L8311), [L8324](../dashboard/app.js#L8324), [L8337](../dashboard/app.js#L8337), [L8386](../dashboard/app.js#L8386), [L8408](../dashboard/app.js#L8408).

---

## 4. Kịch bản thời tiết & Logic tự chỉnh tưới (Smart Irrigation v2)

### a) Quy tắc tính hệ số tưới theo thời tiết (`dashboard/app.js`)
- Hàm trung tâm: `computeSmartAdjustment()` — [app.js:L3860-L3930](../dashboard/app.js#L3860-L3930)
  - **Mưa cao (`rainProb >= rainThreshold`) + có vùng đất khô**: hệ số `0.33` — tưới mồi 1/3 rồi chờ mưa (Rain Headroom).
  - **Mưa cao + đất đều đủ ẩm**: hệ số `0` — hoãn tưới.
  - **Trưa nắng gắt (11h–14h, > 33°C, `middayGuard`)**: tạm hoãn tưới để tránh sốc nhiệt (hàm phụ `isMiddayHeatBlocked()` ở [app.js:L5106](../dashboard/app.js#L5106)).
  - **Nắng nóng (> 34°C, `hotBoost`)**: hệ số `1.25` (+25% thời lượng).
  - **Trời mát & ẩm (< 22°C & ẩm KK > 80%, `coolReduce`)**: hệ số `0.7` (-30% thời lượng).
  - **Điều kiện bình thường**: hệ số `1.0` (100%).
- Thanh trượt & công tắc quy tắc trên giao diện: [app.js:L8511-L8530](../dashboard/app.js#L8511-L8530) (`#rainThreshSlider`, `#ruleSkipRain`, `#ruleHotBoost`, `#ruleCoolReduce`, `#ruleMiddayGuard`).

### b) Máy trạng thái tưới theo kịch bản mưa (State Machine v2 — mô phỏng trên Dashboard)
| Bước / Trạng thái | Hàm | Vị trí dòng |
|---|---|---|
| Kiểm tra điều kiện & đưa van vào hàng đợi `QUEUED` | `requestZoneCycleV2()` | [app.js:L5111-L5134](../dashboard/app.js#L5111-L5134) |
| Quyết định tưới mồi `WATER_PRIME` (1/3) hay tưới đủ `WATER_FULL` | `startZoneWateringFromQueueV2()` | [app.js:L5136-L5169](../dashboard/app.js#L5136-L5169) |
| Xử lý tiến trình: `CHECK_INFILTRATION` → kiểm tra ΔMoisture → chuyển `WAIT_RAIN` → hủy 2/3 nếu mưa thật / xả nốt `WATER_REMAIN` nếu % mưa tụt / dừng Rain Headroom nếu hết giờ chờ; xử lý `FAULT_RETRY_WAIT` → `FAULT_LOCKED` | `advanceZoneV2BySeconds()` | [app.js:L5171-L5311](../dashboard/app.js#L5171-L5311) |

### c) Tham chiếu Firmware ESP32 thực tế (CHỈ ĐỌC, KHÔNG SỬA)
- Lấy dự báo thời tiết Open-Meteo trên ESP32: `maybe_fetch_weather()` trong [firmware/esp32_firmware_sample.ino:L1862-L1905](../firmware/esp32_firmware_sample.ino#L1862-L1905).
- Máy trạng thái điều khiển tưới lõi (MISRA-C:2012) trong [firmware/src/irrigation_ctrl.c](../firmware/src/irrigation_ctrl.c):
  - `compute_weather_adjusted_sec()` — [dòng 126](../firmware/src/irrigation_ctrl.c#L126)
  - `step_check_infiltration()` — [dòng 315](../firmware/src/irrigation_ctrl.c#L315)
  - `step_wait_rain()` — [dòng 393](../firmware/src/irrigation_ctrl.c#L393)
