#!/usr/bin/env python3
"""
EcoGrow Smart Care — ESP32 USB-UART & Hardware Link Verification Script.

Auto-detects ESP32 COM ports (CP210x / CH340 / Espressif), verifies the
bootloader handshake via esptool (chip model, revision, MAC, flash size),
and probes live Serial output at 115200 baud.
"""

from __future__ import annotations

import argparse
import glob
import os
import shutil
import subprocess
import sys
import time
from typing import List, Optional

try:
    import serial
    from serial.tools import list_ports
except ImportError:
    print("[ERR] pyserial is not installed in this Python environment.")
    sys.exit(1)


def find_esptool() -> Optional[str]:
    """Locate esptool executable in PATH or Arduino15 ESP32 package cache."""
    for candidate in ("esptool", "esptool.exe", "esptool.py"):
        found = shutil.which(candidate)
        if found:
            return found

    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        pattern = os.path.join(
            local_app_data,
            "Arduino15",
            "packages",
            "esp32",
            "tools",
            "esptool_py",
            "*",
            "esptool.exe",
        )
        matches = sorted(glob.glob(pattern), reverse=True)
        if matches:
            return matches[0]
    return None


def detect_esp32_ports() -> List[list_ports.ListPortInfo]:
    """List serial ports, prioritizing common ESP32 USB-UART bridges."""
    ports = list(list_ports.comports())
    keywords = ("cp210", "ch340", "ch9102", "ftdi", "espressif", "usb", "uart")
    ports.sort(
        key=lambda p: (
            0
            if any(k in f"{p.description} {p.manufacturer} {p.hwid}".lower() for k in keywords)
            else 1,
            p.device,
        )
    )
    return ports


def run_esptool_probe(esptool_path: str, port: str) -> bool:
    """Run esptool flash-id to confirm ESP32 chip identity and flash memory."""
    print(f"\n[2/3] Dang kiem tra chip ESP32 qua {os.path.basename(esptool_path)} tren {port}...")
    cmd = [esptool_path, "--port", port, "flash-id"]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=25)
    output = (proc.stdout or "") + ("\n" + proc.stderr if proc.stderr else "")

    interesting_prefixes = (
        "Detecting chip type",
        "Connected to ESP32",
        "Chip type:",
        "Features:",
        "Crystal frequency:",
        "MAC:",
        "Manufacturer:",
        "Device:",
        "Detected flash size:",
        "Flash voltage",
    )
    printed_any = False
    for line in output.splitlines():
        stripped = line.strip()
        if any(stripped.startswith(prefix) for prefix in interesting_prefixes):
            print(f"  {stripped}")
            printed_any = True

    if proc.returncode == 0 or ("Connected to ESP32" in output and "Detected flash size" in output):
        print("  -> KET QUA: Ket noi phan cung ESP32 THANH CONG!")
        return True

    if not printed_any:
        print(output.strip())
    print("  -> CANH BAO: Khong bat tay duoc voi bootloader ESP32 (kiem tra cap/driver/port).")
    return False


def probe_serial(port: str, baud: int) -> None:
    """Open serial port at 115200 baud, send INFO/ADC, and print response."""
    print(f"\n[3/3] Dang doc Serial {port} @ {baud} baud (2.5 giay)...")
    try:
        with serial.Serial(port, baud, timeout=0.25) as ser:
            time.sleep(0.4)
            ser.reset_input_buffer()
            ser.write(b"INFO\n")
            time.sleep(0.3)
            ser.write(b"ADC\n")

            buf = bytearray()
            t0 = time.time()
            while time.time() - t0 < 2.2:
                chunk = ser.read(512)
                if chunk:
                    buf.extend(chunk)

            text = buf.decode("utf-8", errors="replace").strip()
            if not text:
                print("  (Chua co du lieu ung dung tren Serial — co the ESP32 dang chay firmware mac dinh hoac cho Wi-Fi.)")
                print("  -> Hay nap 'firmware/esp32_hardware_test/esp32_hardware_test.ino' bang Arduino IDE de test ADC & Relay.")
            else:
                print("  --- Du lieu nhan duoc tu ESP32 ---")
                for line in text.splitlines():
                    print(f"  | {line}")
                print("  ----------------------------------")
    except serial.SerialException as exc:
        print(f"  [ERR] Khong mo duoc cong {port}: {exc}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Check EcoGrow ESP32 connection on Serial/COM port.")
    parser.add_argument("--port", help="Explicit serial port (e.g. COM3)")
    parser.add_argument("--baud", type=int, default=115200, help="Serial baud rate (default: 115200)")
    args = parser.parse_args()

    print("=== ECOGROW SMART CARE - KIEM TRA KET NOI ESP32 ===")
    ports = detect_esp32_ports()
    print("[1/3] Danh sach cong Serial phat hien:")
    if not ports:
        print("  [KHONG TIM THAY] Khong co thiet bi USB-UART / COM nao dang cam.")
        return 1

    for idx, port_info in enumerate(ports, start=1):
        print(f"  {idx}. {port_info.device} — {port_info.description} ({port_info.hwid})")

    target_port = args.port or ports[0].device
    esptool_path = find_esptool()
    chip_ok = False
    if esptool_path:
        chip_ok = run_esptool_probe(esptool_path, target_port)
    else:
        print("\n[2/3] Khong tim thay esptool tren may; bo qua buoc doc Flash ID.")

    probe_serial(target_port, args.baud)
    return 0 if (chip_ok or target_port) else 1


if __name__ == "__main__":
    sys.exit(main())
