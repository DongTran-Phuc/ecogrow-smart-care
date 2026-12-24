# Nhật ký phiên bản (CHANGELOG) — EcoGrow Smart Care

Tài liệu này ghi lại các mốc phiên bản chính của dự án **EcoGrow Smart Care** bằng tiếng Việt, tương ứng với các **Git Tag** (`v1.0.0` → `v3.0.0`).

---

## `v3.0.0` — 2026-12-24 *(PR #4, đã gộp vào `main` & deploy Netlify — Dự án tạm dừng tại đây)*
**Chủ đề:** Làm mới giao diện thời tiết phong cách OPPO/ColorOS, tối ưu giao diện toàn diện 8 màn hình, lịch sử 31 ngày Retained & tối ưu ESP32.

- **Khắc phục triệt để 5 lỗi biểu đồ cũ:** (1) Đổi từ push `5s` (~2 phút) sang lấy mẫu **1 giờ/lần (`00h..23h`)**; (2) sửa sai số làm tròn `+20%` thời gian tưới (`1/60 → +0.02p/s`) bằng tích lũy giây nguyên + phần dư ms; (3) bổ sung cập nhật live `charts.usage.update('none')`; (4) sửa ánh xạ `/sensors` theo `id` thay vì chỉ số mảng và chặn đếm ảo khi offline; (5) hỗ trợ cập nhật sống ở chế độ Giả lập.
- **Lịch sử 3 tầng không cần database ngoài ([docs/telemetry_history_spec.md](docs/telemetry_history_spec.md)):**
  - **ESP32 NVS (`ecogrow_hist`):** đệm 7 ngày (`1.288 B`), chống tràn `millis()`, chỉ ghi khi đóng van hoặc sang giờ mới để bảo vệ Flash.
  - **EMQX Cloud Serverless (`history/d/01..31`, Retained):** xoay vòng 31 ngày gần nhất (`≤ 781 B/gói`, tổng ~21–24 KB).
  - **Web Dashboard (`ecogrow-v26`):** cache `localStorage`, bộ chọn lịch tương tác **tối đa 7 ngày** (**ngày còn dữ liệu sáng rõ + chấm xanh**, **ngày mất dữ liệu mờ hơn**), liên kết 2 chiều giữa cột ngày và đường cong độ ẩm `00h–23h`, trang chủ hiển thị 24h trượt gần nhất.
