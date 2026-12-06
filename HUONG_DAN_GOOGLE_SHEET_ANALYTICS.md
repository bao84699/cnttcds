# Hướng dẫn kết nối Google Sheet đo Truy cập & Ước tính Doanh thu Quảng cáo

Trang web `CNTTCDS-FINALEXAME` đã được tích hợp sẵn bộ đo lường ẩn danh [`js/analytics.js`](./js/analytics.js) gửi dữ liệu về **Google Sheets** qua Google Apps Script — không cần Backend, không ảnh hưởng tốc độ làm bài của sinh viên.

## Những số liệu tự động thu thập
1. **Số người dùng duy nhất (Unique Visitors)** và **Tỷ lệ người dùng quay lại** (phân biệt bằng `visitorId` ẩn danh lưu trong `localStorage`).
2. **Tổng phiên truy cập (Sessions)** và **Tổng lượt xem trang (Pageviews)** theo từng route (`#/`, `#/exam`, `#/chapters`, `#/session`...).
3. **Thời lượng truy cập thực tế (Active Duration):** Chỉ cộng giây khi tab đang mở (`visible`) và người dùng còn thao tác (tự tạm dừng nếu treo tab quá 60 giây không tương tác). Tự gửi dữ liệu khi rời tab/đóng trang bằng `navigator.sendBeacon`.
4. **Thiết bị (Mobile / Tablet / Desktop)**, **Nguồn vào (Referrer / UTM)** và **Số lượt nộp bài thi**.
5. **Bảng mô phỏng doanh thu quảng cáo (`TongQuan_QuangCao`):** Tự động tính số lượt hiển thị quảng cáo (Impressions), doanh thu tích lũy và **dự phóng 30 ngày** theo 3 mức eCPM (`$0.30`, `$0.70`, `$1.50`).

---

## Cài đặt trong 3 phút

### Bước 1 — Tạo Google Sheet & Apps Script
1. Mở [Google Sheets](https://sheets.new) và tạo một bảng tính mới (ví dụ: `ThongKe_CNTTCDS_Vercel`).
2. Trên thanh menu, chọn **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa mã mặc định, mở file [`tools/google_apps_script_analytics.gs`](./tools/google_apps_script_analytics.gs), **sao chép toàn bộ** và dán vào trình soạn thảo Apps Script → bấm **Lưu (Ctrl + S)**.

### Bước 2 — Triển khai Web App
1. Bấm **Triển khai (Deploy)** → **Triển khai mới (New deployment)**.
2. Ở mục *Chọn loại*, chọn **Ứng dụng web (Web app)**:
   - **Thực thi dưới dạng (Execute as):** `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)` *(bắt buộc để trình duyệt người truy cập gửi được số liệu)*.
3. Bấm **Triển khai (Deploy)** → cấp quyền (nếu hiện cảnh báo chưa xác minh: chọn *Nâng cao / Advanced* → *Đi tới ...* → *Cho phép / Allow*).
4. Sao chép **URL ứng dụng web** vừa tạo (dạng `https://script.google.com/macros/s/AKfycb.../exec`).
5. *(Mẹo kiểm tra nhanh)* Dán URL đó vào tab trình duyệt mới: nếu thấy `{"ok":true,...}` và trong Google Sheet tự động xuất hiện 4 tab (`TongQuan_QuangCao`, `TheoNgay`, `NguoiDung`, `PhienTruyCap`) là thành công.

### Bước 3 — Dán URL vào web & Push lên Vercel
1. Mở file [`js/analytics.js`](./js/analytics.js), tìm dòng:
   ```js
   SHEET_URL: '',
   ```
   và dán URL Web App vào giữa cặp dấu nháy đơn:
   ```js
   SHEET_URL: 'https://script.google.com/macros/s/AKfycb.../exec',
   ```
2. Lưu file và push thư mục `CNTTCDS-FINALEXAME` lên **Vercel**.

---

## Kiểm tra nhanh trước khi chia sẻ link
- Mặc định `TRACK_LOCALHOST: false` nên khi mở thử dưới `localhost` hay `file://` sẽ không ghi log rác vào Sheet.
- Nếu muốn test gửi 1 dòng thử từ máy cá nhân, mở **Console (F12)** trên trang web và chạy:
  ```js
  CNTTAnalytics.test()
  ```
- Sau khi push lên Vercel, mở trang web bằng link Vercel thật (hoặc điện thoại), lướt vài trang rồi kiểm tra lại Google Sheet: cả 4 tab sẽ cập nhật ngay lập tức.

## Cách đọc bảng tính chi phí & hiệu quả quảng cáo
Trong tab **`TongQuan_QuangCao`**, bạn có thể chỉnh trực tiếp 3 ô màu vàng:
- **Số vị trí quảng cáo / trang** (mặc định `2`: ví dụ 1 banner dưới chân trang + 1 banner ở màn hình kết quả sau khi nộp bài).
- **Tỷ lệ hiển thị (trừ AdBlock)** (mặc định `80%`).
- **eCPM của 3 kịch bản** (`$0.30` – `$1.50` / 1.000 lượt hiện quảng cáo).
Dựa vào cột **Dự phóng 30 ngày (VNĐ)**, bạn sẽ biết ngay lượng traffic hiện tại thu về khoảng bao nhiêu để quyết định có nên gắn quảng cáo (hoặc chọn mạng quảng cáo nào) hay giữ web sạch không quảng cáo.
