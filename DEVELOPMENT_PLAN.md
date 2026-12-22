# Kế hoạch phát triển Personal AI Lab

Cập nhật 22/12/2026. Trạng thái: ✅ xong và đã kiểm thử · 🔶 làm một phần · ⬜ chưa làm.

## Kết quả audit

| Nhóm | Kết quả |
| --- | --- |
| Hoạt động tốt | Projects & Games, Tech Radar, AI Income, Hộp thư nhóm, Workspace (task, lịch, kho), AI Usage, sao lưu JSON, bản HTML độc lập. Trước khi sửa: 108/108 unit test đạt, build đạt. |
| Chưa hoàn thiện | Chưa có khu vực nào cho việc làm, CV hoặc ứng tuyển. |
| Trùng lặp | Không có module trùng. Career Lab dùng lại lịch Workspace, danh sách Projects, hộp thoại, token giao diện và luồng sao lưu sẵn có. |
| Kiến trúc | Static ES modules, một object state trong localStorage, không có runtime dependency. Phù hợp, giữ nguyên. |
| Lưu trữ | localStorage khoảng 5 MB cho mỗi địa chỉ site. Bản khôi phục nhân đôi dung lượng khi nhập hoặc xóa dữ liệu lớn. |
| Bảo mật | Không có secret trong mã nguồn. Khi audit: chưa có Content-Security-Policy, server dev mở ra cả mạng nội bộ. Cả hai đã sửa ở P2. |
| Hiệu năng | Mỗi lần render dựng lại cả trang. Với giới hạn hiện tại vẫn nhanh: chấm 18 tin thật mất dưới 0,1 giây. |
| Di động | Thanh điều hướng dưới có thêm mục thứ sáu. Đã kiểm tra ở 320, 390, 820 và 1440 px. |

## P0 · Lỗi nghiêm trọng

- ✅ **Mất dữ liệu khi bản lưu chính bị hỏng.** Lab mở bản khôi phục rồi lần lưu sau ghi đè bản hỏng. Nay bản hỏng được cất riêng trước, có thông báo và nút tải về trong Kho làm việc.
- ✅ **Không lưu mà không báo.** Khi dữ liệu cũ không đọc được, Lab ngừng lưu nhưng im lặng. Nay có thông báo.
- ✅ **`npm run test:feeds` chạy 0 test trên Windows** do dấu nháy đơn. Nay chạy đủ 5 test.
- ✅ **E2E không tìm thấy trình duyệt** cài trong `.playwright/` của dự án. Nay tự nhận.

## P1 · Career Lab

- ✅ Tìm việc: 8 adapter nguồn công khai (Greenhouse, Lever, Ashby, SmartRecruiters, Remotive, Jobicy, Remote OK, We Work Remotely), nhập JD bằng văn bản, HTML, JSON, tệp và dấu trang.
- ✅ Lọc theo tiêu chí sửa được, gộp tin trùng, nhận tin đăng lại, phát hiện tin đã gỡ.
- ✅ Chấm điểm có giải thích, trọng số sửa được, bốn nhóm khoảng trống kỹ năng.
- ✅ Đăng ký bằng chứng dự án từ GitHub: đọc import và cấu hình, tách riêng dependency chỉ khai báo.
- ✅ CV: nhập từ văn bản, .docx, HTML, JSON; 8 loại hồ sơ; so sánh; chặn xuất khi có nội dung chưa có bằng chứng.
- ✅ Theo dõi 13 trạng thái, bảng và Kanban, phỏng vấn và follow-up nằm trong lịch Workspace.
- ✅ Soạn email, cover letter, Zalo, LinkedIn. Chỉ mở bản nháp sau khi người dùng duyệt.
- 🔶 AI tùy chọn: quy trình sao chép prompt đã kiểm thử. Bốn adapter API đã kiểm thử với phản hồi giả lập, **chưa gọi thử bằng API key thật**.
- 🔶 CV theo mẫu riêng: Lab ghi tên tệp đã dùng, không sửa trực tiếp .docx hoặc PDF của người dùng.

## P2 · Nợ kỹ thuật

- ✅ `npm run typecheck` phủ thêm `calendar.js` và toàn bộ `career-*.js`. Các module cũ còn lại chưa được phủ.
- ✅ Content-Security-Policy cho trang chính, chặn script nội tuyến. App HTML do người dùng dán chạy trong trang riêng, cách ly với dữ liệu Lab. Bản HTML độc lập không có header nên không được chính sách này bảo vệ.
- ⬜ Chuyển tin tuyển dụng sang IndexedDB nếu dữ liệu vượt khoảng 3 MB.
- ✅ `npm run dev` mặc định chỉ nghe ở `127.0.0.1` và gửi cùng header với production.

## P3 · Khi có nhu cầu thật

- ⬜ Đọc PDF trực tiếp khi nhập CV.
- ⬜ Thêm nguồn Việt Nam nếu nền tảng mở API công khai.
- Không làm: multi-agent, MCP server, tự động nộp hồ sơ. Pipeline cố định đủ cho quy trình hiện tại và dễ kiểm tra hơn.
