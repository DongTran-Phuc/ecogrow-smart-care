# Phần cứng & Sơ đồ đấu nối — EcoGrow Smart Care

## Mục lục tài liệu phần cứng

| Tài liệu | Nội dung |
| --- | --- |
| **Tài liệu này (`hardware/README.md`)** | Sơ đồ khối đấu nối nhanh bản thử nghiệm trên breadboard / module rời (`ESP32 DevKit V1`). |
| [pcb_4layer/README.md](pcb_4layer/README.md) | Báo cáo thiết kế bo điều khiển trung tâm **PCB 4 lớp** (`ESP32-PICO-V3`, `165 × 110 mm`, Gerber/BOM/CPL/STEP 3D). |
| [enclosure/README.md](enclosure/README.md) | Thiết kế **vỏ hộp kín treo tường ngoài trời** (`OpenSCAD` + 3 file `STL` in 3D, gioăng TPU, lỗ ốc siết cáp đáy). |

---

## Sơ đồ khối đấu nối bản thử nghiệm (`ESP32 DevKit V1` + Module rời)

```text
[Nguồn Li-ion 12.6V-2A (Đo ~12.8V)]
 ├──(+)──► Chân COM (Kênh 1 - Module Relay 4 kênh)
 ├──(+)──► Chân IN+ (Mạch hạ áp LM2596)
 └──(-)──► [GND Chung (Breadboard / Thanh cái GND)]

[Mạch hạ áp LM2596 (Chỉnh đầu ra 5.0V)]
 ├── Chân IN-  ──────────► [GND Chung]
 ├── Chân OUT+ (+5.0V) ──► Chân VIN (ESP32 DevKit V1) + Chân VCC (Module Relay 4 kênh)
 └── Chân OUT- (GND)   ──► [GND Chung]

[ESP32 DevKit V1]
 ├── Chân VIN     ◄─────── Chân OUT+ (+5.0V từ LM2596)
 ├── Chân 3V3     ───────► Chân VCC (Cảm biến Soil V1.2)
 ├── Chân GND     ───────► Chân GND (Cảm biến Soil V1.2) + Chân GND (Relay 4 kênh) + [GND Chung]
 ├── Chân GPIO 34 ◄─────── Chân AOUT (Cảm biến Soil V1.2)
 └── Chân GPIO 26 ───────► Chân IN1 (Kênh 1 - Module Relay 4 kênh)

[Mạch tải Van điện từ 12V & Bảo vệ]
 ├── Chân NO (Kênh 1 Relay) ──► Cực 1 của Van 12V (bấm đầu cos cái 6.3mm)
 ├── Chân NC (Kênh 1 Relay) ──► Bỏ trống (không nối)
 ├── Cực 2 của Van 12V      ──► [GND Chung (Cực âm nguồn 12.6V)]
 └── Diode 1N4007           ──► Mắc song song ngược chiều ngay tại 2 cực của Van 12V
                                (Đầu có vạch trắng hướng về phía Chân NO / cực +12V)
```

> **Lưu ý mở rộng 2–6 van:** Relay dùng các chân an toàn `26, 27, 14, 25, 13, 18` *(DevKit; trên PCB 4 lớp dùng `ESP32-PICO-V3` thì kênh 6 là **`GPIO 19`**)*; cảm biến độ ẩm dùng đúng `6` chân **`ADC1`**: `34, 35, 32, 33, 36, 39`.
