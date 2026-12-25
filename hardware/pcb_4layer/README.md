# Báo cáo Thiết kế Mạch PCB 4 Lớp — EcoGrow Smart Care v1.0 (`ESP32-PICO-V3`)

> Thiết kế mạch điều khiển trung tâm tích hợp **chip rời `ESP32-PICO-V3` (QFN-48)**, nguồn vào **jack DC tròn 2.1 mm (12V)**, cổng nạp **USB-C 16P + `CH340C` + ESD**, **6 kênh Relay cách ly quang** điều khiển van điện từ 12V và **6 kênh cảm biến độ ẩm đất ADC1**.

![Tổng quan 3D bo mạch EcoGrow Smart Care 4 lớp](fab/render_3d_iso.png)

## 1. Tổng quan thông số kỹ thuật

| Hạng mục | Thông số |
|---|---|
| **Phiên bản phần cứng** | `v1.0-4L-IND` (KiCad 10.0.9) |
| **Kích thước bo mạch** | `165 × 110 mm` (bo góc vát `2 mm`, 4 lỗ bắt vít `M3`, 3 fiducial) |
| **Cấu trúc lớp** | 4 lớp FR-4 (`1,6 mm`), đồng `1 oz` |
| **Vi điều khiển** | `ESP32-PICO-V3` SiP rời (`QFN-48`, tích hợp Flash + thạch anh 40 MHz) |
| **RF / Anten** | Mạng phối hợp Pi-match `50 Ω` + Anten PCB meander 2.4 GHz (`AE1`) |
| **Nguồn cấp** | Jack cái DC tròn `2.1 mm` (`12V`) hoặc `USB-C 5V` (có diode OR nguồn `D4/D5`) |
| **Ổn áp** | Buck `LM2596S-5.0` (`12V → 5V`) + LDO `AMS1117-3.3` (`5V → 3.3V`) |
| **Ngõ ra chấp hành** | 6× Relay `SRD-05VDC-SL-C` cách ly quang `PC817` (Active-LOW) cho van 12V |
| **Ngõ vào cảm biến** | 6× Cảm biến độ ẩm đất có lọc RC (`2.2 kΩ + 100 nF`) vào **ADC1** |
| **Điểm đo kiểm (Test Point)** | `TP_12V`, `TP_5V`, `TP_3V3`, `TP_GND` |
| **Thống kê thiết kế** | `155` footprints · `53` mã linh kiện BOM (`Qty = 143`) · `745` đoạn mạch · `226` vias |

---

## 2. Kiến trúc hệ thống & Sơ đồ nguyên lý

Sơ đồ nguyên lý khổ A2 được chia rõ thành **6 khối chức năng** (kiểm tra ERC đạt **0 lỗi, 0 cảnh báo**):

![Sơ đồ nguyên lý EcoGrow Smart Care (Khổ A2)](fab/ecogrow_controller_4l_schematic.svg)

> [Tải sơ đồ nguyên lý bản PDF độ nét cao](fab/ecogrow_controller_4l_schematic.pdf)

