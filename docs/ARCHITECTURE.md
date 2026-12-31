# Kiến trúc và ranh giới dữ liệu

Static ES modules, không runtime npm dependency hay server24/7. Build theo allow-list index/icon/headers/src/styles/data/assets/docs. Không copy token, private backup, node_modules hoặc môi trường.

| Loại dữ liệu | Nơi lưu | Phạm vi |
|---|---|---|
| Seed project, RSS snapshot, nghiên cứu/nguồn | Static JSON/JS và public build | Ai mở site/source cũng đọc được |
| Notes, prompts/tests, docs, tasks, saved articles, experiments/private metadata | LocalStorage và backup JSON do người dùng xuất | Riêng trình duyệt/origin; không tự upload |
| Career Lab: hồ sơ, tin tuyển dụng, CV, thư, lịch sử ứng tuyển | `state.career` trong LocalStorage và backup JSON | Riêng trình duyệt/origin; không vào bản HTML công khai |
| API key AI của Career Lab | sessionStorage | Mất khi đóng tab; không vào backup |
| News cache, timer, recovery | LocalStorage riêng | Cùng thiết bị |
| GitHub PAT tùy chọn | GitHub Actions Secret của helper PRIVATE | Không vào frontend |
| Context cho Claude | Textarea, clipboard, file Markdown hoặc Claude API | Chỉ chuyển khi người dùng tự dán, hoặc bấm **Gửi tới Claude** với API key của mình |

LocalStorage không phải vault mã hóa hoặc cơ chế xác thực. Người cùng thiết bị có thể đọc; không có multi-device sync. JSON import/export là đường chuyển máy/host. Dữ liệu cũ nằm trong legacy ở máy, không trong production seed.

GitHub public: tự refresh nếu cache>12giờ, manual sync, tối đa300repo; quota60requests/giờ/IP không auth. Commit/README tải theo yêu cầu. Merge giữ status/notes/next; deleted repo có tombstone. README là plaintext đã escape.

Radar: khi mở nếu cache>15phút, manual refresh, source statuses. Browser RSS phụ thuộc CORS; snapshot qua GitHub Actions là fallback. HN official API, DEV API, GitHub releases và RSS/Atom được hỗ trợ; Facebook/Threads/Reddit/nguồn không có quyền là manual link. YouTube public RSS dùng khi có channel_id hợp lệ do người dùng cung cấp. Không scraping nhóm kín hoặc vượt xác thực.

News dedupe dùng canonical URL bỏ fragment/tracking, không tuyên bố phát hiện mọi bài repost khác domain. Heuristic xếp hạng: từ khóa kỹ thuật40, tính ứng dụng15, primary10, độ mới tối đa25. Không phải AI xác minh hay peer review. Trích đoạn giữ ngôn ngữ gốc; tiếng Việt dùng context sang Claude và lưu response thật.

RSS script timeout10giây, giới hạn2MB, chặn private/local network và port lạ, kiểm tra redirect; allow-list official public hosts để hoạt động qua proxy chuẩn. Lỗi từng nguồn giữ tin cũ với ngày gốc. Không gắn giờ build thành giờ xuất bản.

Claude là trợ lý mặc định. Địa chỉ và tên model nằm trong `frontend/src/app/claude.js`. Có hai cách dùng: chép nội dung rồi mở claude.ai (dùng gói Claude sẵn có), hoặc gọi Claude API từ trình duyệt bằng key của người dùng. Gói Claude không bao gồm API, và Lab không dùng session cookie hay API không chính thức để vào tài khoản claude.ai. Key chỉ nằm trong `sessionStorage` của tab. Người dùng kiểm tra nội dung trước khi gửi.

## Career Lab

Các module `frontend/src/career/career-*.js` là hàm thuần; `career.js` giữ trạng thái giao diện, gọi mạng và lưu. Phần `career` có số schema riêng để phiên bản backup Lab vẫn là 3. Phỏng vấn và follow-up là task có id `career-<tin>-<mục>` trong Workspace, nên chỉ có một lịch. Nguồn tuyển dụng được gọi trực tiếp từ trình duyệt; nguồn không cho phép CORS hoặc cần đăng nhập thì nhập thủ công. [Thuật toán, quyền riêng tư và giới hạn](CAREER_LAB.md)

## Trợ lý

```
Telegram ⇄ trạm Google (Apps Script) ⇄ Calendar, Gmail
                 ⇅ hàng đợi
        trợ lý trên máy ⇄ Gemini / Groq / Claude
                 ↓ lab.json
             trang Lab
```

`backend/google/tram.gs` nhận tin từ Telegram và làm việc với Calendar, Gmail trong tài khoản Google của người dùng, nên lịch vẫn chạy khi máy tắt. Việc nặng nằm trong hàng đợi tới khi `backend/tro-ly/truc.mjs` lấy về và xác nhận đã xong. `ai/ai.mjs` chọn AI cho từng việc, `core/work.mjs` là nơi duy nhất chạy việc, dù việc đến từ dòng lệnh, chat hay đồng hồ. Khóa và dữ liệu nằm ngoài repo. [Cài đặt, riêng tư và giới hạn](TRO_LY.md)

Module mới trong `frontend/src/` phải có trong danh sách của `frontend/usage-sw.js` để Lab mở được khi offline. Unit test kiểm tra danh sách này.

## Việc còn để ngỏ

- Chuyển tin tuyển dụng sang IndexedDB nếu dữ liệu vượt khoảng 3 MB. localStorage chỉ chứa khoảng 5 MB cho mỗi địa chỉ.
- Đọc PDF trực tiếp khi nhập CV vào Career Lab.
- Kiểm tra kiểu cho các module ngoài Career Lab, `core.js` và `calendar.js`.
- Thử Web Push và giao diện trên iPhone thật.
