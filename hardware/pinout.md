# Sơ đồ chân & Đấu nối phần cứng (EcoGrow Smart Care)

## 1. Sơ đồ khối đấu nối tổng thể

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