- **Tối ưu RAM, Flash & hạn mức EMQX trên ESP32:** Gom **`30 → 8` wildcard MQTT subscriptions** (dưới trần `10` của EMQX Serverless), dùng chung buffer TX/Captive Portal (giảm ròng ~`1.9 KB` static RAM dù thêm `1.392 B` `s_history`), loại bỏ `StaticJsonDocument` ở các luồng xuất JSON (`snprintf`) và hỗ trợ `JsonDocument` cho ArduinoJson v7+.
- **Chuẩn hóa lịch tưới & thông báo gọn chống che màn hình:** Tự động tạo lịch tưới mặc định hiển thị rõ trong **Lịch tưới** khi vào Chế độ Giả lập (`4` lịch cho `3` van mẫu), khi **Đặt lại mặc định** và khi thêm bất kỳ van mới nào (giờ lệch nhau mỗi `15p`); bỏ cơ chế tự chạy ngầm `defaultTime` để `state.schedules` là nguồn sự thật duy nhất (kèm chặn lỗi `null` cho van không cảm biến). Nâng cấp `showToast()` theo phong cách **Liquid Glass**: giới hạn tối đa `1` pill gọn ở mép trên trên điện thoại (`≤ 860px`) / `2` thẻ góc dưới phải trên máy tính, tự gộp trùng lặp (`×N`), phân màu trạng thái và chạm/vuốt lên để đóng ngay.
- **Topbar 1 dòng trên laptop & thời tiết 34 tỉnh/thành (A–Z):** Giữ `#pageTitle` luôn nằm gọn trên 1 dòng ở mọi độ rộng laptop/desktop (`861px–1920px`) kèm thu gọn dần nút trên thanh tiêu đề và tooltip khi rút gọn; mở rộng dự báo thời tiết đủ **34 tỉnh/thành phố Việt Nam** (theo Nghị quyết 202/2025/QH15), sắp xếp tự động A–Z theo VI/EN, tự chuyển mã cũ `dalat → lamdong` và chống ghi đè kết quả fetch cũ.
- **Tách 2 tab trong cửa sổ Cài đặt van:** Chia modal thành **Cây trồng & Ngưỡng ẩm** và **Phần cứng & Hiệu chuẩn** (đưa khối hiệu chuẩn 2 điểm ngay dưới chân cảm biến `ADC1`, không cần cuộn trên laptop, ghi chú lưu trực tiếp NVS ESP32, tách hàng 2 nút đo chính trên laptop và giữ dạng xếp dọc gọn đẹp trên điện thoại).
- **Giao diện Thời tiết phong cách OPPO / ColorOS (`ecogrow-v27`):** Thiết kế lại `#smartBanner` (widget gọn có dải 6 giờ) và tab **Thời tiết** với nền bầu trời đổi sắc theo thời tiết/ngày–đêm, số nhiệt độ lớn + `Min° / Max°`, dải dự báo **12 giờ** cuộn ngang, thẻ dự báo **7 ngày** chuyển đổi giữa **Biểu đồ đường đôi mượt SVG (`Max`/`Min`)** và **Danh sách thanh dải nhiệt**, kèm 3 thẻ chỉ số kính mờ (Mưa, Gió, Độ ẩm KK).
- **Tối ưu giao diện toàn diện 8 màn hình & quy tắc UI (`ecogrow-v28`):** Rà soát và xử lý triệt để các lỗi cắt chữ, tràn ngang, rớt dòng lẻ và khoảng trống lệch cột trên cả điện thoại (`360px`/`390px`) lẫn laptop (`1280px`): topbar mobile dùng tiêu đề ngắn `nav.*` qua `updatePageTitle()` + nút icon `32px`; `#bannerMultiplierBadge` chuyển xuống hàng riêng; dải giờ thời tiết hiển thị đúng số nguyên ô (`5`/`8`/`12` ô, ẩn dòng % mưa rỗng), dự báo ngày `4`/`7` cột; segmented control lưới 3 cột bằng nhau; bảng nhật ký & cẩm nang chuyển thành thẻ xếp chồng trên mobile; sửa tràn `.log-controls`, lỗi ẩn chữ nút *Đặt lại* và cân bằng lưới 2 cột trang **Cài đặt**; đồng thời bổ sung [`dashboard/AGENTS.md`](dashboard/AGENTS.md) làm bộ quy tắc giao diện tự động áp dụng.
- **Tinh chỉnh xác nhận xóa van & Thời tiết (`ecogrow-v29`):** Chuyển hộp thoại trượt *Xóa van* sang tông **đỏ cảnh báo** (`dangerSlide: true` + `is-danger-modal`: icon, viền thanh trượt, nút kéo và chữ shimmer đỏ ở cả Light/Dark); bỏ chế độ **Danh sách** trong tab Thời tiết (chỉ giữ biểu đồ đường đôi 7 ngày rõ ràng hơn); bỏ nút tải lại thủ công và bật **tự động cập nhật thời tiết mỗi 15 phút**, khi mở tab Thời tiết/Tổng quan, khi quay lại tab hoặc khi có mạng trở lại (giữ mốc giờ cập nhật hiện cả trên điện thoại).
- **Widget thời tiết Trang chủ màn hình rộng & dọn code thừa (`ecogrow-v30`):** Xóa mốc đồng hồ đứng im `#weatherLastSync` ở góc tab Thời tiết; mở rộng `#smartBanner` trên Trang chủ cho màn hình rộng (bổ sung 3 thẻ chỉ số kính mờ **Tỉ lệ mưa / Gió / Độ ẩm KK** ở giữa từ `≥ 900px` và dải giờ thích ứng **`12` giờ trên laptop / `8` giờ trên tablet / `6` giờ trên điện thoại** kèm hiển thị `%` mưa khi có giờ `≥ 20%`); dọn sạch toàn bộ CSS/JS/i18n cũ không còn dùng (`weather-now-*`, `forecast-*`, `oppo-sync-text`, `formatForecastDateLabel`, các khóa i18n thừa).
- **Căn chỉnh nút điều hướng & chốt bản phát hành (`ecogrow-v31`):** Sửa lỗi lệch phải biểu tượng menu `#mobileMenuBtn` trên điện thoại (bỏ padding mặc định của `<button>` trong `.icon-btn` và chuẩn hóa SVG `18×18`); căn chính giữa nút thu gọn/mở rộng thanh bên `#sidebarCollapseBtn` theo tâm logo `.brand-logo` (`top: calc(1.5rem + 6px)`, vòng tròn `26×26`, path SVG đối xứng `x = 4.25..7.75`); gộp PR #4 vào `main`, gắn tag `v3.0.0` và deploy bản chính thức lên Netlify.
- **Tài liệu & kiểm thử:** Thêm `docs/telemetry_history_spec.md`, cập nhật báo cáo & hướng dẫn vận hành; bổ sung 4 bộ Unit Test GCC C99 cho lịch sử (`0` warning, `0` error).

