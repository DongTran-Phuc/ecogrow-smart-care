# Hướng dẫn Quy trình Làm việc Chuẩn — EcoGrow Smart Care (v2)

> **Mục đích tài liệu:** Giải thích rạch ròi cách hệ thống (cả **ESP32** lẫn **Web Dashboard**) ra quyết định đóng/mở van theo từng chế độ và từng tình huống thời tiết trong ngày — giúp bạn nắm chính xác logic vận hành, không bị hiểu nhầm giữa các chế độ, và kiểm thử đúng cách trên giao diện giả lập.

---

## 1. Phân biệt 3 Chế độ Vận hành (Đã chuẩn hóa đồng bộ)

| Chế độ | Khi nào kích hoạt tưới? | Có tự chỉnh theo độ ẩm đất & thời tiết không? | Hàng đợi 1 van/lúc & Chống lỗi $\Delta Moisture$ |
|---|---|---|---|
| **1. Tự động thông minh (`Smart Auto`)** *(Khuyến nghị)* | **Chạy theo Lịch hẹn** (sáng sớm/chiều mát). Ngoài lịch **chỉ tưới chêm khẩn cấp** nếu đất tụt quá sâu **`<= 25%`**. | **Có:**<br>- Đất đã đủ ẩm (`>= maxMoisture`) hoặc phát hiện mưa $\rightarrow$ **bỏ qua**.<br>- Dự báo mưa `>= 60%` + đất `< minMoisture` $\rightarrow$ **tưới mồi 1/3** rồi chờ mưa 60p.<br>- Trời nóng `> 34°C` $\rightarrow$ **+25%** thời lượng; mát ẩm $\rightarrow$ **-30%**.<br>- **Khóa trưa nắng gắt (`11:00–14:59` khi `> 33°C`)** áp dụng cho lịch thường (riêng tưới khẩn cấp `<= 25%` vẫn chạy ngay để cứu cây). | **Luôn bật** |
| **2. Theo lịch hẹn cố định (`Scheduled`)** | Chạy đúng **giờ & thứ** trong lịch (vẫn cứu cây khẩn cấp ngay nếu `<= 25%`). | **Không:** Mở đúng số phút bạn cài trong lịch (không nhân hệ số nóng/lạnh, không chia 1/3). | **Luôn bật** |
| **3. Thủ công (`Manual`)** | Chỉ khi **bạn bấm nút bật/tắt van trực tiếp** trên Web (hoặc nút dừng khẩn cấp). | **Không** | Vẫn giữ trần an toàn `MAX_VALVE_ON_TIME` (`30p`) & Watchdog `8s` |

> **Điểm mấu chốt đã sửa so với bản v1 cũ:**
> - Trước đây, chế độ *Tự động thông minh* tự bật van bất cứ lúc nào đất `< minMoisture` (kể cả 12h trưa nắng hoặc 10h đêm), dẫn đến nguy cơ cháy lá hoặc nấm rễ.
> - Hiện tại, *Tự động thông minh* lấy **Lịch hẹn sáng/chiều làm khung chính**, kết hợp **cảm biến ẩm đất + dự báo thời tiết** để tăng/giảm/hoãn/tưới mồi 1/3, và **khóa bảo vệ giờ trưa nắng gắt (`11h–14h`, `> 33°C`)** cho lịch thường (riêng tình huống khẩn cấp đất kiệt `<= 25%` được phép vượt khóa để cứu rễ kịp thời).

---

## 2. Sơ đồ Luồng Ra Quyết Định Hoàn Chỉnh