| Khối | Linh kiện chính | Chức năng & Ghi chú thiết kế |
|---|---|---|
| **1. Nguồn vào 12V & Bảo vệ** | `J1` (`PJ-102AH` 2.1 mm), `F1` (PTC `5A_1812`), `D1` (`SS34`), `D2` (`SMBJ15A`), `C1` (`220 µF/25V`), `C2` (`100 nF/50V`) | Chống ngược cực, tự phục hồi quá dòng, dập xung quá áp TVS (có 2 via GND riêng ngay sát `D2.1`). |
| **2. Ổn áp 2 tầng** | `U1` (`LM2596S-5.0`), `L1` (`33 µH / 3A`), `D3` (`SS34`), `C3` (`220 µF/10V`), `C4` (`100 nF`), `D4/D5` (`SS34`), `U2` (`AMS1117-3.3`), `C5–C8` | Hạ áp 12V → 5V hiệu suất cao cho cuộn hút 6 relay; mạch OR `D4/D5` cho phép nạp code qua USB-C mà không cần cắm 12V; `U2` cấp `3.3V` cho MCU & cảm biến. |
| **3. USB-C, ESD & Nạp tự động** | `J2` (`TYPE-C-31-M-12`), `R_CC1/R_CC2` (`5.1 kΩ`), `U_ESD` (`USBLC6-2SC6`), `U3` (`CH340C`), `Q_RST1/Q_RST2` (`MMBT2222A`), `R_TX/R_RX` (`470 Ω`) | Chuẩn USB-C Sink (đủ hai điện trở `CC1/CC2 5.1 kΩ`), bảo vệ tĩnh điện ESD cho `D+/D-/VBUS`, mạch tự động reset vào bootloader qua `DTR/RTS`. |
| **4. `ESP32-PICO-V3` & Anten RF** | `U4` (`ESP32-PICO-V3`), `C10–C16`, `C_RF1/C_RF2` (`1.2 pF`), `L_RF1` (`2.7 nH`), `AE1` (2.4 GHz PCB Antenna), `SW1` (RST), `SW2` (BOOT), `LED_STAT` (`R_STAT = 330 Ω`) | Mạng phối hợp trở kháng Pi-match nối thẳng từ chân `2 (LNA_IN)` tới anten `AE1`, đường RF rộng `0.35 mm` (`50 Ω`), không đi qua via. |
| **5. 6× Cảm biến độ ẩm đất** | `J_SOIL1..6` (terminal `PT 1.5/3-3.5-H`, thứ tự `S - G - V`), `R_ADC1..6` (`2.2 kΩ`), `C_ADC1..6` (`100 nF`) | Lọc thông thấp RC ngay đầu vào chống nhiễu dây dài; toàn bộ nối vào **ADC1** nên không bị xung đột khi bật Wi-Fi. |
| **6. 6× Relay cách ly quang & Van 12V** | `U_OP1..6` (`PC817`), `Q_RLY1..6` (`MMBT2222A`), `K1..K6` (`SRD-05VDC-SL-C`), `D_COIL1..6` (`1N4148`), `D_VALVE1..6` (`1N4007`), `LED_RLY1..6`, `J_VALVE1..6` | Cách ly quang Active-LOW bảo vệ chân GPIO; diode dập xung ngược cả ở cuộn hút relay (`1N4148`) lẫn ngay ngõ ra van 12V (`1N4007`). |

---

## 3. Bảng ánh xạ chân cố định (`ESP32-PICO-V3`)

> **Lưu ý phần mềm:** Khi đã chốt PCB, các chân GPIO dưới đây được **cố định cứng** trên mạch. Firmware và giao diện web cần đồng bộ lại theo đúng bảng này (nhất là **`RELAY_CH6 = GPIO 19`**).

| Net | Chân IC `U4` | GPIO | Hướng | Chức năng | Ghi chú |
|---|---:|---|---|---|---|
| `/ADC_CH1` | 10 | `GPIO 34` | Input (ADC1) | Cảm biến độ ẩm đất kênh 1 | Input-only, an toàn với Wi-Fi |
| `/ADC_CH2` | 11 | `GPIO 35` | Input (ADC1) | Cảm biến độ ẩm đất kênh 2 | Input-only, an toàn với Wi-Fi |
| `/ADC_CH3` | 12 | `GPIO 32` | Input (ADC1) | Cảm biến độ ẩm đất kênh 3 | An toàn với Wi-Fi |
| `/ADC_CH4` | 13 | `GPIO 33` | Input (ADC1) | Cảm biến độ ẩm đất kênh 4 | An toàn với Wi-Fi |
| `/ADC_CH5` | 5 | `GPIO 36` | Input (ADC1) | Cảm biến độ ẩm đất kênh 5 | `SENSOR_VP`, input-only |
| `/ADC_CH6` | 8 | `GPIO 39` | Input (ADC1) | Cảm biến độ ẩm đất kênh 6 | `SENSOR_VN`, input-only |
| `/RELAY_CH1` | 15 | `GPIO 26` | Output | Điều khiển Relay 1 (Active-LOW) | qua `R_OP1 330 Ω → PC817` |
| `/RELAY_CH2` | 16 | `GPIO 27` | Output | Điều khiển Relay 2 (Active-LOW) | qua `R_OP2 330 Ω → PC817` |
| `/RELAY_CH3` | 17 | `GPIO 14` | Output | Điều khiển Relay 3 (Active-LOW) | qua `R_OP3 330 Ω → PC817` |
| `/RELAY_CH4` | 14 | `GPIO 25` | Output | Điều khiển Relay 4 (Active-LOW) | qua `R_OP4 330 Ω → PC817` |
| `/RELAY_CH5` | 20 | `GPIO 13` | Output | Điều khiển Relay 5 (Active-LOW) | qua `R_OP5 330 Ω → PC817` |
| `/RELAY_CH6` | 38 | `GPIO 19` | Output | Điều khiển Relay 6 (Active-LOW) | Không dùng `GPIO 18` vì là Flash nội bộ trên `ESP32-PICO-V3` |
| `/LED_STATUS` | 22 | `GPIO 2` | Output | LED trạng thái xanh dương | `R_STAT = 330 Ω` |
| `/ESP_EN` | 9 | `EN` | Input | Reset chip (`SW1` + Auto-Reset) | Kéo lên `10 kΩ` + tụ `1 µF` |
| `/ESP_IO0` | 23 | `GPIO 0` | Input | Chế độ Boot (`SW2` + Auto-Reset) | Kéo lên `10 kΩ` + tụ `100 nF` |
| `/ESP_RXD` | 40 | `U0RXD` | Input | UART nhận từ `CH340C` | qua `R_TX 470 Ω` |
| `/ESP_TXD` | 41 | `U0TXD` | Output | UART truyền về `CH340C` | qua `R_RX 470 Ω` |
| `/LNA_IN` | 2 | `LNA_IN` | RF | Ngõ vào/ra RF 2.4 GHz | Pi-match `50 Ω` → `AE1` |

