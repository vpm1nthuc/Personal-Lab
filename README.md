# Personal AI Lab

Không gian làm việc cá nhân: quản lý dự án, theo dõi công nghệ, tìm việc và lên lịch. Gồm một trang web tĩnh và một trợ lý chạy trên máy, trò chuyện qua Telegram.

**[Mở Lab](https://miwake-lab.vercel.app)** · [Tài liệu](docs/README.md) · [Project summary (English)](docs/PORTFOLIO.md)

## Có gì trong Lab

| Khu vực | Công dụng |
| --- | --- |
| **Projects & Games** | Quản lý dự án, đồng bộ repo GitHub công khai. Các game Góc Cờ, Phố Mộng Mơ, Trạm Dò, Bóng Vòng, Vườn Nhà và Dạy Máy. |
| **Tech Radar** | Bản tóm tắt mỗi ngày: có gì mới, ảnh hưởng gì tới bạn, nên học gì. Tin từ RSS, Hacker News, DEV và GitHub Releases. |
| **AI Income** | Nghiên cứu có dẫn nguồn, sổ thử nghiệm và cầu nối tới CapCut Revenue Engine. |
| **Workspace** | Việc cần làm, lịch, tập trung, thống kê tuần và tháng, prompt, ghi chú, theo dõi hạn mức Claude. |
| **Career Lab** | Lọc tin tuyển dụng, đối chiếu với mã nguồn thật trên GitHub, tạo CV theo vị trí, theo dõi ứng tuyển. |
| **Hộp thư nhóm** | Gom nội dung cần xử lý, có cầu nối Gmail tùy chọn. |
| **Trợ lý** | Nhắn một câu để lên Google Calendar. Tìm việc, chấm điểm, soạn CV và thư cho tin từ 8 điểm. AI miễn phí làm việc hằng ngày, Claude chỉ viết hồ sơ. |

Dữ liệu của trang web nằm trong trình duyệt. Trang không có máy chủ, không cần đăng nhập và không có thư viện chạy kèm.

## Bắt đầu

**Dùng trang web:** mở [miwake-lab.vercel.app](https://miwake-lab.vercel.app).

**Dùng trợ lý trên Windows:** cần [Node.js 24](https://nodejs.org), Python 3 và Claude Code đã đăng nhập.

```sh
npm ci --ignore-scripts
npx playwright install chromium
```

Sau đó bấm đúp `1. Cai dat.cmd` và làm theo các nút trên trang. Những lần sau mở `2. Mo tro ly.cmd`. [Hướng dẫn từng bước](docs/TRO_LY.md)

**Sửa mã nguồn:**

```sh
npm run build        # tạo bản web trong dist/
npm run dev          # mở http://127.0.0.1:8000
npm run check        # kiểu, lint, kiểm thử JavaScript và Python, build
npm run test:e2e     # chạy cả Lab và trang cài đặt trong trình duyệt thật
```

Lệnh `check` gọi Python bằng tên `python3`. Trên Windows, dùng `npm.cmd` nếu PowerShell chặn `npm.ps1`.

## Cấu trúc

```
frontend/                 Trang web, phục vụ nguyên dạng
├─ index.html
├─ src/
│  ├─ app/                Khung trang, lưu dữ liệu, thành phần dùng chung
│  ├─ assistant/          Radar, hồ sơ chờ duyệt, thống kê
│  ├─ career/             Career Lab
│  ├─ groups/             Hộp thư nhóm
│  ├─ income/             AI Income
│  ├─ usage/              Theo dõi hạn mức Claude, cầu nối CapCut
│  └─ workspace/          Lịch, việc cần làm, tập trung
├─ styles/                CSS theo khu
├─ assets/                Hình, biểu tượng và các game
└─ data/                  Dự án mẫu, nguồn tin, nghiên cứu

backend/
├─ tro-ly/                Trợ lý chạy trên máy
│  ├─ run.mjs             Chạy một phần rồi thoát
│  ├─ truc.mjs            Chạy nền, nhận việc từ chat
│  ├─ cai-dat.mjs         Trang cài đặt (giao diện ở trang-cai-dat/)
│  ├─ core/               Cấu hình, khóa, hàng đợi, lịch chạy
│  ├─ ai/                 Chọn AI cho từng việc
│  ├─ jobs/               Tìm tin, chấm điểm, viết và soát hồ sơ
│  ├─ news/               Radar, ngách thu nhập, thống kê
│  └─ connect/            Telegram, Gmail, trạm Google
├─ google/                Trạm chạy trong tài khoản Google: chat, Calendar, Gmail
└─ usage-reminders/       Cloudflare Worker gửi nhắc việc (tùy chọn)

scripts/                  Build, máy chủ thử, cập nhật tin
tests/
├─ lab/                   Trang web
├─ assistant/             Trợ lý và trạm Google
├─ games/                 Luật của các game
└─ e2e/                   Chạy trong trình duyệt thật
docs/                     Tài liệu
```

## Dữ liệu và riêng tư

- Trang web lưu trong trình duyệt theo địa chỉ. Khi đổi máy hoặc tên miền, xuất JSON ở nơi cũ rồi nhập ở nơi mới.
- CV, khóa và lịch sử ứng tuyển của trợ lý nằm ngoài thư mục này. Trợ lý từ chối chạy nếu thư mục dữ liệu nằm trong repo.
- Không có thư ứng tuyển nào được gửi khi bạn chưa bấm xác nhận, trừ khi bạn tự bật chế độ tự gửi.

[Kiến trúc và ranh giới dữ liệu](docs/ARCHITECTURE.md) · [Triển khai](docs/DEPLOYMENT.md) · [Thay đổi](docs/CHANGELOG.md)
