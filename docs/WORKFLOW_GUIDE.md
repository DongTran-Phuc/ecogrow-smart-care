# Hướng dẫn Vận hành & Kiểm thử Quy trình — EcoGrow Smart Care

> **Mục đích tài liệu:** Hướng dẫn người vận hành phân biệt rõ 3 chế độ làm việc của van, cách chuyển đổi giữa **Chế độ Thực tế (EMQX)** và **Chế độ Giả lập**, luồng ra quyết định trong ngày và các bước kiểm thử từng kịch bản trên Web Dashboard.

---

## 1. Đăng nhập Thực tế vs Dùng thử Giả lập

Khi mở Web Dashboard ([https://ecogrow-smart-care.netlify.app](https://ecogrow-smart-care.netlify.app)):
- **Mặc định hệ thống vào Chế độ Thực tế** ở màn hình Đăng nhập đầu tiên (không điền sẵn tài khoản/mật khẩu cũ):
  - Nhập **Tài khoản** và **Mật khẩu** EMQX của bạn rồi bấm **Đăng nhập** $\rightarrow$ Web kết nối ngầm tới máy chủ EMQX Cloud TLS và tự đồng bộ toàn bộ cấu hình van/lịch đã lưu từ lần trước (`app/config`).
  - Có nút **Đăng xuất** ở góc trên bên phải, trong mục **Cài đặt → Hệ thống** và cuối thanh menu trái để thoát ra màn hình đăng nhập bất kỳ lúc nào.
- **Dùng thử Chế độ Giả lập:** Bấm **Dùng thử Chế độ Giả lập** trên trang đăng nhập (hoặc bật công tắc trong tab **Chế độ Giả lập**) để chạy thử toàn bộ thuật toán v2 trên trình duyệt. Khi tắt công tắc Giả lập, toàn bộ van mẫu, lịch mẫu và biểu đồ thử nghiệm bị xóa sạch ngay để không lẫn với dữ liệu thật từ ESP32.

---

## 2. Phân biệt 3 Chế độ Vận hành của từng Van

| Chế độ | Điều kiện áp dụng | Khi nào mở van? | Tự chỉnh theo ẩm đất & thời tiết? | Hàng đợi 1 van/lúc & Chống lỗi $\Delta Moisture$ |
|---|---|---|---|---|
| **1. Tự động thông minh (`Smart Auto`)** *(Khuyến nghị)* | **Bắt buộc van có gắn cảm biến ẩm đất.** *(Van không cảm biến bị khóa khỏi chế độ này.)* | **Chạy theo Lịch hẹn** làm khung chính. Ngoài lịch **chỉ tưới chêm khẩn cấp** nếu đất tụt sâu **`<= 25%`**. | **Có:**<br>- Đất đủ ẩm (`>= maxMoisture`) hoặc phát hiện mưa $\rightarrow$ **bỏ qua**.<br>- Dự báo mưa `>= 70%` + đất `< minMoisture` $\rightarrow$ **tưới mồi `1/3`** rồi chờ mưa `60p`.<br>- Nóng `> 34°C` $\rightarrow$ **+25%** thời lượng; mát ẩm $\rightarrow$ **-30%**.<br>- **Khóa trưa nắng gắt (`11:00–14:59`, `> 33°C`)** cho lịch thường (riêng khẩn cấp `<= 25%` vẫn chạy ngay). | **Luôn bật** |
| **2. Theo lịch cố định (`Scheduled`)** | Dùng cho mọi van, là chế độ bắt buộc của **van không gắn cảm biến**. | Chạy đúng **giờ & thứ** đã hẹn trong tab Lịch tưới *(nếu có cảm biến vẫn cứu khẩn cấp khi `<= 25%`)*. | **Không:** Mở đúng số phút cài sẵn (không nhân hệ số thời tiết, không tưới mồi `1/3`). | **Luôn bật** *(riêng van không cảm biến bỏ qua bước kiểm tra $\Delta Moisture$)* |
| **3. Thủ công (`Manual`)** | Bật/tắt trực tiếp trên thẻ van hoặc nút **Dừng tất cả** khẩn cấp. | Ngay lúc người dùng thao tác trên Web. | **Không** | Giữ trần cứng `MAX_VALVE_ON_TIME` (`30p`) & Watchdog `8s` |

---

## 3. Sơ đồ Luồng Ra Quyết Định Hàng Ngày

```mermaid
flowchart TD
    A["Đến giờ Lịch hẹn<br/>hoặc Đất <= 25% (Khẩn cấp)"] --> B{"Có vùng nào đang<br/>FAULT_LOCKED?"}
    B -- Có --> Z1["Chặn tưới, chờ người dùng<br/>kiểm tra & bấm Reset lỗi"]
    B -- Không --> K{"Là tưới khẩn cấp<br/>(Đất <= 25%)?"}
    K -- Có --> D
    K -- Không --> C{"Đang trưa nắng gắt?<br/>(11h–14h & > 33°C)"}
    C -- Có --> Z2["Hoãn lịch thường chống cháy lá"]
    C -- Không --> D{"Van đóng & ẩm tự tăng >= 4%<br/>(Phát hiện mưa phần mềm)?"}
    D -- Có --> Z3["Bỏ qua chu kỳ (Đang/vừa mưa)"]
    D -- Không --> E{"Chế độ Tự động thông minh<br/>& Đất >= maxMoisture?"}
    E -- Có --> Z4["Bỏ qua (Đất đã đủ ẩm)"]
    E -- Không --> F["Vào Hàng đợi tuần tự<br/>(Chỉ mở 1 van tại 1 thời điểm)"]

    F --> G{"Dự báo mưa >= ngưỡng (70%)<br/>VÀ Đất < minMoisture?"}
    G -- Không --> H1["Tưới bình thường 100%<br/>(Bù +25% nếu >34°C, trần 30p)"]
    G -- Có --> H2["Tưới mồi 1/3 thời lượng<br/>(Tối thiểu 2 phút)"]

    H1 --> I["Đóng van → Chờ ngấm 12 phút<br/>(INFILTRATION_DELAY)"]
    H2 --> I

    I --> J{"Độ ẩm tăng tối thiểu<br/>MIN_MOISTURE_DELTA (4%)?"}
    J -- Không (Lần 1) --> K1["Cảnh báo Warning<br/>Chờ 30 phút → Tự thử lại lần 2"]
    J -- Không (Lần 2) --> K2["FAULT_LOCKED: Ngắt hết van<br/>Báo đỏ yêu cầu kiểm tra"]
    J -- Có --> L{"Chu kỳ vừa rồi là<br/>Tưới mồi 1/3?"}

    L -- Không --> DONE1["Hoàn tất chu kỳ → IDLE"]
    L -- Có --> M["Chờ mưa tối đa 60 phút<br/>(Rain Headroom)"]

    M --> N1{"Ẩm đạt >= maxMoisture?"}
    N1 -- Có --> DONE2["Mưa thật đã rơi → Hủy 2/3, IDLE"]
    N1 -- Không --> N2{"% dự báo mưa tụt < 70%?"}
    N2 -- Có --> O["Xả sớm nốt 2/3 còn lại → IDLE"]
    N2 -- Không --> N3{"Đã hết đủ 60 phút?"}
    N3 -- Có --> DONE3["Dừng ở 1/3 (Rain Headroom)<br/>Chừa khoảng trống đón mưa chống úng"]
```

---

## 4. Bảy Kịch Bản Thực Tế Theo Khung Giờ Trong Ngày

Giả sử một vùng tưới cài **Tự động thông minh**, ngưỡng **`40% – 72%`**, lịch hẹn **`06:00` sáng (10 phút)**, ngưỡng khẩn cấp **`25%`**, ngưỡng mưa **`70%`**:

| # | Khung giờ & Tình huống thực tế | Hệ thống thực thi | Lý do |
|---|---|---|---|
| **1** | **06:00 sáng — Trời nắng ráo (`30°C`, mưa `10%`), đất `36%`** | Mở van tưới **100%** (10 phút, hoặc ngắt sớm nếu chạm `72%`) $\rightarrow$ chờ `12p` kiểm tra $\Delta Moisture \ge 4\%$. | Đất đang khô (`< 40%`), không có nguy cơ mưa. |
| **2** | **06:00 sáng — Dự báo mưa `80%` (`>= 70%`), đất khô `32%`** | Chỉ **Tưới mồi 1/3** (~3 phút 20 giây) $\rightarrow$ chờ ngấm `12p` $\rightarrow$ chờ mưa tối đa `60p`. | Cứu cây nếu dự báo sai, tránh úng rễ nếu mưa sắp tới. |
| **3** | **Trong 60p chờ mưa của kịch bản #2:**<br>- *Mưa thật rơi, đất lên `73%`*<br>- *Trời tạnh, % mưa tụt xuống `20%`*<br>- *Hết `60p`, dự báo vẫn `80%`* | <br>- Hủy `2/3` còn lại.<br>- **Xả sớm `2/3` còn lại ngay.**<br>- Dừng hẳn ở `1/3` (*Rain Headroom*). | <br>- Cây đã đủ ẩm.<br>- Hết nguy cơ mưa.<br>- Chừa độ rỗng đất đón mưa; nếu chiều kiệt sẽ tự bù ở lịch kế tiếp hoặc mốc `25%`. |
| **4** | **12:00 trưa — Nắng gắt `36°C`, đất giảm nhẹ `38%`** | **Hoãn lịch thường** vào khung `11:00–14:59` (`> 33°C`). *(Nếu tụt sâu `<= 25%`, hệ thống vẫn **tưới khẩn cấp** ngay.)* | Chống cháy lá cho lịch thường; ưu tiên cứu rễ khi khẩn cấp. |
| **5** | **15:00 chiều — Nắng nóng kéo dài làm đất tụt sâu xuống `22%`** | Tự kích hoạt **Tưới chêm khẩn cấp** ngoài lịch (cộng `+25%` vì `> 34°C`). | Cứu cây kịp thời khi khô bất thường ngoài giờ hẹn. |
| **6** | **22:00 đêm — Đất giảm nhẹ xuống `38%` (`> 25%`)** | **Van giữ đóng hoàn toàn**, chờ lịch `06:00` sáng hôm sau. | Tránh tưới đêm gây đọng ẩm kéo dài dễ nấm rễ. |
| **7** | **Mất Wi-Fi / Internet, hoặc Van kẹt / Hết nước** | - **Mất Wi-Fi:** Lịch, đọc ẩm, hàng đợi, failsafe vẫn chạy độc lập trên ESP32.<br>- **Không tăng ẩm sau `12p`:** Cảnh báo vàng lần 1, chờ `30p` thử lại. Lỗi lần 2 $\rightarrow$ `FAULT_LOCKED`, ngắt hết van chờ người dùng kiểm tra & Reset. | Đảm bảo **Offline-first** và bảo vệ hệ thống ống/van/bơm. |

---

## 5. Hướng dẫn Kiểm thử nhanh trên Tab Chế độ Giả lập

Vào tab **Chế độ Giả lập** (công tắc **ON**) để kiểm thử toàn bộ 4 nhóm kịch bản v2 ngay trên trình duyệt:

1. **Test tưới bình thường & kiểm tra ngấm `12p`:** Bấm **`Đất khô 22% (Tưới thường)`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** để xem van đóng, chuyển `Chờ nước ngấm` rồi về `Sẵn sàng` khi $\Delta Moisture \ge 4\%$.
2. **Test tưới mồi `1/3` & 3 kết cục chờ mưa:** Bấm **`Mưa 80% + Khô (Mồi 1/3)`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** để vào `Chờ mưa (Rain Headroom)`:
   - Thử **`% Mưa tụt 20% (Xả 2/3)`** để xả nốt `2/3`.
   - Hoặc thử **`Mưa thật (Ẩm tự tăng)`** để hủy `2/3`.
   - Hoặc bấm **`Tua nhanh +15 phút`** liên tiếp hết `60p` để thấy hệ thống dừng ở `1/3`.
3. **Test phát hiện lỗi 2 nấc (tắc van / hết nước):** Bấm **`Lỗi tắc van / Hết nước`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** (qua `12p` ngấm) thấy cảnh báo vàng **Lỗi 1 — Chờ thử lại (`30p`)** $\rightarrow$ tua nhanh thêm 2–3 lần để tự thử lại lần 2 rồi chuyển sang **`FAULT_LOCKED`** (hiện banner đỏ toàn trang) $\rightarrow$ bấm **`Xác nhận & Reset lỗi`**.
4. **Test lỗi đứt dây cảm biến (Tầng 1):** Bấm **`Lỗi đứt dây ADC (= 0)`** $\rightarrow$ van khóa cứng ngay lập tức với mã `ADC_LOW`.
5. **Test biểu đồ thời gian tưới 7 ngày:** Mở hoặc giả lập van chạy, sau đó kiểm tra tab **Biểu đồ & Nhật ký** hiển thị **Tổng thời gian tưới 7 ngày qua (Phút)**.