---

## 4. Thiết kế PCB 4 lớp (Stackup, Bố trí & Định tuyến)

### 4.1. Cấu trúc lớp đồng (4-Layer Stackup)

| Lớp | Tên KiCad | Vai trò chính |
|---|---|---|
| **L1** | `F.Cu` | Đường tín hiệu ngắn, RF `50 Ω` (`LNA_IN / RF_ANT`), nguồn dòng cao (`+12V`, `/BUCK_SW`, `/VALVE_OUT_1..6`), vòng bảo vệ GND chu vi |
| **L2** | `In1.Cu` | **Mặt phẳng `GND` liền mạch** ngay sát dưới `F.Cu` (khoét trống hoàn toàn vùng anten RF) |
| **L3** | `In2.Cu` | **Mặt phẳng nguồn chia vùng**: `+3V3` (ưu tiên 0) và `/+5V_BUCK` (ưu tiên 1 cấp trực tiếp cho 6 cuộn hút relay & opto) |
| **L4** | `B.Cu` | Các bus chạy song song (`/ADC_CH1..6`, `/RELAY_CH1..6`), đường hồi tiếp Kelvin & cầu nối tín hiệu |

### 4.2. Ảnh kết quả 3D & 4 lớp đồng 2D

| Mặt trên (3D Top) | Mặt dưới (3D Bottom) |
|---|---|
| ![Mặt trên 3D (Top View)](fab/render_top.png) | ![Mặt dưới 3D (Bottom View)](fab/render_bottom.png) |

![Bố trí 4 lớp đồng 2D (F.Cu, In1.Cu, In2.Cu, B.Cu)](docs/pcb_layers_2d.png)

### 4.3. Các nguyên tắc bố trí & đi dây đã áp dụng
- **Tối ưu RF 2.4 GHz:** Vùng cấm đồng (keepout) xuyên cả **4 lớp** tại tọa độ `89..115 × 0.5..7.4 mm` dưới anten `AE1`. Đường RF đi thẳng bề rộng `0.35 mm` (`0` via), tụ lọc `C_RF1/C_RF2` có via GND riêng xuống thẳng `In1.Cu`.
- **Tụ lọc nguồn (decoupling) sát chân IC:** Cụm tụ `C10–C16` đặt cách `U4` khoảng `3,1–4,6 mm` (tụ bulk `C11` `6,62 mm`); `C9 → U3` `3,15 mm`; `C2 → U1` `3,27 mm`; `C5–C8 → U2` `3,9–6,6 mm`.
- **Nguồn dòng cao & chuyển lớp an toàn:** Trục `+12V` cấp 6 relay rộng `2,0 mm` (nhánh vào từng relay `1,5 mm`), chuyển lớp bằng **cụm 3 via song song** chia tải dòng. Đường `/VALVE_OUT_1..6` rộng `1,10 mm`.
- **Chống nhiễu & gia công:**
  - `33` via khâu GND chạy dọc chu vi bo (nối vòng bảo vệ trên `F.Cu` để tránh `via_dangling`).
  - Bật **teardrop gốc của KiCad 10** cho pad để tăng độ bền cơ khí mối nối (loại trừ pad bước mịn `0,5 mm` của `U4` và `J2`).
  - Cả jack 2.1 mm (`J1`) lẫn cổng USB-C (`J2`) đều gắn đúng mô hình 3D `.step` hướng mở ra mép trái bo mạch.
  - Toàn bộ bo `165 × 110 mm` được căn giữa gọn trong khung bản vẽ A4.