---

## `v2.2.0` — 2026-12-23 *(PR #2 `d0fe9eb`, PR #3 `80051d1`, `e23636b`)*
**Chủ đề:** Dừng khẩn cấp 15 phút offline, hiệu chuẩn cảm biến 2 điểm, khóa chênh ngưỡng ≥ 10%, sơ đồ đấu nối & giao diện tối giản trắng/đen.

- **An toàn & Dừng khẩn cấp (`emergency/stop`):** Thêm nút *Dừng tất cả* `15` phút ưu tiên cao nhất, bắt buộc trượt `Slide-to-Confirm` khi bật và khi hủy sớm; khóa mọi lệnh mở van (kể cả bật tay/cứu hạn `≤ 25%`). ESP32 tự đếm ngược offline bằng `millis()` và kiểm tra lại độ ẩm/mưa/trưa nắng trước khi chạy tiếp hàng đợi; thêm nút tua `+15p` trong chế độ Giả lập.
- **Hiệu chuẩn cảm biến độ ẩm 2 điểm (`zone/{1..6}/calibrate`):** Cho phép đo riêng từng van (*Không khí 0%*, *Cốc nước 100%* đến vạch trắng, hoặc *Bỏ qua/Mặc định* `3200 / 1200`), kiểm tra biên `100..4000` và `dryRaw - wetRaw ≥ 300`, lưu bền vào NVS (`zX_dry` / `zX_wet`).
- **Đồng nhất ngưỡng ẩm & khóa chênh `≥ 10%`:** Đồng bộ trực tiếp giống cây / preset với thanh trượt *Tự tưới / Tự ngắt* và thời lượng tưới; cả Web và ESP32 đều chặn cứng khoảng chênh `< 10%` (`MIN_HYSTERESIS_GAP_PCT = 10U`).
- **Đồng bộ 14 kênh MQTT & dọn sạch lõi v2:** Bổ sung `zone/{1..6}/mode`, chuẩn hóa `schedule/set` (tương thích ngược định dạng cũ), nâng buffer MQTT lên `1536U`, dọn API v1 (`irrigation_evaluate_auto_zone`) và `night_guard` thừa, sửa sketch kiểm thử phần cứng đủ `6` kênh.
- **Giao diện Dashboard & PWA (`ecogrow-v25`):** Đổi nền trang sang trắng tinh `#ffffff` (Sáng) / đen tinh `#000000` (Tối) giữ nguyên hiệu ứng `Liquid Glass`, căn giữa thanh bên thu gọn, bỏ thẻ ESP dư, dọn hàm JS / key i18n / CSS thừa.
- **Tài liệu & phần cứng:** Thêm sơ đồ đấu nối thực tế [hardware/pinout.md](hardware/pinout.md), đồng bộ toàn bộ tài liệu và sửa lỗi cú pháp Mermaid (bọc ngoặc kép cho nhãn cạnh có ngoặc đơn) trong [docs/PRODUCT_REPORT.md](docs/PRODUCT_REPORT.md) và [docs/WORKFLOW_GUIDE.md](docs/WORKFLOW_GUIDE.md).

---

## `v2.1.0` — 2026-12-15 *(commit `ac192cc`)*
**Chủ đề:** Wi-Fi Captive Portal + NVS, đăng nhập EMQX TLS, 0–6 van động đồng bộ GPIO & UX di động.

