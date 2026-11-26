# Kiến trúc và ranh giới dữ liệu

Static ES modules, không runtime npm dependency hay server24/7. Build theo allow-list index/icon/headers/src/styles/data/assets/docs. Không copy token, private backup, node_modules hoặc môi trường.

| Loại dữ liệu | Nơi lưu | Phạm vi |
|---|---|---|
| Seed project, RSS snapshot, nghiên cứu/nguồn | Static JSON/JS và public build | Ai mở site/source cũng đọc được |
| Notes, prompts/tests, docs, tasks, saved articles, experiments/private metadata | LocalStorage và backup JSON do người dùng xuất | Riêng trình duyệt/origin; không tự upload |
| News cache, timer, recovery | LocalStorage riêng | Cùng thiết bị |
| GitHub PAT tùy chọn | GitHub Actions Secret của helper PRIVATE | Không vào frontend |
| Context ChatGPT | Textarea, clipboard hoặc file Markdown người dùng chọn | Chỉ chuyển khi người dùng tự dán/đính kèm |

LocalStorage không phải vault mã hóa hoặc cơ chế xác thực. Người cùng thiết bị có thể đọc; không có multi-device sync. JSON import/export là đường chuyển máy/host. Dữ liệu cũ nằm trong legacy ở máy, không trong production seed.

GitHub public: tự refresh nếu cache>12giờ, manual sync, tối đa300repo; quota60requests/giờ/IP không auth. Commit/README tải theo yêu cầu. Merge giữ status/notes/next; deleted repo có tombstone. README là plaintext đã escape.

Radar: khi mở nếu cache>15phút, manual refresh, source statuses. Browser RSS phụ thuộc CORS; snapshot qua GitHub Actions là fallback. HN official API, DEV API, GitHub releases và RSS/Atom được hỗ trợ; Facebook/Threads/Reddit/nguồn không có quyền là manual link. YouTube public RSS dùng khi có channel_id hợp lệ do người dùng cung cấp. Không scraping nhóm kín hoặc vượt xác thực.

News dedupe dùng canonical URL bỏ fragment/tracking, không tuyên bố phát hiện mọi bài repost khác domain. Heuristic xếp hạng: từ khóa kỹ thuật40, tính ứng dụng15, primary10, độ mới tối đa25. Không phải AI xác minh hay peer review. Trích đoạn giữ ngôn ngữ gốc; tiếng Việt dùng context sang ChatGPT và lưu response thật.

RSS script timeout10giây, giới hạn2MB, chặn private/local network và port lạ, kiểm tra redirect; allow-list official public hosts để hoạt động qua proxy chuẩn. Lỗi từng nguồn giữ tin cũ với ngày gốc. Không gắn giờ build thành giờ xuất bản.

ChatGPT-first: không dựa vào URL prefill không có contract ổn định, không session cookies, không API không chính thức. Copy context/Markdown + mở chatgpt.com là workflow tối thiểu. Plus không mặc định bao OpenAI API. Không gửi private context khi chỉ mở trang; người dùng kiểm tra trước khi dán.