---

## 5. Kết quả kiểm tra & Tinh chỉnh chất lượng

### 5.1. Tổng hợp kết quả kiểm tra tự động

| Hạng mục kiểm tra | Kết quả | Ghi chú |
|---|---:|---|
| **ERC (Sơ đồ nguyên lý)** | **0 lỗi · 0 cảnh báo** | Chạy bằng `kicad-cli sch erc` |
| **DRC Errors (`--schematic-parity --severity-all`)** | **0 lỗi** | Không lỗi cách điện, không chạm chập, không vi phạm keepout |
| **Unconnected items** | **0** | 100% mạng đã kết nối |
| **Schematic Parity** | **0 vấn đề** | Đồng bộ hoàn toàn FPID, net, MPN/LCSC giữa SCH & PCB |
| **DRC Warnings** | **12** | Toàn bộ là `lib_footprint_mismatch` chủ đích (`0402` và `TP_*` chuyển silk sang `F.Fab`) |
| **Đầu mút đường mạch lệch đường tâm (> 5 µm)** | **0** | Kiểm tra tự động bắt buộc (hard assertion) trong script dựng mạch |
| **A* failed / Plane SMD pad vias failed** | **0 / 0** | 100% pad nguồn/GND SMD đã có via về plane |

### 5.2. Các điểm đã phát hiện & sửa triệt để khi soi cận cảnh

1. **Sửa 17 nút nối chữ T bị lệch đường tâm (nguy cơ đứt mạch khi ăn mòn đồng):**
   Ban đầu hàm vát góc 45° (`miter_poly`) cắt vào ngay góc vuông nơi có nhánh phụ bắt đầu, làm đầu nhánh chỉ chạm mép đồng vài micron mà DRC không báo. Đã đổi toàn bộ sang **trục liền mạch + nhánh phụ đâm vuông góc đúng tâm** (`12` điểm trên `/RLY_COIL_1..6` + `5` điểm trên `+12V`, `+3V3`, `/+5V_BUCK`, `/BUCK_SW`, `/VBUS_5V`).

   ![Cận cảnh nút nối chữ T /RLY_COIL_6 sau khi sửa](docs/zoom_rly_coil6.png)

2. **Tối ưu cặp vi sai `/USB_DP` & `/USB_DM`, cụm `J2 ↔ U_ESD ↔ U3` và góc bắt lưới A*:**
   Đi tay lại toàn bộ khu vực `J2 ↔ U_ESD ↔ U3`: cặp `A6/A7` đối xứng trên `F.Cu` (`w=0.18 mm`, 0 via), nhánh đảo mặt `B6/B7` gọn trong kênh thoáng, bỏ bậc thang kép ở `/VBUS_5V` (`B4/B9`), thẳng hàng hóa via `U3.1` (`GND`) & `U3.2` (`Net-(U3-TXD)`), rút gọn `Net-(U3-V3)` còn 3 đoạn song song, xóa micro-jog trên `/CH340_RTS` & `/CH340_DTR`, và **xóa nốt góc vuông 90° cuối cùng** trên `Net-(U3-RXD)` (`0` góc nhọn/vuông `< 120°` trong toàn khu vực).

   ![Cận cảnh cụm USB_DP/USB_DM giữa U_ESD và CH340C](docs/zoom_usb_u3.png)

3. **Xử lý cổ chai đường nguồn `/VBUS_5V` & đồng bộ bề rộng dây tín hiệu:**
   Mở rộng đường `/VBUS_5V` ngay từ pad `J2.A4 / J2.B4` (`0,60 mm`) từ `0,15/0,20 mm` lên **`0,35 mm`** xuyên suốt (toàn net chỉ còn `[0.35, 0.4] mm`), đồng thời gom bề rộng các net `/ESP_TXD`, `/ESP_RXD`, `/ESP_IO0`, `/ADC_CH1..6` về đúng 2 cỡ `[0.16, 0.22] mm` (thoát chân QFN → thân chính).

   ![Cận cảnh đường nguồn VBUS_5V 0.35mm tại cổng USB-C J2](docs/zoom_j2_vbus.png)