- **Cấu hình mạng không cần sửa code:** Thêm chế độ **Wi-Fi Captive Portal** (`EcoGrow-Setup` / `http://192.168.4.1`) chạy non-blocking, giữ nút `BOOT` (`GPIO 0`) 3 giây để đổi mạng; lưu Wi-Fi và thông số EMQX Cloud TLS (`8883`) vào NVS (`ecogrow_wifi`, `ecogrow_mqtt`), không hardcode mật khẩu trong repo.
- **Đăng nhập EMQX & bảo mật:** Tách riêng trang đăng nhập MQTT ở màn hình đầu tiên (mặc định Chế độ Thực tế, kèm nút *Dùng thử Chế độ Giả lập* và nút *Đăng xuất*).
- **Quản lý linh hoạt 0–6 van động:** Thêm/đổi tên/xóa van, chọn động chân Relay (10 chân an toàn) & cảm biến ADC1 (6 chân), hỗ trợ van không cảm biến; đồng bộ đa thiết bị qua `app/config` và xuống mạch thật qua `hardware/config`.
- **Biểu đồ & UX di động:** Chuyển biểu đồ 7 ngày sang **Tổng thời gian tưới (Phút)** thực tế, tự trượt ẩn topbar trên điện thoại khi cuộn xuống, viết lại `README.md` và đồng bộ tài liệu dự án.

---

## `v2.0.0` — 2026-12-15 *(commit `483067a`)*
**Chủ đề:** Thuật toán tưới thông minh v2, giao diện Liquid Glass & giám sát lỗi 2 tầng.

- **Thuật toán tưới thông minh v2:** Triển khai hàng đợi tuần tự 1 van/lúc, **Tưới mồi 1/3 + *Rain Headroom*** (chờ ngấm `12p` → chờ mưa `60p`), phát hiện mưa phần mềm (độ ẩm tăng `≥ 4%` khi van đóng), cứu hạn khẩn cấp `≤ 25%` và khóa trưa nắng `11h–14h > 33°C`.
- **Giám sát lỗi 2 tầng (không cần cảm biến lưu lượng):** Phát hiện lỗi biên ADC (`< 100` hoặc `> 4000`) và kiểm tra độ tăng ẩm `ΔMoisture` sau tưới (cảnh báo lần 1 → chờ `30p` thử lại → `FAULT_LOCKED` nếu lặp lại lần 2).
- **Giao diện & tài liệu v2:** Nâng cấp giao diện **Liquid Glass**, bổ sung đặc tả kỹ thuật [docs/smart_irrigation_v2_spec.md](docs/smart_irrigation_v2_spec.md), hướng dẫn vận hành [docs/WORKFLOW_GUIDE.md](docs/WORKFLOW_GUIDE.md) và báo cáo sản phẩm [docs/PRODUCT_REPORT.md](docs/PRODUCT_REPORT.md).

---

## `v1.1.0` — 2026-12-10 *(PR #1 `6fb1003`)*
**Chủ đề:** Nhận diện giống cây tự động, PWA, giao diện Sáng/Tối, song ngữ VI/EN & test phần cứng.

- **Nhận diện giống cây & lịch tưới:** Tự động gợi ý ngưỡng ẩm và lịch tưới theo giống cây; cho phép chỉnh sửa lịch tưới và bổ sung cẩm nang chăm sóc cây trên Dashboard.
- **PWA & trải nghiệm người dùng:** Hỗ trợ cài đặt ứng dụng Web (PWA) lên màn hình chính, nút chuyển đổi giao diện **Sáng/Tối**, bộ chuyển ngôn ngữ **Việt/Anh (i18n)** và thẻ điều khiển van thu gọn.
- **Kiểm thử phần cứng ESP32:** Bổ sung bộ sketch `firmware/esp32_hardware_test/` để kiểm tra riêng Relay, ADC cảm biến đất, Wi-Fi và MQTT.

---

## `v1.0.0` — 2026-12-08 *(commit `0224481`)*
**Chủ đề:** Nền tảng EcoGrow Smart Care, chuẩn hóa lõi MISRA-C:2012 & triển khai Netlify.

- **Khởi tạo hệ thống IoT:** Xây dựng Web Dashboard (HTML/CSS/JS thuần), firmware ESP32 điều khiển **3 van điện từ + 3 cảm biến độ ẩm đất điện dung**, tích hợp dự báo thời tiết **Open-Meteo API** và triển khai trực tuyến trên **Netlify**.
- **Chuẩn hóa kiến trúc Firmware:** Tách lõi điều khiển C99 (`irrigation_ctrl.h` / `.c`) độc lập khỏi Arduino API theo chuẩn **MISRA-C:2012 & Ganssle**, bổ sung Unit Test chạy trên máy tính với cờ GCC nghiêm ngặt và quy trình SCM.
