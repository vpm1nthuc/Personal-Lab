# Kết quả kiểm thử — 20/11/2026

Bản build cuối được kiểm tra lại sau khi phục hồi source. Không tuyên bố không có lỗi tuyệt đối.

| Kiểm tra thực thi | Kết quả |
|---|---|
| TypeScript checkJs cho core domain | PASS |
| ESLint toàn bộ src/tests/scripts | PASS |
| Node unit/integration suite | 11/11 PASS |
| Python RSS/Atom/parser/URL suite | 5/5 PASS |
| Production build | PASS |
| Public snapshot update thực tế | 180 bài;9nguồn phản hồi thành công |
| Trình duyệt: thêm/sửa/tìm project, status Testing, next step Unicode | PASS |
| Trình duyệt: lấy commit/README từ HackerNews/API | PASS, dữ liệu GitHub thật |
| Trình duyệt: tracker 50.000đ thu,20.000đ chi,2,5giờ | PASS; chỉ là dữ liệu QA cục bộ |
| Trình duyệt: notes Unicode/literal HTML và context ChatGPT | PASS; hiển thị text, không thực thi markup |
| Trình duyệt: export JSON rồi phân tích bytes tải về | PASS, version3 và dữ liệu QA khớp |
| Trình duyệt: nhập bằng ô JSON, reload và recovery về bản trước | PASS |
| Trình duyệt: thêm manual source, chuyển4tab | PASS |
| Responsive ở390px,320px và820px qua iframe viewport | PASS, không tràn ngang sau sửa; viewport thực375/305/805px do scrollbar |
| Dark/Light | PASS quan sát và DOM theme |

Node tests bao gồm URL parsing/credentials, validation, nguồn ngày stale, merge notes/tombstone, news dedupe/future-date/relevance,12trọng số, import/export/storage, migration1/2 giữ legacy/HTML/tests, GitHub integration bằng mocked transport, render escaping. API mocked trong test được phân biệt với nguồn GitHub/RSS thật đã truy xuất riêng.

Các lỗi đã tìm và sửa:

1. Canonical URL phải bỏ dấu slash cuối path trước query để dedupe đúng.
2. Async commit/README không được tự mở lại modal sau khi người dùng đã đóng.
3. Input số giờ cần nhận phần lẻ; thử2,5giờ đã xác nhận qua file export.
4. Nút section header gây tràn ở320px; wrap actions, đo lại scrollWidth=clientWidth=305px.

## Giới hạn xác minh

- scripts/e2e.mjs là regression runner Playwright có sẵn cho CI, mocked external network. Chuỗi E2E tại đây thực thi qua công cụ điều khiển trình duyệt; chưa chạy npm test:e2e trong GitHub account của người dùng, không bịa kết quả CI.
- Chọn file upload tự động ở môi trường browser bị gián đoạn; đường import JSON bằng dán đã kiểm tra end-to-end, parser/migration và backup bytes đã kiểm tra. Người dùng vẫn có nút chọn file.
- Chưa kích hoạt private GitHub export hoặc Cloudflare auto-deploy trên tài khoản người dùng. Không có PAT/cookie/APIkey thật được nhập.
- Responsive Chrome/iframe không thay thế kiểm thử trên iPhone/Safari vật lý; autoplay/background audio tùy hệ điều hành.
- ChatGPT handoff tạo context thật và mở trang chính thức. Việc dán/gửi và nhận câu trả lời là bước người dùng thực hiện, không giả AI runtime.
- Góc Cờ được kế thừa, không viết lại hoặc re-certify mọi chế độ multiplayer trong nâng cấp Lab này.
- Bài tin là trích đoạn source có ngày và trạng thái; không coi như nội dung được kiểm toán hoặc peer review. Không thực hiện giao dịch chứng khoán hay tạo doanh thu thật.