### 5.3. Ghi chú trung thực trước khi gửi sản xuất
- Trên bo hiện còn **1 giao điểm chéo trên pad via `/ESP_EN`** (lệch tâm 5 µm). Điểm này không gây đứt mạch nhưng vẫn được ghi nhận rõ. (Góc vuông tại đầu vào via `U3.3` trên `Net-(U3-RXD)` đã được xử lý triệt để.)
- **Việc cần làm thủ công trước khi đặt mạch thật:**
  - Mở file `.zip` bằng **Gerber Viewer** kiểm tra lại lớp `F.Cu / In1.Cu / In2.Cu / B.Cu`, mặt nạ hàn, lỗ khoan `PTH/NPTH`.
  - Xem trước **hướng đặt linh kiện (orientation preview)** của `U4`, `U3`, `U_ESD`, `D1–D5`, `LED_*`, `C1`, `C3` trên trang PCBA của nhà sản xuất (JLCPCB/PCBWay).
  - In tỷ lệ `1:1` ra giấy kiểm tra khớp cơ khí của `J1` (jack 2.1 mm), `J2` (USB-C), các terminal `J_SOIL` / `J_VALVE` và 4 lỗ bắt vít `M3`.

---

## 6. Tóm tắt BOM & Bộ tệp sản xuất

Tổng cộng **53 dòng linh kiện duy nhất** (`Qty = 143`, đầy đủ mã **LCSC** và **MPN**):

| Nhóm | Linh kiện tiêu biểu | Số lượng |
|---|---|---:|
| **Vi điều khiển & IC** | `ESP32-PICO-V3` (`U4`), `CH340C` (`U3`), `USBLC6-2SC6` (`U_ESD`), `LM2596S-5.0` (`U1`), `AMS1117-3.3` (`U2`), `PC817` (`U_OP1..6`) | 11 |
| **Relay & Transistor** | `SRD-05VDC-SL-C` (`K1..K6`), `MMBT2222A` (`Q_RLY1..6`, `Q_RST1..2`) | 14 |
| **Diode & Bảo vệ** | `SMBJ15A` (`D2`), `SS34` (`D1, D3–D5`), `1N4148W` (`D_COIL1..6`), `1N4007` (`D_VALVE1..6`), PTC `5A_1812` (`F1`) | 18 |
| **Kết nối & Nút nhấn** | `PJ-102AH` (`J1`), `TYPE-C-31-M-12` (`J2`), `PT 1.5/3-3.5-H` (`J_SOIL1..6`), `MKDS 1.5/2-5.08` (`J_VALVE1..6`), `TS-1187A` (`SW1, SW2`) | 16 |
| **Cuộn cảm & LED** | `SRN8040TA-330M` `33 µH` (`L1`), `LQG15HS2N7S02D` `2.7 nH` (`L_RF1`), LED `0603` (Đỏ / Xanh lá / Xanh dương) | 10 |
| **Tụ điện & Điện trở** | Tụ hóa `220 µF` (`C1, C3`), tụ gốm `0402/0603/0805` (gồm `C_RF1/2 1.2 pF`), trở `0603` | 74 |

### Danh mục tệp đính kèm trong thư mục `hardware/pcb_4layer/`

| Tệp | Mô tả |
|---|---|
| [`ecogrow_controller_4l.kicad_pro`](ecogrow_controller_4l.kicad_pro) | Project KiCad 10 |
| [`ecogrow_controller_4l.kicad_sch`](ecogrow_controller_4l.kicad_sch) | Sơ đồ nguyên lý (A2) |
| [`ecogrow_controller_4l.kicad_pcb`](ecogrow_controller_4l.kicad_pcb) | File mạch in PCB 4 lớp |
| [`fab/ecogrow_controller_4l_gerbers.zip`](fab/ecogrow_controller_4l_gerbers.zip) | Gói Gerber 4 lớp + file khoan Excellon + bản đồ khoan PDF |
| [`fab/ecogrow_controller_4l_bom_jlcpcb.csv`](fab/ecogrow_controller_4l_bom_jlcpcb.csv) | Bảng kê linh kiện (BOM) chuẩn JLCPCB |
| [`fab/ecogrow_controller_4l_cpl.csv`](fab/ecogrow_controller_4l_cpl.csv) | File tọa độ gắp linh kiện SMT (CPL / Pick & Place) |
| [`fab/ecogrow_controller_4l_3d.step`](fab/ecogrow_controller_4l_3d.step) | Mô hình 3D STEP (gồm cả đường mạch & vùng đồng) |
| [`fab/ecogrow_controller_4l_schematic.pdf`](fab/ecogrow_controller_4l_schematic.pdf) | Sơ đồ nguyên lý bản PDF |
