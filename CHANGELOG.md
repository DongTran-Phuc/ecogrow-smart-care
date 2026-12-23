# Nhật ký phiên bản (CHANGELOG) — EcoGrow Smart Care

Tài liệu này ghi lại các mốc phiên bản chính của dự án **EcoGrow Smart Care** bằng tiếng Việt, tương ứng với các **Git Tag** (`v1.0.0` → `v2.2.0`).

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
