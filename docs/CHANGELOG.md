# Thay đổi

## Chưa phát hành · 30/12/2026

### Thêm

- **Trợ lý** chạy trên máy cá nhân: tìm việc, chấm điểm theo bằng chứng trên GitHub, soạn CV và thư cho tin từ 8 điểm. Tự gửi tắt sẵn. [Cài đặt](TRO_LY.md)
- **Email kết quả**: một thư gồm hồ sơ chờ duyệt, công ty trả lời và tin đáng mở; không có gì mới thì không gửi.
- **Thống kê** tuần và tháng thành một bảng duy nhất, gửi qua email và xem trong Workspace.
- Tìm việc đọc thêm email thông báo nhóm Facebook, thư báo việc và bài công khai trên công cụ tìm kiếm.
- Gemini và Groq bản miễn phí làm việc hằng ngày, Claude chỉ viết hồ sơ và soát lần cuối.
- Trang cài đặt trên máy với nút mở từng nơi lấy khóa.
- Mỗi repository trên GitHub có ảnh bìa riêng: ảnh chụp thật nếu có, còn lại là hình minh họa theo nội dung.
- Career Lab có mục **Chờ duyệt**: xem CV, thư, lý do chấm điểm rồi đánh dấu đã gửi hoặc bỏ qua.
- Tech Radar mở đầu bằng bản tóm tắt trong ngày: có gì mới, ảnh hưởng gì, nên học gì. Nút **Quan tâm** đưa tin cùng chủ đề lên trước.
- AI Income nhận ý tưởng ngách mỗi tuần, có nguồn đã đối chiếu, và đưa thẳng vào sổ thử nghiệm.
- Thêm 8 nguồn tin; workflow `Refresh Radar` làm mới tin hai lần mỗi ngày mà không cần triển khai lại.
- **Career Lab**: tìm và lọc việc làm, chấm mức phù hợp, bằng chứng từ GitHub, CV theo vị trí, soạn thư, theo dõi ứng tuyển và lịch phỏng vấn. [Hướng dẫn](CAREER_LAB.md)
- Trợ lý chuyển từ ChatGPT sang Claude trên toàn trang: **Chép và mở Claude**, hoặc **Gửi tới Claude** khi có API key riêng; câu trả lời lưu được vào Kho làm việc.
- AI Usage theo dõi hạn mức Claude. Nhập phần trăm đã dùng, Lab đổi sang phần còn lại.
- Nút tải bản lưu bị lỗi trong Kho làm việc.
- `npm run test:career:e2e`, đồng thời chạy trong `npm run test:e2e`.

- Game **Dạy Máy**: mười bài huấn luyện một mạng nơ-ron chạy thật trong trình duyệt, từ chỉnh trọng số bằng tay đến nhận ra lúc máy học vẹt.
- **Bóng Vòng** thêm 10 màn, tổng cộng 18. Sao của 8 màn cũ giữ nguyên.
- Nút **Khôi phục dự án gốc** ở cuối trang chủ.
- Thẻ dự án ghi rõ repo nào là fork.

### Thay đổi

- Mã nguồn chia thành `frontend/` và `backend/`, mỗi tab một thư mục. Trợ lý chia theo việc, kiểm thử chia theo khu. Bỏ nhật ký phát triển và báo cáo kiểm thử cũ khỏi `docs/`.
- Trang chủ đưa dự án lên trước trò chơi, dự án AI đứng đầu. Nút chính ở đầu trang là **Xem dự án**.
- Tech Radar hiện ngay bản tổng hợp rồi thêm tin đọc trực tiếp. Lab không gọi các trang vốn chặn trình duyệt và ghi rõ tin nào lấy từ bản tổng hợp.
- Career Lab: “Software Engineer” không còn kéo theo việc lập trình nhúng hoặc chỉ C++.
- **Vườn Nhà**: bỏ tên cũ còn sót, sân cao hơn và thẻ dễ chạm hơn trên điện thoại dọc, phần điều khiển không còn bị cắt trên màn hình máy tính thấp.
- Hàng tab trên điện thoại báo còn mục phía sau và luôn cuộn tới tab đang mở.
- Workspace, AI Income và Career Lab đưa nội dung của bạn lên trước. Career Lab ẩn ô số khi chưa có tin.
- Nhãn giao diện và trạng thái dùng tiếng Việt thống nhất. Dữ liệu đã lưu giữ nguyên.
- Bỏ trang tổng quan cũ không còn đường vào và CSS không dùng.

### Bảo mật

- Trang chính có Content-Security-Policy, không cho chạy script nội tuyến.
- App HTML lưu trong project chạy ở trang cách ly `assets/app-runner.html`.
- `npm run dev` chỉ nghe trên máy này. Muốn mở từ điện thoại cùng mạng, thêm `-- --host 0.0.0.0`.

### Sửa

- Career Lab không còn đọc ngân sách đào tạo, ăn trưa, đi lại thành mức lương; tin đã lưu được sửa khi mở Lab.
- Các chỗ chữ dính số trong AI Income và Tech Radar.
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
