# Triển khai Personal AI Lab

## Vercel từ GitHub

1. Trong Vercel, tạo dự án và import repository GitHub. Dùng thư mục gốc có `package.json`.
2. Chọn nhánh triển khai. Chọn `main` để triển khai theo mỗi lần push.
3. Deploy. `vercel.json` đặt lệnh cài đặt là `npm ci --ignore-scripts`, lệnh build là `npm run build` và thư mục xuất bản là `dist`. `package.json` yêu cầu Node.js 24.x.

Bản web chính dùng được ngay với cấu hình mặc định. URL preview và production có vùng lưu dữ liệu trình duyệt riêng. [Tài liệu GitHub của Vercel](https://vercel.com/docs/git/vercel-for-github) · [Cấu hình dự án](https://vercel.com/docs/project-configuration)

## Cloudflare Pages hoặc hosting tĩnh

- Với Git integration, chọn nhánh cần triển khai, dùng Node.js 24.x, lệnh build `npm ci --ignore-scripts && npm run build` và thư mục đầu ra `dist`.
- Với Direct Upload, chạy build trên máy rồi tải lên nội dung của `dist/`. Nếu dùng ZIP, đặt `index.html` ngay ở gốc ZIP, cùng các thư mục và tệp tạo ra bởi build.
- Dùng HTTPS nếu muốn cài PWA hoặc bật Web Push. [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) · [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)

## Bản một file

Bản HTML độc lập nằm ở `dist/portable/index.html`. Các bản game độc lập được tạo trong `dist/assets/`, gồm `pho-mong-mo.html`, `bong-vong.html`, `tram-do.html` và `day-may.html`.

## Header bảo mật

`vercel.json` và `_headers` (Cloudflare Pages) đặt cùng một Content-Security-Policy. Khi sửa, đổi cả hai tệp; unit test sẽ báo nếu chúng khác nhau. Hosting khác cần tự cấu hình các header này.

## Chuyển dữ liệu giữa hai địa chỉ

1. Mở Lab tại địa chỉ cũ trên máy và trình duyệt đang có dữ liệu. Vào **Workspace → Kho làm việc → Xuất JSON** và cất tệp riêng.
2. Mở địa chỉ production mới. Vào **Workspace → Kho làm việc → Nhập JSON v1 / v2 / v3**, chọn tệp và xác nhận.
3. Kiểm tra task, ghi chú và lịch sử phiên. Cấp lại quyền thông báo và đăng ký lại thiết bị nếu dùng Web Push.

## Tích hợp tùy chọn

- **Career Lab** không cần cấu hình khi triển khai. API key AI, nếu dùng, do từng người nhập trong trình duyệt; không đặt key vào biến môi trường của bản web tĩnh. Ollama trên máy cần thêm địa chỉ Lab vào `OLLAMA_ORIGINS`.
- **Tech Radar** có snapshot đi kèm. Workflow `Refresh Radar` cập nhật tin hai lần mỗi ngày trên nhánh `radar-data`. Có thể dùng `npm run update:news` nếu muốn cập nhật trên máy bằng Python 3.
- **Web Push** dùng Worker trong `backend/usage-reminders/`. Cấu hình `LAB_ORIGIN` theo origin HTTPS mới và lưu khóa bằng Cloudflare secrets. [Hướng dẫn AI Usage và Web Push](AI_USAGE.md)
- **Hộp thư nhóm** dùng cầu nối Google Apps Script tùy chọn. Mã cầu nối nằm tại `frontend/assets/group-inbox/mail-bridge.gs`.
- **Repo GitHub riêng tư** có thể nhập metadata bằng tệp JSON xuất từ một helper riêng tư. [Hướng dẫn xuất metadata](PRIVATE_GITHUB.md)