```mermaid
flowchart TD
    A["Đến giờ Lịch hẹn<br/>hoặc Đất <= 25% (Khẩn cấp)"] --> B{"Có vùng nào đang<br/>FAULT_LOCKED?"}
    B -- Có --> Z1["Chặn tưới, chờ người dùng<br/>kiểm tra & bấm Reset lỗi"]
    B -- Không --> K{"Là tưới khẩn cấp<br/>(Đất <= 25%)?"}
    K -- Có --> D
    K -- Không --> C{"Đang trưa nắng gắt?<br/>(11h–14h & > 33°C)"}
    C -- Có --> Z2["Hoãn lịch thường để chống cháy lá"]
    C -- Không --> D{"Van đóng & ẩm tự tăng<br/>(Phát hiện mưa phần mềm)?"}
    D -- Có --> Z3["Bỏ qua chu kỳ (Đang/vừa mưa)"]
    D -- Không --> E{"Chế độ Tự động thông minh<br/>& Đất >= maxMoisture?"}
    E -- Có --> Z4["Bỏ qua (Đất đã đủ ẩm)"]
    E -- Không --> F["Đưa vào Hàng đợi tuần tự<br/>(Chỉ mở 1 van tại 1 thời điểm)"]

    F --> G{"Dự báo mưa >= ngưỡng (60%)<br/>VÀ Đất < minMoisture?"}
    G -- Không --> H1["Tưới bình thường 100%<br/>(Bù +25% nếu >34°C, chặn trần 30p)"]
    G -- Có --> H2["Tưới mồi 1/3 thời lượng<br/>(Tối thiểu 2 phút)"]

    H1 --> I["Đóng van → Chờ ngấm 12 phút<br/>(INFILTRATION_DELAY)"]
    H2 --> I

    I --> J{"Độ ẩm có tăng tối thiểu<br/>MIN_MOISTURE_DELTA (4%)?"}
    J -- Không (Lần 1) --> K1["Cảnh báo Warning<br/>Chờ 30 phút → Tự thử lại lần 2"]
    J -- Không (Lần 2) --> K2["FAULT_LOCKED: Ngắt hết van<br/>Báo đỏ yêu cầu kiểm tra"]
    J -- Có --> L{"Chu kỳ vừa rồi là<br/>Tưới mồi 1/3?"}

    L -- Không --> DONE1["Hoàn tất chu kỳ → IDLE"]
    L -- Có --> M["Chờ mưa tối đa 60 phút<br/>(Rain Headroom)"]

    M --> N1{"Ẩm đạt >= maxMoisture?"}
    N1 -- Có --> DONE2["Mưa thật đã rơi → Hủy 2/3, IDLE"]
    N1 -- Không --> N2{"% dự báo mưa tụt < 60%?"}
    N2 -- Có --> O["Xả sớm nốt 2/3 còn lại → IDLE"]
    N2 -- Không --> N3{"Đã hết đủ 60 phút?"}
    N3 -- Có --> DONE3["Dừng ở 1/3 (Rain Headroom)<br/>Chừa khoảng trống đón mưa chống úng"]
```

---

## 3. Bảy Kịch Bản Thực Tế Theo Từng Khung Giờ Trong Ngày

Giả sử bạn cài bồn hoa/sân cỏ ở chế độ **Tự động thông minh**, ngưỡng **`40% – 70%`**, lịch hẹn **`06:00` sáng (10 phút)**, ngưỡng khô khẩn cấp **`25%`**:

