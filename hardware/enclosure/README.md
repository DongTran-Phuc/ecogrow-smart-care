# Vỏ Hộp Kín Treo Tường Ngoài Trời (`IP65-style`) — EcoGrow Smart Care `v3.5.1`

> Thiết kế vỏ hộp tham số hóa bằng **OpenSCAD** khớp trực tiếp theo bo mạch 4 lớp [`ecogrow_controller_4l.kicad_pcb`](../pcb_4layer/README.md) (`165.0 × 110.0 × 1.6 mm`). Nắp đục kín hoàn toàn 100%, gioăng cao su liên tục 360°, 4 vít nắp nằm ngoài đường ron và toàn bộ dây cáp chỉ đi ra ở cạnh đáy.

| Tổng thể lắp ghép (nắp đục kín 100%) | Góc tách lớp (Exploded View) |
|---|---|
| ![Tổng thể hộp kín ngoài trời EcoGrow](docs/outdoor_assembled.png) | ![Tách lớp hộp kín, PCB và gioăng đỏ](docs/outdoor_exploded.png) |

---

## 1. Thông số kỹ thuật chi tiết

| Hạng mục | Thông số | Ghi chú |
|---|---|---|
| **PCB tương thích** | `165.0 × 110.0 × 1.6 mm` | 4 lỗ bắt PCB `M3` tại `(5, 5)`, `(160, 5)`, `(5, 105)`, `(160, 105)` |
| **Kích thước phủ bì hộp** | **`210.2 × 149.2 × 35.6 mm`** | Không tính 4 tai bắt tường `M5` nhô ra hai cạnh trái/phải |
| **Khoang trong (lọt lòng)** | **`201.0 × 140.0 mm`** | Bo góc trong `r = 13.5 mm`, bo góc ngoài `r = 18.1 mm` |
| **Chiều cao khoang** | Thân `32.6 mm` + Nắp `3.0 mm` | Đáy `3.0 mm` · Trụ PCB `6.0 mm` · PCB `1.6 mm` · Khoảng hở trên PCB **`22.0 mm`** (dư `6.2 mm` trên đỉnh relay `15.8 mm`) |
| **Độ dày vỏ** | Vách **`4.6 mm`** · Đáy **`3.0 mm`** · Nắp **`3.0 mm`** | Vách dày đủ để khoét rãnh gioăng liên tục chắc chắn |
| **Kênh đi dây nội bộ** | Trái `18 mm` · Phải `18 mm` · Đáy `24 mm` · Đỉnh `6 mm` | Phía trên chừa nhựa thoáng không kim loại cho anten PCB 2.4 GHz (`AE1`) |
| **Trụ bắt PCB & đỡ lực** | `4×` trụ `OD 7.0 mm` / lỗ mồi `Ø2.8 mm`, cao `6.0 mm` | Vít tự taro `M3` + `2×` gân đỡ giữa dưới hàng relay chống võng bo khi siết dây |
| **Cơ chế kín nước 3 lớp** | Rãnh gioăng `2.6 × 1.8 mm` + Gờ ép `2.0 × 1.3 mm` + Vành chụp `3.5 mm` | Nắp đục kín hoàn toàn (không khoét lỗ LED/nút/khe gió); in phẳng không cần support |
| **4 vít siết nắp (`M4`)** | `4×` gờ góc liền khối **bên ngoài rãnh gioăng** | Lỗ mồi `Ø3.4 mm` ở đáy, lỗ `Ø4.4 mm` + bậc âm đầu ốc `Ø7.8 × 2.0 mm` trên nắp |
| **Chữ khắc chìm mặt nắp** | Sâu `0.7 mm` | Còn **`2.3 mm`** thịt nhựa đặc kín nước phía dưới; gồm logo và nhãn 4 cổng đáy |
| **4 tai treo tường (`M5`)** | Đối xứng **2 bên trái/phải** (`y = ±42 mm`), dày `4.5 mm` | Lỗ `Ø5.2 mm` · Đệm lưng **`2.0 mm`** thoát nước sau hộp · tránh vướng cáp đáy & tránh kim loại sát anten `AE1` |

---

## 2. Cấu trúc đáy hộp, quản lý dây & lỗ ốc siết cáp

![Thân đáy hộp với 4 lỗ ốc siết cáp PG, rãnh gioăng, nẹp giữ dây và 4 tai treo tường](docs/outdoor_base_glands.png)

### 4 lỗ ốc siết cáp ở cạnh đáy (`-Y`, hướng xuống đất)
Toàn bộ đường dây chỉ đi qua cạnh đáy (thân hộp phía trên che mưa tự nhiên), tâm lỗ cao `z = 17.0 mm` tính từ mặt ngoài đáy:

