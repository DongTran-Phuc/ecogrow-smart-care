# Báo Cáo Tổng Quan Sản Phẩm — EcoGrow Smart Care *(Tư liệu lên Slide)*

> **Ghi chú:** Tài liệu này được viết cô đọng theo đúng mạch **bài thuyết trình / slide**: *Bài toán → Đối thủ → Ta làm gì → Để làm gì → Đạt được gì → Chi phí & Lộ trình*. *(Chi tiết kỹ thuật sâu xem tại [architecture.md](architecture.md) và [irrigation-algorithm.md](irrigation-algorithm.md).)*

---

## 1. Ta làm gì & Để làm gì?

**EcoGrow Smart Care** là **hệ thống chăm cây & tưới tiêu thông minh** gồm **1 bộ điều khiển trung tâm ESP32 cắm điện** (hỗ trợ linh hoạt **0–6 van**) + **cảm biến độ ẩm đất có dây** + **Web Dashboard PWA** điều khiển từ xa qua Cloud (https://egrow32.pages.dev · https://egrow32.netlify.app).

### Giải quyết 3 vấn đề thực tế
1. **Tưới lãng phí & úng rễ:** Bộ hẹn giờ cơ/cố định vẫn tưới khi đất còn ẩm hoặc trời sắp mưa.
2. **Chăm sai nhu cầu từng loại cây:** Cỏ, rau ăn lá, hoa hồng hay sen đá cần ngưỡng ẩm khác nhau, người dùng phổ thông khó tự căn.
3. **Hệ sinh thái thương mại quá đắt:** Đủ tính năng cảm biến đất + thời tiết + App thường tốn **5 – 15 triệu đồng**, kèm chi phí thay pin định kỳ cho nhiều node không dây ngoài trời.

### Mục tiêu
Xây dựng giải pháp **chi phí bằng 1/5–1/10 hàng thương mại**, vẫn đảm bảo **chạy ổn định cả khi mất Internet (Offline-first)**, **tự điều chỉnh theo thời tiết thực**, **tự phát hiện sự cố nước mà không tốn thêm cảm biến lưu lượng**, và **dễ dùng cho người phổ thông**.

---

## 2. Khảo sát thị trường & So sánh đối thủ

| Nhóm sản phẩm thương mại | Đại diện & giá tham khảo | Điểm mạnh | Hạn chế chính |
| --- | --- | --- | --- |
| **1. Van gắn đầu vòi dùng pin** | *Tuya Moes Zigbee/Wi-Fi* (~895k–953k), *Van 2 cổng kèm Hub* (~2.9M) | Dễ lắp cho ban công | Phụ thuộc pin, chưa kèm cảm biến đất |
| **2. Van đo lưu lượng & thời tiết** | *SONOFF Hydro ONE* (~1.08M), *LinkTap G1S/G2S/T1* (~2.74M–7.48M) | Cảnh báo rò/tắc ống, theo thời tiết | Giá cao, thiếu cảm biến đất ở gói cơ bản |
| **3. Hệ sinh thái đầy đủ (Đất + Thời tiết + App)** | *RainPoint Timer + Hub* (~2.37M) + *Soil Meter* (~1.09M); *Tuya QT-07S* (~886k–1.68M/cảm biến); *Gardena smart Sensor* (~2M–8.28M) | Tính năng đầy đủ | Phủ nhiều vùng rất tốn (**5–15 triệu đồng**), phải thay pin ngoài trời |

### So sánh trực diện: Đối thủ thương mại vs EcoGrow Smart Care

| Tiêu chí | Đối thủ (Tuya / RainPoint / LinkTap / Gardena) | EcoGrow Smart Care |
| --- | --- | --- |
| **Chi phí cảm biến mỗi vùng** | ~880k – 1.68M+/node không dây | **~25k – 50k/cảm biến có dây** (loại đúc chống nước ~150k–250k) |
| **Nguồn & sóng ngoài trời** | Dùng pin, dễ tụt sóng / trễ đánh thức | **1 hộp cắm điện gần nhà**, Wi-Fi ổn định 24/24 |
| **Mở rộng vùng tưới** | Cố định theo bộ đóng gói | Linh hoạt **0–6 van**, đổi chân GPIO ngay trên Web |
| **Xử lý khi dự báo mưa** | Thường chỉ hoãn cứng 1–7 ngày | **Tưới mồi `1/3` + *Rain Headroom*** (chống héo lẫn chống úng) |
| **Phát hiện tắc van / vỡ ống** | Cần cảm biến lưu lượng vật lý (dòng đắt) | **Cảm biến "ảo"** (ADC biên + `ΔMoisture` sau `12p`) |
| **Khi mất Internet** | Nhiều mẫu phụ thuộc cloud/app | **Offline-first hoàn toàn** trên ESP32 |
| **Cài đặt theo giống cây** | Tự đoán `%` độ ẩm | **Nhận diện cây 3 lớp** (16 preset + 206 từ khóa + Wikipedia) |

---

## 3. Sáu điểm khác biệt nổi bật (USP)

1. **Rẻ gấp 5–10 lần** nhờ kiến trúc *1 trung tâm cắm điện gần nhà + cảm biến điện dung có dây* (bỏ chi phí node không dây & thay pin).
2. **Offline-first & An toàn đa lớp:** Mất Wi-Fi không gián đoạn tưới lẫn **Dừng khẩn cấp `15p`**; kèm `Hysteresis ≥ 10%`, `Slide-to-Confirm`, trần mở van `30p`, van thường đóng (NC) và Watchdog `8s`.
3. **Thuật toán tưới mồi `1/3` + *Rain Headroom*:** Vừa cứu cây khi dự báo mưa sai, vừa chừa độ rỗng đất đón mưa thật chống úng rễ.
4. **Phát hiện lỗi 2 tầng không tốn thêm phần cứng:** Tự nhận biết mưa (`ΔMoisture ≥ 4%` lúc van đóng), phát hiện đứt dây (ADC biên) và tắc van/hết nước (2 nấc thử lại → khóa `FAULT_LOCKED`).
5. **Tùy biến `0–6` van & Lịch sử `31` ngày không cần Database:** Đồng bộ cấu hình đa thiết bị (`app/config`), lưu lịch sử `31` slot Retained trên EMQX Cloud miễn phí kèm bộ chọn lịch tối đa `7` ngày.
6. **Hoàn thiện tới mức phần cứng & bảo mật sản phẩm:** Lõi C99 đạt **MISRA-C:2012**, giao tiếp **MQTT TLS**, Captive Portal không hardcode mật khẩu, đã hoàn thiện **PCB 4 lớp (`ESP32-PICO-V3`)** và **vỏ hộp kín ngoài trời (`OpenSCAD/STL`)**.

---

## 4. Danh mục linh kiện phần cứng chính (BOM)

| Nhóm | Linh kiện | Ghi chú |
| --- | --- | --- |
| Vi điều khiển | `ESP32 DevKit V1` *(bản thử)* · **`ESP32-PICO-V3`** *(PCB 4 lớp)* | Wi-Fi 2.4GHz, Flash `4MB`, tối đa `6` van (`ADC1`) |
| Đóng ngắt & Chấp hành | Module Relay 5V opto cách ly (`Active-LOW`) + Van điện từ `12V DC NC` | Tự đóng an toàn khi mất điện |
| Cảm biến | Cảm biến độ ẩm đất điện dung (Analog) | Chống ăn mòn, hiệu chuẩn 2 điểm từng van |
| Nguồn & Bảo vệ | Nguồn `12V DC`, hạ áp `LM2596` (`12V→5V`), Diode `1N4007`, điện trở hạn dòng ADC | Ổn định nguồn & dập xung ngược cuộn dây |
| Vỏ & Thi công | Hộp kín ngoài trời IP65-style (in 3D + gioăng TPU), ốc PG9/PG13.5, cáp chống nhiễu/LAN, ống HDPE | Thiết kế `drip loop` chống nước chảy ngược |

---

## 5. Đạt được gì? (Kết quả định lượng đưa lên Slide)

| Hạng mục | Kết quả thực tế đã xác thực |
| --- | --- |
| **Firmware lõi MISRA-C:2012** | Unit test GCC nghiêm ngặt: **`0` warnings / `0` errors**, pass toàn bộ `6` vùng tưới + lõi lịch sử `7` ngày |
| **Hiệu năng & Bộ nhớ ESP32** | Đệm NVS `7` ngày = **`1.288 B`**, JSON lịch sử worst-case = **`781 B`** (`<< 1.536 B`); gom **`30 → 8` subscriptions** (trần EMQX `10`); **giảm ròng ~1,9 KB static RAM** |
| **Nạp & kết nối mạch thật** | Nạp thành công `ESP32-D0WD-V3` (`COM3`), chạy ổn định Captive Portal NVS & **EMQX Cloud TLS `8883` + LWT** |
| **Web Dashboard PWA (`v3.5.2`)** | Live trên **Cloudflare Pages & Netlify**, **`8` màn hình**, **`15` module JS + `10` module CSS** (`0` lỗi console / `0` code thừa), **`48` cảnh bầu trời** (`8` ảnh WebP = **`177.3 KB`**, không WebGL), lịch sử **`31` ngày** (`1,65%` hạn mức Retained), VI/EN, Light/Dark, SW **`ecogrow-v43`** |
| **Thiết kế PCB 4 lớp (`165 × 110 mm`)** | KiCad 10: **ERC `0` lỗi / `0` cảnh báo**, **DRC `0` lỗi / `0` chưa kết nối / `0` lỗi parity** (`155` footprints, `745` đoạn mạch, `226` vias), đủ Gerber/BOM/CPL/STEP 3D |
| **Vỏ hộp kín ngoài trời (`v3.5.1`)** | Phủ bì `210.2 × 149.2 × 35.6 mm`, nắp đục kín 100%, gioăng TPU 360°, `4` lỗ đáy (`1× PG9 + 3× PG13.5`), đủ `.scad` & `3` file `.stl` |

---

## 6. Tiến độ hiện tại & Hướng phát triển tiếp theo

- **Đã hoàn thành:** Khảo sát thị trường; Web Dashboard PWA (`v3.5.2`, đã tách module JS/CSS sạch); Lõi thuật toán v2 MISRA-C + Unit Test; Captive Portal + NVS + EMQX TLS/LWT; Lịch sử 31 ngày Retained; Thiết kế **PCB 4 lớp** & **vỏ hộp ngoài trời**; tài liệu kỹ thuật đầy đủ.
- **Đang chờ / bước tiếp theo:**
  1. Thi công lắp đặt thực tế ngoài vườn (hộp kín + ống HDPE + drip loop).
  2. Hiệu chuẩn 2 mốc `dryRaw`/`wetRaw` trên đất thật và đánh giá dài ngày.
  3. **Hướng thương mại hóa (Multi-tenant IoT):** mỗi bo có **`Device ID` riêng** (từ eFuse MAC) in thành **mã QR** trên vỏ hộp → khách quét QR nhận thiết bị vào tài khoản App → Backend tự cấp quyền **EMQX ACL** cách ly dữ liệu giữa các hộ gia đình.
