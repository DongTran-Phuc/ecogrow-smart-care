# Hướng dẫn Vận hành & Kiểm thử Quy trình — EcoGrow Smart Care

> **Mục đích tài liệu:** Hướng dẫn người vận hành phân biệt rõ 3 chế độ làm việc của van, cách chuyển đổi giữa **Chế độ Thực tế (EMQX)** và **Chế độ Giả lập**, luồng ra quyết định trong ngày và các bước kiểm thử từng kịch bản trên Web Dashboard.

---

## 1. Đăng nhập Thực tế vs Dùng thử Giả lập

Khi mở Web Dashboard ([https://egrow32.pages.dev](https://egrow32.pages.dev) hoặc [https://egrow32.netlify.app](https://egrow32.netlify.app)):
- **Mặc định hệ thống vào Chế độ Thực tế** ở màn hình Đăng nhập đầu tiên (không điền sẵn tài khoản/mật khẩu cũ):
  - Nhập **Tài khoản** và **Mật khẩu** EMQX của bạn rồi bấm **Đăng nhập** $\rightarrow$ Web kết nối ngầm tới máy chủ EMQX Cloud TLS và tự đồng bộ toàn bộ cấu hình van/lịch đã lưu từ lần trước (`app/config`).
  - Có nút **Đăng xuất** ở góc trên bên phải, trong mục **Cài đặt → Hệ thống** và cuối thanh menu trái để thoát ra màn hình đăng nhập bất kỳ lúc nào.
- **Dùng thử Chế độ Giả lập:** Bấm **Dùng thử Chế độ Giả lập** trên trang đăng nhập (hoặc bật công tắc trong tab **Chế độ Giả lập**) để chạy thử toàn bộ thuật toán v2 trên trình duyệt. Khi vào Giả lập, hệ thống tự động tạo sẵn **4 lịch tưới mặc định** cho 3 van mẫu hiển thị rõ trong tab **Lịch tưới** (Van 1: `06:00`; Van 2: `06:15` & `17:15`; Van 3: `06:30`). Khi tắt công tắc Giả lập, toàn bộ van mẫu, lịch mẫu và biểu đồ thử nghiệm bị xóa sạch ngay để không lẫn với dữ liệu thật từ ESP32.

---

## 2. Phân biệt 3 Chế độ Vận hành của từng Van

| Chế độ | Điều kiện áp dụng | Khi nào mở van? | Tự chỉnh theo ẩm đất & thời tiết? | Hàng đợi 1 van/lúc & Chống lỗi $\Delta Moisture$ |
|---|---|---|---|---|
| **1. Tự động thông minh (`Smart Auto`)** *(Khuyến nghị)* | **Bắt buộc van có gắn cảm biến ẩm đất.** *(Van không cảm biến bị khóa khỏi chế độ này.)* | **Chạy theo Lịch hẹn** làm khung chính. Ngoài lịch **chỉ tưới chêm khẩn cấp** nếu đất tụt sâu **`<= 25%`**. | **Có:**<br>- Đất đủ ẩm (`>= maxMoisture`) hoặc phát hiện mưa $\rightarrow$ **bỏ qua**.<br>- Dự báo mưa `>= 70%` + đất `< minMoisture` $\rightarrow$ **tưới mồi `1/3`** rồi chờ mưa `60p`.<br>- Nóng `> 34°C` $\rightarrow$ **+25%** thời lượng; mát ẩm $\rightarrow$ **-30%**.<br>- **Khóa trưa nắng gắt (`11:00–14:59`, `> 33°C`)** cho lịch thường (riêng khẩn cấp `<= 25%` vẫn chạy ngay). | **Luôn bật** |
| **2. Theo lịch cố định (`Scheduled`)** | Dùng cho mọi van, là chế độ bắt buộc của **van không gắn cảm biến**. | Chạy đúng **giờ & thứ** đã hẹn trong tab Lịch tưới *(nếu có cảm biến vẫn cứu khẩn cấp khi `<= 25%`)*. | **Không:** Mở đúng số phút cài sẵn (không nhân hệ số thời tiết, không tưới mồi `1/3`). | **Luôn bật** *(riêng van không cảm biến bỏ qua bước kiểm tra $\Delta Moisture$)* |
| **3. Thủ công (`Manual`)** | Bật/tắt trực tiếp trên thẻ van hoặc nút **Dừng tất cả** khẩn cấp màu đỏ. | Ngay lúc người dùng thao tác trên Web. | **Không** | **Dừng tất cả `15p`** có ưu tiên cao nhất (khóa mọi van kể cả bật tay/cứu hạn); trần cứng `MAX_VALVE_ON_TIME` (`30p`) & Watchdog `8s` |

---

## 3. Sơ đồ Luồng Ra Quyết Định Hàng Ngày

```mermaid
flowchart TD
    S0["Nút Dừng tất cả (15p)<br/>Slide-to-Confirm"] --> Z0["Ưu tiên #1: Đóng hết van<br/>Khóa tay/lịch/cứu hạn (đếm ngược offline)<br/>Hết giờ kiểm tra lại độ ẩm rồi chạy tiếp"]
    A["Đến giờ Lịch hẹn<br/>hoặc Đất <= 25% (Khẩn cấp)"] --> B{"Đang Dừng 15p hoặc<br/>FAULT_LOCKED?"}
    B -- Có --> Z1["Chặn tưới (nếu FAULT_LOCKED chờ Reset lỗi)"]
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
    J -->|"Không (Lần 1)"| K1["Cảnh báo Warning<br/>Chờ 30 phút → Tự thử lại lần 2"]
    J -->|"Không (Lần 2)"| K2["FAULT_LOCKED: Ngắt hết van<br/>Báo đỏ yêu cầu kiểm tra"]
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

## 4. Quy trình Dừng khẩn cấp, Ngưỡng ẩm `≥ 10%` & Hiệu chuẩn cảm biến 2 điểm

1. **Dừng tất cả `15` phút (`Emergency Stop`):**
   - Bấm nút **Dừng tất cả** (màu đỏ chữ trắng) → trượt **Slide-to-Confirm** để kích hoạt khóa `15` phút. Đồng hồ đếm ngược chữ trắng hiện ngay trên nút.
   - Trong `15` phút, **không mở được bất kỳ van nào** (kể cả bật tay, lịch hay cứu hạn `≤ 25%`). ESP32 tự đếm ngược offline kể cả khi mất Wi-Fi/EMQX.
   - Muốn mở sớm → bấm lại nút đang đếm ngược → trượt **Slide-to-Confirm** để hủy khóa.
   - Khi hết giờ hoặc hủy sớm: hệ thống **kiểm tra lại điều kiện độ ẩm / mưa / trưa nắng** rồi mới tiếp tục các lệnh chờ/đang tưới dở (vùng đã đủ ẩm tự hủy về `IDLE`, vùng đang `FAULT_LOCKED` vẫn giữ nguyên khóa).
2. **Chỉnh ngưỡng ẩm đồng nhất (chênh tối thiểu `≥ 10%`):**
   - Trong **Cài đặt van**, chọn giống cây/nhóm ẩm sẽ **tự động đồng bộ** xuống 2 thanh trượt và thời lượng mở nhanh. Nếu bạn kéo tay, nhãn chuyển sang *Ngưỡng tùy chỉnh* (có nút *Đặt lại theo cây*).
   - Cả Web và ESP32 đều **chặn cứng không cho cài khoảng chênh `< 10%`** (có thông báo nhắc ngay trên Web) để lọc nhiễu cảm biến `±2–4%` và tránh báo lỗi giả.
3. **Hiệu chuẩn cảm biến độ ẩm đất 2 điểm (theo từng van có cảm biến):**
   - **Bước 1:** Giữ đầu dò khô ngoài không khí → bấm **`Đo không khí (0%)`**.
   - **Bước 2:** Nhúng đầu dò vào cốc nước **chỉ đến vạch trắng** (giữ khô phần linh kiện/mạch phía trên) → bấm **`Đo cốc nước (100%)`**.
   - **Bỏ qua:** Nếu không hiệu chuẩn, bấm **`Bỏ qua / Mặc định`** — hệ thống tự chạy mốc chuẩn **`3200` (khô) / `1200` (ướt)**.
   - Ràng buộc hợp lệ: giá trị nằm trong `100..4000` và `Khô ≥ Ướt + 300`; mốc hiệu chuẩn được lưu bền vào NVS trên ESP32 (`zX_dry` / `zX_wet`).

---

## 5. Bảy Kịch Bản Thực Tế Theo Khung Giờ Trong Ngày

Giả sử một vùng tưới cài **Tự động thông minh**, ngưỡng **`40% – 72%`**, lịch hẹn **`06:00` sáng (10 phút)**, ngưỡng khẩn cấp **`25%`**, ngưỡng mưa **`70%`**:

| # | Khung giờ & Tình huống thực tế | Hệ thống thực thi | Lý do |
|---|---|---|---|
| **1** | **06:00 sáng — Trời nắng ráo (`30°C`, mưa `10%`), đất `36%`** | Mở van tưới **100%** (10 phút, hoặc ngắt sớm nếu chạm `72%`) $\rightarrow$ chờ `12p` kiểm tra $\Delta Moisture \ge 4\%$. | Đất đang khô (`< 40%`), không có nguy cơ mưa. |
| **2** | **06:00 sáng — Dự báo mưa `80%` (`>= 70%`), đất khô `32%`** | Chỉ **Tưới mồi 1/3** (~3 phút 20 giây) $\rightarrow$ chờ ngấm `12p` $\rightarrow$ chờ mưa tối đa `60p`. | Cứu cây nếu dự báo sai, tránh úng rễ nếu mưa sắp tới. |
| **3** | **Trong 60p chờ mưa của kịch bản #2:**<br>- *Mưa thật rơi, đất lên `73%`*<br>- *Trời tạnh, % mưa tụt xuống `20%`*<br>- *Hết `60p`, dự báo vẫn `80%`* | <br>- Hủy `2/3` còn lại.<br>- **Xả sớm `2/3` còn lại ngay.**<br>- Dừng hẳn ở `1/3` (*Rain Headroom*). | <br>- Cây đã đủ ẩm.<br>- Hết nguy cơ mưa.<br>- Chừa độ rỗng đất đón mưa; nếu chiều kiệt sẽ tự bù ở lịch kế tiếp hoặc mốc `25%`. |
| **4** | **12:00 trưa — Nắng gắt `36°C`, đất giảm nhẹ `38%`** | **Hoãn lịch thường** vào khung `11:00–14:59` (`> 33°C`). *(Nếu tụt sâu `<= 25%`, hệ thống vẫn **tưới khẩn cấp** ngay.)* | Chống cháy lá cho lịch thường; ưu tiên cứu rễ khi khẩn cấp. |
| **5** | **15:00 chiều — Nắng nóng kéo dài làm đất tụt sâu xuống `22%`** | Tự kích hoạt **Tưới chêm khẩn cấp** ngoài lịch (cộng `+25%` vì `> 34°C`). | Cứu cây kịp thời khi khô bất thường ngoài giờ hẹn. |
| **6** | **22:00 đêm — Đất giảm nhẹ xuống `38%` (`> 25%`)** | **Van giữ đóng hoàn toàn**, chờ lịch `06:00` sáng hôm sau. | Tránh tưới đêm gây đọng ẩm kéo dài dễ nấm rễ. |
| **7** | **Mất Wi-Fi / Internet, hoặc Van kẹt / Hết nước** | - **Mất Wi-Fi:** Lịch, đọc ẩm, hàng đợi, dừng khẩn cấp `15p`, failsafe vẫn chạy độc lập trên ESP32.<br>- **Không tăng ẩm sau `12p`:** Cảnh báo vàng lần 1, chờ `30p` thử lại. Lỗi lần 2 $\rightarrow$ `FAULT_LOCKED`, ngắt hết van chờ người dùng kiểm tra & Reset. | Đảm bảo **Offline-first** và bảo vệ hệ thống ống/van/bơm. |

---

## 6. Hướng dẫn Kiểm thử nhanh trên Tab Chế độ Giả lập

Vào tab **Chế độ Giả lập** (công tắc **ON**) để kiểm thử toàn bộ kịch bản v2 ngay trên trình duyệt:

1. **Test tưới bình thường & kiểm tra ngấm `12p`:** Bấm **`Đất khô 22% (Tưới thường)`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** để xem van đóng, chuyển `Chờ nước ngấm` rồi về `Sẵn sàng` khi $\Delta Moisture \ge 4\%$.
2. **Test tưới mồi `1/3` & 3 kết cục chờ mưa:** Bấm **`Mưa 80% + Khô (Mồi 1/3)`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** để vào `Chờ mưa (Rain Headroom)`:
   - Thử **`% Mưa tụt 20% (Xả 2/3)`** để xả nốt `2/3`.
   - Hoặc thử **`Mưa thật (Ẩm tự tăng)`** để hủy `2/3`.
   - Hoặc bấm **`Tua nhanh +15 phút`** liên tiếp hết `60p` để thấy hệ thống dừng ở `1/3`.
3. **Test Dừng tất cả `15p`:** Bấm **`Dừng tất cả`** → trượt xác nhận → thấy nút đỏ đếm ngược chữ trắng và mọi công tắc van bị khóa → bấm **`Tua nhanh +15 phút`** hoặc trượt hủy sớm để xem lệnh chờ được kiểm tra lại điều kiện rồi chạy tiếp.
4. **Test khóa chênh `< 10%` & Hiệu chuẩn cảm biến 2 điểm:** Mở **Cài đặt van** → kéo 2 thanh trượt sát nhau thấy bị chặn ở mức chênh `10%` kèm thông báo → bấm **`Đo không khí (0%)`** / **`Đo cốc nước (100%)`** xem nhãn *Đã hiệu chuẩn* → bấm **`Bỏ qua / Mặc định`** để quay về `3200 / 1200`.
5. **Test phát hiện lỗi 2 nấc (tắc van / hết nước):** Bấm **`Lỗi tắc van / Hết nước`** $\rightarrow$ bấm **`Tua nhanh +15 phút`** (qua `12p` ngấm) thấy cảnh báo vàng **Lỗi 1 — Chờ thử lại (`30p`)** $\rightarrow$ tua nhanh thêm 2–3 lần để tự thử lại lần 2 rồi chuyển sang **`FAULT_LOCKED`** (hiện banner đỏ toàn trang) $\rightarrow$ bấm **`Xác nhận & Reset lỗi`**.
6. **Test lỗi đứt dây cảm biến (Tầng 1):** Bấm **`Lỗi đứt dây ADC (= 0)`** $\rightarrow$ van khóa cứng ngay lập tức với mã `ADC_LOW`.
7. **Test lịch sử 31 ngày, bộ chọn lịch tối đa 7 ngày & độ ẩm 1 giờ/lần:** Mở tab **Biểu đồ & Nhật ký**:
   - Bấm **`Chọn lịch`**: kiểm tra các ngày có dữ liệu hiển thị **rõ nét kèm chấm xanh**, các ngày mất/chưa có dữ liệu hiển thị **mờ hơn**.
   - Chọn khoảng xa hơn 7 ngày để thấy hệ thống tự kẹp tối đa **7 ngày**; bấm nút **`7 ngày gần nhất`** để quay về.
   - Bấm vào 1 cột ngày trên biểu đồ tưới (hoặc dải nút ngày phía trên biểu đồ độ ẩm) để xem đường cong độ ẩm đất **`00h–23h` (1 giờ/lần)** của đúng ngày đó.
   - Thử mở van giả lập hoặc bấm **`Tua nhanh +15 phút`** rồi quay lại tab **Biểu đồ & Nhật ký** để xác nhận tổng số phút tưới tăng đúng theo thời gian thực (không sai số làm tròn).
