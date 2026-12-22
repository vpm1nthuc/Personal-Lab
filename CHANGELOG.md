# Thay đổi

## Chưa phát hành · 22/12/2026

### Thêm

- **Career Lab**: tìm và lọc việc làm, chấm mức phù hợp, bằng chứng từ GitHub, CV theo vị trí, soạn thư, theo dõi ứng tuyển và lịch phỏng vấn. [Hướng dẫn](docs/CAREER_LAB.md)
- Trợ lý chuyển từ ChatGPT sang Claude trên toàn trang: **Chép và mở Claude**, hoặc **Gửi tới Claude** khi có API key riêng; câu trả lời lưu được vào Kho làm việc.
- AI Usage theo dõi hạn mức Claude. Nhập phần trăm đã dùng, Lab đổi sang phần còn lại.
- Nút tải bản lưu bị lỗi trong Kho làm việc.
- `npm run test:career:e2e`, đồng thời chạy trong `npm run test:e2e`.

### Bảo mật

- Trang chính có Content-Security-Policy, không cho chạy script nội tuyến.
- App HTML lưu trong project chạy ở trang cách ly `assets/app-runner.html`.
- `npm run dev` chỉ nghe trên máy này. Muốn mở từ điện thoại cùng mạng, thêm `-- --host 0.0.0.0`.

### Sửa

- Làm mới kho tin Tech Radar (bản trước dừng ở 20/11/2026).
- Nâng `cross-spawn` để vá lỗ hổng trong công cụ phát triển.
- `LAB_ORIGIN` mẫu của Worker nhắc việc trỏ tới địa chỉ Vercel hiện tại.
- Bản lưu chính bị hỏng không còn bị ghi đè sau khi Lab dùng bản khôi phục hoặc sau khi nhập bản sao lưu.
- Lab báo rõ khi không lưu được do dữ liệu cũ không đọc được.
- `npm run test:feeds` chạy đúng trên Windows.
- E2E tự dùng trình duyệt trong `.playwright/` và chạy các kích thước màn hình song song.

### Tương thích

- Phiên bản dữ liệu Lab vẫn là 3. Dữ liệu cũ được thêm phần `career` khi mở.
- Bộ nhớ đệm offline của AI Usage chuyển sang phiên bản 4 để có các module mới.
- Số liệu Codex cũ được giữ trong lịch sử, không tính vào hạn mức Claude.
