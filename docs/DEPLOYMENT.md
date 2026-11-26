# Host miễn phí và cập nhật qua GitHub

Đối chiếu chính sách 19/11/2026. Có thể dùng ngay URL đã phát hành trong cuộc trò chuyện; không cần localhost. V3 là project module, phải đăng cả thư mục build, không chỉ index.html.

## Nền tảng chính: Cloudflare Pages Free

Static assets miễn phí và requests static không giới hạn theo tài liệu hiện tại; 500 builds/tháng, 25MiB/file. Lab không dùng Functions, server AI hay database, không cần trial credit hoặc domain mua riêng. Có subdomain pages.dev. Không cam kết chính sách miễn phí vĩnh viễn.

Nguồn: https://developers.cloudflare.com/pages/platform/limits/ ; https://developers.cloudflare.com/pages/functions/pricing/

## Cách 1 — Direct Upload bằng iPhone

1. Tải `Personal_AI_Lab_v3_Direct_Upload.zip`. ZIP có index.html ở gốc, cùng src/styles/data/assets/docs. Không upload file source ZIP có thêm thư mục project bên ngoài.
2. Safari → Cloudflare Dashboard → Workers & Pages → Create application → Pages → Upload assets / Drag and drop. Chọn gói Free, tên site, chọn ZIP trong Tệp.
3. Deploy, mở URL pages.dev. Cập nhật sau: vào cùng project → Create new deployment → chọn ZIP mới. Không cần cài code trên điện thoại.

Direct Upload project không chuyển trực tiếp sang Git integration. Nếu muốn chuyển, tạo project Git-integrated khác hoặc dùng Wrangler + CI. Đây là hai lựa chọn triển khai, không phải hai bước bắt buộc.

Nguồn: https://developers.cloudflare.com/pages/get-started/direct-upload/

## Cách 2 — GitHub auto-deployment sau kiểm thử (ưu tiên)

### Thiết lập một lần

1. Tạo repository GitHub mới, ví dụ personal-ai-lab. Upload nội dung bên trong Source_and_Build.zip vào root. Phải có `.github/workflows`, package.json và package-lock.json. Không upload node_modules, JSON backup cá nhân, private-repos.json hoặc token.
2. GitHub Actions → bật workflow `Verify, refresh and promote`, Run workflow lần đầu. Nếu policy tài khoản yêu cầu, Settings → Actions → General cho workflow quyền ghi nhánh. Chỉ sau `npm run check` và Playwright E2E đạt, nhánh production mới được tạo/cập nhật.
3. Cloudflare Pages → Connect to Git; cấp quyền riêng repo này. Chọn branch **production**, build command `npm ci --ignore-scripts && npm run build`, output `dist`, Node22. Tắt preview branch builds nếu không cần. Không cấu hình auto-deploy trực tiếp main nếu muốn quality gate.
4. Deploy và kiểm tra URL được cấp. Không cần Cloudflare token vì dùng Git integration. Không bật tính năng tính phí.

### Sau đó tự động

- Push main → typecheck core + ESLint + Node tests + RSS parser tests + build + Chromium E2E → promote production → Cloudflare deploy cùng URL. Pull request chỉ chạy kiểm thử.
- Schedule 01:17 và13:17 UTC (08:17 và20:17 giờ Việt Nam), hoặc Run workflow → đọc nguồn public → giữ dữ liệu nguồn lỗi với ngày gốc → checks → commit snapshot → promote. Script không dịch hoặc giả tạo tin bằng AI.
- Nguồn thêm qua web chỉ lưu trên máy. Export feeds.json và commit vào data/feeds.json để lịch sử dụng cùng danh sách. Chỉ đưa nguồn public vào cấu hình public.
- GitHub public standard runners miễn phí trong điều khoản; private repos có quota. Schedule là best effort, có thể chậm/bỏ lượt và public repo không có activity60ngày có thể bị tắt lịch. Kiểm tra Actions nếu snapshot cũ. Refresh khi mở web vẫn hoạt động với nguồn CORS/API khả dụng.

**Trạng thái bàn giao:** workflow và hướng dẫn đã có trong ZIP, nhưng chưa được kích hoạt trên tài khoản GitHub/Cloudflare của bạn. Việc nối repo và host cần thiết lập một lần như trên. Bản online hiện tại được phát hành riêng qua URL trong cuộc trò chuyện; không giả vờ đã tạo repo/Cloudflare account cho bạn.

Nguồn: https://developers.cloudflare.com/pages/configuration/git-integration/ ; https://docs.github.com/en/actions/concepts/billing-and-usage ; https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

## Các lựa chọn khác

| Host | Phù hợp | Giới hạn |
|---|---|---|
| Cloudflare Pages | Lựa chọn chính cho Lab/tool static | 500builds/tháng Free,25MiB/file |
| GitHub Pages | Portfolio/docs public phi thương mại | Không dùng để chạy online business/e-commerce/commercial SaaS; site1GB, bandwidth100GB/tháng soft limit |
| Netlify Free | Nếu đã có account, upload build ZIP | Credit-based Free300credits/tháng; hết quota có thể pause |

Nguồn: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits ; https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/

## Dữ liệu và lỗi thường gặp

Ghi chú, task, prompt, private metadata và doanh thu lưu localStorage theo origin. Chuyển thiết bị/host: xuất JSON rồi nhập tại nơi mới. Xóa dữ liệu trình duyệt có thể mất bản local; nên backup. Local edits không thay source public. CI fail không promote nên bản production cũ vẫn giữ nguyên. Backup lỗi không ghi đè; sau lần nhập/xóa có bản recovery ở Workspace.
