# Personal AI Lab

Personal AI Lab là ứng dụng web cá nhân để quản lý dự án, theo dõi công nghệ AI/IT và tổ chức công việc. Bản web chính chạy trên hosting tĩnh và có thể dùng ngay khi mở trang.

## Tính năng

| Khu vực | Công dụng |
| --- | --- |
| Projects & Games | Quản lý dự án, đồng bộ metadata repo GitHub công khai và chơi các game như Góc Cờ, Phố Mộng Mơ, Trạm Dò, Bóng Vòng, Vườn Nhà và Dạy Máy. |
| Tech Radar | Bản tóm tắt mỗi ngày: có gì mới, ảnh hưởng gì tới bạn, nên học gì. Tin xếp theo chủ đề bạn bấm Quan tâm. Nguồn: RSS/Atom, Hacker News, DEV và GitHub Releases. |
| AI Income | Đọc nghiên cứu có dẫn nguồn, ghi số liệu thử nghiệm, mở CapCut Revenue Engine và nhập tác vụ đã duyệt. |
| Hộp thư nhóm | Tổ chức nội dung cần xử lý. Có cầu nối Google Apps Script tùy chọn. |
| Workspace | Quản lý task, prompt, ghi chú, lịch và phiên làm việc AI. Hỗ trợ sao lưu và khôi phục bằng JSON. |
| Career Lab | Tìm và lọc việc làm, đối chiếu JD với mã nguồn trên GitHub, tạo CV theo vị trí, soạn thư và theo dõi ứng tuyển. Không tự gửi hồ sơ. [Hướng dẫn](docs/CAREER_LAB.md) |
| Trợ lý | Chạy trên máy bạn, nói chuyện qua Telegram: lên lịch Google Calendar bằng câu nhắn, tìm việc và chấm điểm theo bằng chứng trên GitHub, soạn CV và thư cho tin từ 8 điểm, lập bảng thống kê tuần và tháng. AI miễn phí làm việc hằng ngày, Claude chỉ viết hồ sơ. [Cài đặt](docs/TRO_LY.md) |

## Chạy trên máy

Cần **Node.js 24.x** và npm. Python 3 chỉ cần cho kiểm thử nguồn tin và tác vụ cập nhật snapshot.

```sh
npm ci --ignore-scripts
npm run build
npm run dev -- --host 127.0.0.1
```

Mở [http://127.0.0.1:8000](http://127.0.0.1:8000). Server phục vụ nội dung đã build trong `dist/`. Chạy lại build sau khi sửa mã nguồn.

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

`npm run check` chạy kiểm tra kiểu, ESLint, kiểm thử JavaScript và Python, rồi tạo bản build. Trên Windows, dùng `npm.cmd` nếu PowerShell chặn `npm.ps1`. Lệnh kiểm thử Python cần truy cập được qua tên `python3`. `npm run test:e2e` chạy cả luồng Career Lab trên bản build trong `dist/`.

## CapCut Revenue Engine

Vào **AI Income → CapCut Revenue Engine** để mở app trên máy đang chạy engine. Trên iPhone, dùng **Địa chỉ engine** để nhập HTTPS origin riêng mà bạn đã cấu hình. Lab mở địa chỉ trong tab mới.

Trong engine, vào **Đề xuất → Xuất việc đã duyệt**. Trong Lab, chọn **Nhập tác vụ CapCut**, xem trước các dòng và xác nhận những mục cần đưa vào **AI Usage → Công việc**. Việc mới ở trạng thái BACKLOG. Khi nhập bản mới, Lab giữ trạng thái, kết quả, prompt, phụ thuộc và các chỉnh sửa cục bộ. Tệp nhập được xử lý trong trình duyệt.

SQLite, ảnh, biên nhận, sổ tiền và mã ghép tiếp tục lưu trong engine cục bộ. Bản Lab trên Vercel chỉ chứa mã giao diện và cầu nhập tác vụ.

## Triển khai

Vercel đọc `vercel.json`, tạo bản build bằng `npm run build` và phục vụ `dist/`. Bản web chính chạy với cấu hình mặc định của repo. Web Push và cầu nối Gmail cần cấu hình riêng khi sử dụng. [Hướng dẫn triển khai và chuyển dữ liệu](docs/DEPLOYMENT.md)

Bản HTML độc lập nằm ở `dist/portable/index.html`. Các bản game độc lập được tạo trong `dist/assets/`, gồm `pho-mong-mo.html`, `bong-vong.html`, `tram-do.html` và `day-may.html`. [Luật chơi Phố Mộng Mơ](docs/DREAM_TOWN.md)

## Cấu trúc và dữ liệu

| Đường dẫn | Nội dung |
| --- | --- |
| `frontend/` | Trang web: `src/` chia theo tab (`app`, `career`, `assistant`, `workspace`, `usage`, `groups`, `income`), cùng `styles/`, `assets/`, `data/`. |
| `1. Cai dat.cmd`, `2. Mo tro ly.cmd` | Bấm đúp để cài đặt và mở trợ lý trên Windows. |
| `backend/tro-ly/` | Trợ lý chạy trên máy cá nhân. Dữ liệu riêng nằm ngoài repo. |
| `backend/google/` | Mã Apps Script chạy trong tài khoản Google của chủ Lab: chat Telegram, Calendar, Gmail. |
| `backend/usage-reminders/` | Worker Web Push tùy chọn. |
| `scripts/`, `tests/`, `.github/workflows/` | Build, cập nhật tin, kiểm thử và CI. |
| `docs/` | Tài liệu. |

Git lưu mã nguồn, tài nguyên cần cho build, tệp khóa npm, kiểm thử, CI và tài liệu sử dụng. Giữ `dist/`, `node_modules/`, cache, báo cáo kiểm thử, kế hoạch nội bộ, token và bản xuất cá nhân ở máy hoặc nơi lưu trữ riêng.

Workspace lưu dữ liệu trong trình duyệt theo địa chỉ site. Khi đổi máy, trình duyệt hoặc tên miền, xuất JSON ở bản cũ rồi nhập vào bản mới. Bản HTML tải từ Lab có tùy chọn kèm dữ liệu riêng và được tải với tên `index.html`. Cất bản đó ngoài thư mục mã nguồn. [Kiến trúc và ranh giới dữ liệu](docs/ARCHITECTURE.md) · [AI Usage và Web Push](docs/AI_Usage_Workflow.md) · [Thay đổi](CHANGELOG.md) · [Project summary (English)](docs/PORTFOLIO.md)
