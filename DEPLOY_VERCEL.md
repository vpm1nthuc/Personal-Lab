# Đưa Personal AI Lab lên Vercel

Gói này dùng mã nguồn bản Lab v13, gồm 10 tài liệu kế hoạch tại planning/evolution/ từ commit f03b8b4d842b. Cấu hình vercel.json sẽ build thư mục dist và phục vụ site tĩnh. Mã UI, game, dữ liệu mẫu công khai, tests, CI, tài liệu và mã Cloudflare Worker tùy chọn đều có trong gói. Node.js 24.x đã được ghim trong package.json. Phần web chính chạy mà không cần biến môi trường Vercel. Vercel cài devDependencies theo package-lock.json. TypeScript được dùng khi build bản HTML tải về.

## Chuyển dữ liệu từ bản đang dùng

1. Trên máy và trình duyệt đang có dữ liệu, mở bản Lab ở địa chỉ cũ. Vào **Workspace**, bấm **Xuất JSON**. Giữ file này riêng trên máy.
2. Sau khi Vercel cấp địa chỉ production, mở địa chỉ đó. Vào **Workspace**, bấm **Nhập JSON v1 / v2 / v3**, chọn file đã lưu và xác nhận. Kiểm tra lại task, ghi chú và usage history.
3. Dùng địa chỉ production ổn định. Mỗi tên miền hoặc địa chỉ preview có vùng localStorage riêng. Dữ liệu cá nhân cũng nằm riêng trên từng trình duyệt và thiết bị.

## Cách 1 · GitHub và Vercel Dashboard

1. Giải nén, mở thư mục personal-ai-lab. Đưa toàn bộ nội dung bên trong vào root của một repository GitHub do bạn sở hữu. Tạo repository trống nếu dùng lệnh bên dưới. Giữ bản backup JSON cá nhân, token và file .env ở ngoài repository.
2. Vào https://vercel.com/new, kết nối GitHub, chọn **Import** cho repository vừa tạo. Để **Root Directory** ở mặc định nếu package.json nằm tại root.
3. Bấm **Deploy**. Nếu cần kiểm tra cài đặt, cấu hình là Framework Preset **Other**, Build Command **npm run build**, Output Directory **dist**, Node.js **24.x**. Vercel lấy cấu hình build từ vercel.json và package.json. Dùng branch **main** khi muốn cập nhật production theo commit ở branch này. Nếu chọn **production** do workflow GitHub sẵn có tạo ra, kiểm tra quyền ghi và kết quả CI trước.

Ví dụ từ Terminal, bên trong personal-ai-lab:

    git init -b main
    git add .
    git commit -m "Import Personal AI Lab"
    git remote add origin https://github.com/TEN_GITHUB/TEN_REPO.git
    git push -u origin main

## Cách 2 · Vercel CLI từ thư mục mã nguồn

    npx vercel
    npx vercel --prod

Lệnh đầu đăng nhập/liên kết dự án và đưa lên preview từ thư mục hiện tại. Lệnh thứ hai triển khai production sau khi bạn đã kiểm tra preview. Dùng tài khoản của bạn khi CLI yêu cầu.

## Kiểm tra trên máy

    npm ci --ignore-scripts
    npm run check
    npm run dev -- --host 127.0.0.1 --port 8000

Mở http://127.0.0.1:8000. npm run check gồm lint, typecheck, test JS/Python và build, vì vậy máy cần cả Python 3 cho bước check. Nếu chỉ muốn build thì dùng npm run build, không cần Python.

## Tích hợp tùy chọn

- **Nhắc việc qua Web Push khi đóng trình duyệt** dùng Cloudflare Worker trong workers/usage-reminders/. Đặt LAB_ORIGIN theo địa chỉ production HTTPS mới, bỏ dấu slash cuối. Cấu hình secret trên Worker và đăng ký lại thiết bị ở trang Vercel vì quyền push và subscription gắn với origin. Xem docs/AI_Usage_Workflow.md. Các công cụ Lab và hộp thông báo khi mở trang chạy độc lập với phần này.
- **Tech Radar** có snapshot đi kèm. Làm mới snapshot định kỳ qua workflow GitHub sẵn có hoặc chạy npm run update:news rồi commit dữ liệu mới. Công việc GitHub tùy thuộc Actions và quyền ghi của repository.
- **Hộp thư nhóm** có mã Google Apps Script trong assets/group-inbox/. Cấu hình bằng tài khoản của bạn nếu muốn dùng bridge. Workflow xuất metadata repo private là tùy chọn chạy thủ công. Xem docs/PRIVATE_GITHUB.md nếu dùng.
- Dùng **mã nguồn trong ZIP này** để deploy. Trong Lab vẫn có nút xuất HTML mang theo dữ liệu cá nhân nếu bạn chọn tùy chọn dữ liệu riêng. Chỉ cất bản đó riêng tư.

Tài liệu Vercel: https://vercel.com/docs/git/vercel-for-github · https://vercel.com/docs/project-configuration/vercel-json