| Vị trí (`X` từ tâm) | Lỗ khoét | Loại ốc siết cáp | Chức năng |
|---:|---:|---|---|
| `-68.0 mm` | `Ø15.5 mm` | **`PG9`** | Nguồn vào `12V IN` |
| `-22.0 mm` | `Ø20.5 mm` | **`PG13.5`** | Bó dây van điện từ `VALVES 1-3` |
| `+24.0 mm` | `Ø20.5 mm` | **`PG13.5`** | Bó dây van điện từ `VALVES 4-6` |
| `+68.0 mm` | `Ø20.5 mm` | **`PG13.5`** | Bó dây cảm biến đất `SOIL 1-6` |

### Quản lý dây bên trong hộp
- **`4×` cầu buộc dây rút** đặt lùi sâu `13.5 mm` sau 4 lỗ PG (dư chỗ vặn đai ốc nhựa PG13.5 bên trong).
- **`2×` nẹp U kênh trái** (`6.5 × 11 mm`) dẫn dây nguồn `12V` thẳng lên jack `J1`.
- **`3×` nẹp U kênh phải** (`8.5 × 12 mm`) gom gọn 6 sợi cảm biến đất xuống lỗ `PG13.5` phải.
- **`2×` vách ngăn thấp** ở khoang đáy tách riêng bó dây `12V` / `VALVES 1-3` / `VALVES 4-6` / `SOIL 1-6`.

---

## 3. Mặt trên & mặt dưới nắp hộp

| Mặt trên nắp (khắc chìm `0.7 mm`) | Mặt dưới nắp (gờ ép gioăng + vành chụp 360°) |
|---|---|
| ![Mặt trên nắp hộp EcoGrow](docs/outdoor_lid_top.png) | ![Mặt dưới nắp hộp EcoGrow](docs/outdoor_lid_underside.png) |

---

## 4. Khuyến nghị in 3D, phụ kiện mua ngoài & chống nước thực tế

### Vật liệu & thông số in 3D
- **Thân hộp & nắp:** Ưu tiên **`ASA` màu sáng (trắng/xám nhạt)** để kháng tia UV và phản xạ nắng (giảm nóng trong hộp). Nếu treo **dưới hiên / bóng râm**, có thể dùng **`PETG`**. **Không dùng `PLA`** vì sẽ giòn và mềm cong ngoài nắng.
- **Thiết lập lát cắt:** `4–5` lớp thành (perimeters), infill `40%`, chiều cao lớp `0.2 mm`; nắp và thân in ngửa/úp phẳng **không cần support**.
- **Gioăng làm kín:** In bằng **`TPU 95A`** (dùng file STL bên dưới), *hoặc* mua **dây gioăng silicone tròn `Ø2.5–3.0 mm`** nhét vào rãnh (bền UV ngoài trời hơn TPU).

### Phụ kiện lắp ráp đi kèm (BOM ngoài)
- `4×` vít inox `M4 × 18 mm` (bắt nắp) + `4×` vít inox `M3 × 8 mm` (bắt PCB vào trụ) + `4×` vít nở tường `M5`.
- `1×` ốc siết cáp **`PG9`** + `3×` ốc siết cáp **`PG13.5`** chuẩn IP68 kèm gioăng cao su.
- **Khi nhét nhiều dây nhỏ chung 1 lỗ `PG13.5`:** Dùng gioăng cao su nhiều lỗ (multi-hole insert), *hoặc* gom thành cáp nhiều lõi, *hoặc* bắn **keo silicone trung tính** bịt khe hở giữa các dây — kết hợp **bắt buộc uốn dây võng chữ U (`drip-loop`)** phía dưới hộp.
- Nên bỏ thêm **`1` túi hút ẩm `silica gel`** bên trong hộp (hoặc lắp thêm van thoát ẩm cân bằng áp suất màng PTFE `M12` ở đáy) để hạn chế đọng sương đêm.

> **Phương án thay thế bền 5–10 năm:** Nếu treo phơi mưa nắng trực tiếp dài ngày, có thể mua sẵn **hộp kỹ thuật đúc `ABS+PC` IP65/IP67** (~`220 × 170 × 80 mm`) rồi chỉ in 3D tấm đế (tray) trụ `M3` + nẹp dây đặt bên trong.

---

## 5. Danh mục tệp trong `hardware/enclosure/`

| Tệp | Mô tả |
|---|---|
| [`ecogrow_outdoor_enclosure.scad`](ecogrow_outdoor_enclosure.scad) | File nguồn tham số OpenSCAD (`part = "base" \| "lid" \| "lid_bottom" \| "gasket" \| "assembled" \| "exploded"`) |
| [`stl/ecogrow_outdoor_base.stl`](stl/ecogrow_outdoor_base.stl) | File STL thân đáy hộp (in ngửa) |
| [`stl/ecogrow_outdoor_lid.stl`](stl/ecogrow_outdoor_lid.stl) | File STL nắp kín 100% (in ngửa mặt trên hướng lên) |
| [`stl/ecogrow_outdoor_gasket_tpu.stl`](stl/ecogrow_outdoor_gasket_tpu.stl) | File STL gioăng làm kín (in bằng TPU 95A) |