| # | Khung giờ & Tình huống thực tế | Hệ thống làm gì? | Lý do |
|---|---|---|---|
| **1** | **06:00 sáng — Trời nắng ráo (`30°C`, mưa `10%`), đất `36%`** | Mở van tưới **100%** (10 phút, hoặc ngắt sớm nếu chạm `70%`). Sau đó chờ `12p` kiểm tra $\Delta Moisture \ge 4\%$. | Đất cần nước (`< 40%`), không có nguy cơ mưa. |
| **2** | **06:00 sáng — Dự báo mưa `80%`, đất đang khô `32%`** | Chỉ **Tưới mồi 1/3** (~3 phút 20 giây) $\rightarrow$ chờ ngấm `12p` kiểm tra lỗi $\rightarrow$ chờ mưa tối đa `60p`. | Cứu cây nếu dự báo sai, nhưng không tưới đẫm để tránh úng nếu mưa ập tới. |
| **3** | **Trong lúc chờ mưa `60p` (của kịch bản #2):**<br>- *Mưa đổ xuống, đất lên `72%`*<br>- *Trời tạnh, % mưa hạ còn `20%`*<br>- *Hết `60p` dự báo vẫn `80%`, chưa mưa* | <br>- Hủy `2/3` còn lại.<br>- **Xả sớm `2/3` còn lại ngay.**<br>- Dừng hẳn ở `1/3` (*Rain Headroom*). | <br>- Đủ ẩm rồi.<br>- Hết nguy cơ mưa.<br>- Chừa đất đón mưa; nếu chiều vẫn khô sẽ tự bù ở lịch kế tiếp hoặc mốc `25%`. |
| **4** | **12:00 trưa — Trời nắng gắt `36°C`, đất tụt nhẹ `38%`** | **Hoãn lịch thường** nếu lỡ đặt lịch vào khung `11:00–14:59` (`> 33°C`). *(Nếu đất tụt kiệt `<= 25%`, hệ thống vẫn cho **tưới khẩn cấp** ngay để cứu rễ.)* | Chống cháy lá cho lịch thường; ưu tiên cứu cây nếu khô khẩn cấp. |
| **5** | **15:00 chiều — Nắng nóng kéo dài làm đất tụt sâu xuống `22%` (`<= 25%`)** | Tự động kích hoạt **Tưới chêm khẩn cấp** ngoài lịch (nhân hệ số `+25%` vì `> 34°C`). | Cứu cây kịp thời khi khô bất thường ngoài khung giờ hẹn. |
| **6** | **22:00 đêm — Đất giảm nhẹ xuống `38%` (vẫn trên `25%`)** | **Van giữ đóng hoàn toàn.** Chờ tới lịch `06:00` sáng hôm sau. | Tránh tưới đêm gây đọng ẩm kéo dài, phát sinh nấm rễ & thối hoa. |
| **7** | **Mất Wi-Fi / Internet, hoặc Van bị kẹt / Bồn hết nước** | - **Mất Wi-Fi:** Lịch, đọc ẩm, hàng đợi, failsafe vẫn chạy bình thường tại ESP32 (dùng cache thời tiết gần nhất hoặc logic thuần cảm biến đất).<br>- **Không tăng ẩm sau `12p`:** Cảnh báo lần 1, chờ `30p` thử lại. Lỗi lần 2 $\rightarrow$ `FAULT_LOCKED`, ngắt hết van, chờ người kiểm tra & bấm Reset trên Web. | Đảm bảo **Offline-first** tuyệt đối và bảo vệ máy bơm/van/vườn khi có sự cố cơ khí. |

---

## 4. Cách Tự Kiểm Thử Từng Kịch Bản Trên Web Dashboard

Vào tab **Chế độ Giả lập** (công tắc bật **ON**), bạn có thể bấm thử ngay toàn bộ quy trình v2 mà không cần chờ đúng giờ trong ngày:

1. **Test tưới bình thường + Kiểm tra ngấm `12p`:**
   - Bấm **`Đất khô 22% (Tưới thường)`** $\rightarrow$ Van 1 chuyển sang `Đang tưới đủ 100%` $\rightarrow$ bấm **`Tua nhanh +15 phút`** để xem van đóng, chuyển sang `Chờ nước ngấm`, rồi về `Sẵn sàng` khi ẩm tăng đạt $\Delta \ge 4\%$.
2. **Test tưới mồi `1/3` & 3 kết cục chờ mưa:**
   - Bấm **`Mưa 80% + Khô (Mồi 1/3)`** $\rightarrow$ Van 1 chạy `Tưới mồi 1/3` $\rightarrow$ bấm **`Tua nhanh +15 phút`** $\rightarrow$ Van 1 vào `Chờ mưa (Rain Headroom)`:
     - Bấm **`% Mưa tụt 20% (Xả 2/3)`** để test xả sớm.
     - Hoặc bấm **`Mưa thật (Ẩm tự tăng)`** để test hủy `2/3`.
     - Hoặc bấm **`Tua nhanh +15 phút`** vài lần tới hết `60p` để thấy hệ thống tự dừng ở `1/3`.
3. **Test phát hiện lỗi 2 nấc (thay cảm biến lưu lượng):**
   - Bấm **`Lỗi tắc van / Hết nước`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** (qua `12p` ngấm) $\rightarrow$ hiện cảnh báo vàng **Lỗi 1 — Chờ thử lại (`30p`)** $\rightarrow$ bấm **`Tua nhanh +15 phút`** 2 lần để tự thử lại lần 2 rồi tua tiếp $\rightarrow$ hệ thống chuyển sang **`KHÓA LỖI — Cần kiểm tra`** và hiện thanh cảnh báo đỏ toàn trang. Bấm **`Xác nhận & Reset lỗi`** để mở khóa lại.
4. **Test lỗi phần cứng cảm biến (Tầng 1):**
   - Bấm **`Lỗi đứt dây ADC (= 0)`** $\rightarrow$ Van 3 khóa cứng ngay lập tức với mã `ADC_LOW`.
