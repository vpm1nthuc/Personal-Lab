# AI Usage & Workflow Center

Mở **Workspace → Mở AI Usage**. Module chạy trên Personal AI Lab hiện tại và dùng cùng chế độ sáng/tối, các thao tác sao lưu và danh mục Projects.

## 1. Trạng thái triển khai

| Trạng thái | Hạng mục | Phạm vi |
| --- | --- | --- |
| COMPLETED | Theo dõi quota | Hai cửa sổ độc lập. Lab lưu % còn lại, UTC, reset, nguồn và độ mới. Qua reset chuyển STALE. |
| COMPLETED | Workflow, mức ưu tiên và prompt | Liên kết Projects, hồ sơ riêng, milestones, task cha/con, dependency, blocker, lịch sử trạng thái, bằng chứng, 5 mẫu Astra/Sol và model tùy chọn. |
| COMPLETED | Phiên, báo cáo và sao lưu | Timer bắt đầu rõ ràng, pause/resume, lịch rảnh, snapshot trước/sau, báo cáo ngày/tuần/tháng và theo dự án, xuất JSON/CSV/Markdown. |
| COMPLETED | Nhắc trong Lab | Hộp thư, nhóm sự kiện, giờ yên tĩnh đối với thông báo hệ thống, ưu tiên, chống lặp, cooldown, snooze và dismiss. Có xuất lịch iCalendar. |
| PARTIAL | Web Push khi đóng Lab | Có manifest, service worker và Worker Cron có xác thực. Chỉ gửi lịch đã đồng bộ. Cần triển khai Worker riêng và kiểm tra trên thiết bị. |
| BLOCKED | Xác nhận push trên iPhone thật | Cần iPhone đã cài Lab lên Home Screen và Worker cá nhân. Mô phỏng trình duyệt chưa chứng minh APNs hoặc hành vi hệ điều hành. |
| NOT IMPLEMENTED | Đồng bộ usage Plus trực tiếp từ website | Lab dùng dữ liệu người dùng nhập từ dashboard chính thức. Ứng dụng không sở hữu credential ChatGPT hoặc cầu nối vào máy người dùng. |
| NOT IMPLEMENTED | Sync dữ liệu công việc đa thiết bị và thực thi agent | Có sao lưu/khôi phục thủ công. Prompt được người dùng chủ động sao chép, mở và gửi. |

## 2. Sử dụng hằng ngày

1. **Tổng quan → Cập nhật usage**. Lấy phần trăm còn lại và cả ngày, giờ reset từ màn hình Codex. Nhập giờ theo múi giờ hiển thị trong biểu mẫu, mặc định Asia/Ho_Chi_Minh. Hai ô nhập độc lập. Đừng điền nếu dashboard không hiển thị phần trăm đáng tin cậy. [Usage Codex](https://chatgpt.com/codex/settings/usage)
2. **Dự án → Theo dõi dự án**. Chọn một project trong danh mục hoặc tạo hồ sơ riêng. Ghi mục tiêu, kỹ thuật, mốc và rủi ro. Milestone hiện tại có thể thêm hoặc đánh dấu hoàn thành.
3. **Hàng công việc → Thêm task**. Điền loại công việc, mức ưu tiên, thời lượng, tiêu chí nghiệm thu, deadline, phạm vi và ID dependency nếu có. Dự trù usage là điểm phần trăm ước tính do bạn chọn. Để trống nếu thiếu cơ sở. Khi quota nhạy cảm, bộ đề xuất bỏ qua task chưa có dự trù.
4. Chuyển sang **READY** khi có tiêu chí và toàn bộ dependency hoàn thành. Mở **Tạo prompt**, đọc và chỉnh trước khi sao chép. Mẫu Astra thiết kế/review và Sol triển khai/debug/test chỉ là khuyến nghị. Bạn chọn model thực tế khi bắt đầu phiên.
5. Tạm dừng khi ngừng làm và cập nhật usage trước khi kết thúc nếu cần đo chênh lệch. Ở trạng thái **NEEDS_REVIEW**, rà soát commit/PR hoặc chạy test. Ghi bằng chứng rồi chuyển **DONE**. Kết quả AI tự báo chưa đủ làm bằng chứng.
6. **Báo cáo** chọn kỳ, dự án và xem các kỳ trước. Dùng CSV cho dữ liệu phiên, Markdown cho báo cáo và JSON cho khôi phục toàn Lab. Bản CSV xử lý nguy cơ dữ liệu mở thành công thức trong bảng tính.

### Cách hiểu các số

- Dữ liệu mang nhãn tự nhập, đã đối chiếu hoặc ước tính. Quá tuổi cấu hình hoặc qua giờ reset thì các quyết định quota chờ xác nhận. Lab không giả định cách OpenAI tính usage theo từng lượt nhắn.
- Hai cửa sổ là các giới hạn cùng áp dụng. Không cộng % sử dụng giữa hai cửa sổ. Chênh lệch trong báo cáo lấy từ snapshot hợp lệ trước và sau cùng mốc reset, có thể bao gồm hoạt động khác cùng tài khoản. Đây là dữ liệu tài khoản, không dùng để quy công suất cho từng model.
- Số dư trước reset là quan sát cuối **có ghi**, có thể khác số dư ngay sát reset. Không có số liệu thì để trống.
- Báo cáo mô tả số phiên, task được nghiệm thu, test, thời gian can thiệp khi có nhập và các thay đổi đã ghi. Cột READY → DONE là thời gian lịch. Thời lượng phiên là thời gian tích lũy sau khi bắt đầu, trừ phần pause.
- Mẫu báo cáo không suy diễn độ tiết kiệm model. Phiên tiếp tục tính thời gian khi đã bấm bắt đầu, kể cả chuyển ứng dụng, cho đến khi bạn tạm dừng hoặc kết thúc.

## 3. Nhắc việc và iPhone

| Chế độ | Điều kiện | Phạm vi |
| --- | --- | --- |
| Trong Lab | Mở trang, kể cả offline sau khi cache đã sẵn sàng | Ghi sự kiện vào hộp thư, vào đúng task, mở prompt. |
| Thông báo hệ thống khi mở Lab | Cấp quyền, bật cài đặt, trang đang hiển thị | Hiển thị nhắc theo sự kiện hợp lệ và cooldown. Hệ điều hành có quyền lọc. |
| Web Push có lịch | HTTPS, service worker, quyền thông báo, đăng ký Push và Worker đã nhận lịch | Cron mỗi 5 phút gửi lời nhắc chung trong phạm vi 7 ngày đã đồng bộ. |
| Lịch iCalendar | Xuất .ics và nhập vào ứng dụng Lịch | Hệ điều hành xử lý cảnh báo ngay cả khi đóng Lab. Nhập lại hoặc chỉnh sự kiện lịch nếu ngày giờ thay đổi. |

Gần reset chỉ đề xuất khi usage cả hai cửa sổ còn mới, hạn mức tuần đủ, giờ rảnh phù hợp và có task đủ điều kiện. Nhắc reset là lời nhắc kiểm tra số mới, không xác nhận quota đã hồi. Review, blocker và bug ưu tiên task cao hoặc khẩn. Deadline từ ưu tiên bình thường. Báo cáo định kỳ cần bật giờ và có phiên đã ghi trong kỳ trước.

### Cloudflare Worker mức miễn phí

1. Dùng tài khoản Cloudflare Workers Free. Trong `workers/usage-reminders/wrangler.toml`, đặt `LAB_ORIGIN` bằng origin HTTPS thật của Lab, không có dấu gạch chéo cuối. Nếu đặt nhiều môi trường, dùng Worker riêng cho mỗi môi trường.
2. Tại thư mục `workers/usage-reminders`, chạy `node keys.mjs` trên máy riêng. Giữ kín hai dòng `LAB_PAIR_KEY` và `VAPID_PRIVATE_JWK`. Lưu bằng `npx wrangler secret put LAB_PAIR_KEY` và `npx wrangler secret put VAPID_PRIVATE_JWK`. Thêm `VAPID_SUBJECT` bằng `npx wrangler secret put VAPID_SUBJECT`, giá trị là địa chỉ liên hệ dạng `mailto:` hoặc URL HTTPS bạn quản lý. Không commit đầu ra tạo khóa.
3. Chạy `npx wrangler deploy`. Dùng URL HTTPS của Worker và **VAPID_PUBLIC_KEY**. Worker dùng một Durable Object SQLite, tối đa một thiết bị và 12 mốc cho mỗi lần đồng bộ. Tần suất Cron thấp nhưng vẫn chịu hạn mức và chính sách gói. Không kết nối API AI tính phí. [Giới hạn Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
4. Trên iPhone iOS 16.4+, mở Lab trong Safari, chọn **Chia sẻ → Thêm vào MH chính**, rồi mở Lab từ biểu tượng. Vào **Thông báo → Cấu hình Worker**, chọn đồng bộ và cấp quyền khi được yêu cầu. Nếu bản Home Screen chưa thấy dữ liệu từ Safari, xuất JSON ở Safari và nhập vào bản Home Screen. [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
5. Chọn **Gửi thông báo thử**. Sau đó tạo một lịch kiểm tra cách hiện tại 10–20 phút, đồng bộ lại, đóng Lab và khóa máy. Mở thông báo từ màn hình khóa, xác nhận hộp thư hiện đúng việc. Nếu muốn kết hợp máy tính và iPhone, mỗi thiết bị dùng một Worker riêng. Chọn **Gỡ thiết bị** trước khi di chuyển.

Push nhận lịch theo thao tác người dùng. Đồng bộ lại sau khi sửa deadline, giờ yên tĩnh, snooze, dismiss hoặc dữ liệu usage. Nếu xác nhận VAPID nhận thành công, đó là phản hồi từ push service, không phải biên nhận giao đến màn hình. Độ trễ Cron và hệ điều hành có thể làm thông báo xuất hiện muộn. Khi Worker hỏng hoặc quyền bị từ chối, sử dụng hộp thư Lab hoặc lịch của điện thoại.

## 4. Mã nguồn và bảo mật

| File / nhóm | Vai trò |
| --- | --- |
| `src/ai-usage-core.js` | Schema, normalize/migration, khoảng thời gian, độ mới, chấm điểm, dependency, prompt, scheduler và số liệu báo cáo. |
| `src/ai-usage.js`, `styles/ai-usage.css` | Sáu màn hình điều phối, biểu mẫu, nhập liệu, báo cáo, timer. |
| `src/ai-usage-push.js`, `usage-sw.js`, `manifest.webmanifest`, `assets/usage-icon-*.png` | Push client, offline shell, notification click, export .ics và Home Screen. |
| `src/main.js`, `src/studio.js`, `src/store.js` | Tích hợp Workspace, lưu cùng dữ liệu v3, chuẩn hóa backup và tạm dừng phiên trong bản sao. |
| `workers/usage-reminders/` | Cron, xác thực bearer, allowlist push service, VAPID, cấu hình Worker và tạo khóa. |
| `index.html`, `_headers`, `scripts/build.mjs`, `scripts/portable.mjs`, `scripts/serve.mjs` | Static/PWA và bản HTML di động đã bundle ES modules + CSS. |
| `tests/ai-usage*.test.js`, `scripts/usage-e2e.mjs`, `package.json`, `eslint.config.js` | Kiểm thử logic, endpoint, luồng trình duyệt và script build/check. |

Module dùng localStorage hiện có. Worker chỉ nhận endpoint push và các mốc UTC ở request đồng bộ. Endpoint này là định danh nhạy cảm, chỉ gửi qua HTTPS đến Worker do bạn cấu hình. Payload push rỗng; service worker tự đặt thông báo chung. Mã kết nối chỉ lấy từ form lúc gửi và không được ghi vào bản sao lưu. Private key chỉ ở Cloudflare secrets. Worker kiểm tra origin, bearer và đích Web Push, giới hạn lịch, từ chối chuyển hướng và khóa một subscription tại một thời điểm.

HTML công khai xuất từ Lab khởi tạo module trống. JSON cá nhân, report và HTML có chọn dữ liệu riêng chứa nội dung công việc ở dạng đọc được. Không tải những bản này lên host public. localStorage có thể mất khi xóa dữ liệu Safari và có thể đọc được bởi script chạy cùng origin. Chỉ chạy HTML tùy chỉnh đáng tin cậy, giữ backup riêng và kiểm tra nguồn trước khi mở. Fallback offline chỉ bao gồm các thành phần tĩnh đã cache, không bao gồm tích hợp mạng. Hãy dùng một origin HTTPS riêng cho dữ liệu riêng tư nếu chia sẻ máy/trình duyệt.

### Cơ sở nghiên cứu

OpenAI cung cấp Usage dashboard cho người dùng và tài liệu rate limit trong Codex App Server của ứng dụng tích hợp với client local. Tích hợp đó không được triển khai trong Lab static. Bản này chọn nhập tay hoặc chép và tự đối chiếu, tránh đưa thông tin phiên đăng nhập vào website. Mốc reset và cửa sổ có thể thay đổi theo gói, nên thời gian người dùng quan sát là dữ liệu đầu vào. [Dùng Codex với gói ChatGPT](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan) · [Cách reset hoạt động](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex) · [Codex App Server](https://learn.chatgpt.com/docs/app-server)

## 5. Build, host và phục hồi

- Dùng Node.js 22+ và chạy `npm ci`, rồi `npm run check`. Chạy `npm run dev` để xem `dist`.
- Host tĩnh bằng Netlify Free hoặc Cloudflare Pages Free nếu tài khoản phù hợp. Triển khai **nội dung trong `dist/`** với `index.html` nằm ở thư mục gốc của site. Giữ các file manifest và service worker nếu dùng PWA. Cloudflare Worker Web Push được triển khai riêng theo hướng dẫn trên.
- Bản HTML di động có ở `dist/portable/index.html`. Mở một file để dùng tính năng local; để cài PWA, dùng bản `dist/` nhiều file. Đưa Lab lên host khác làm thay đổi origin, vì vậy hãy chuyển dữ liệu bằng JSON.
- Khi thay máy, xuất toàn bộ Lab tại **Báo cáo → JSON Lab** hoặc **Workspace → Kho làm việc → Xuất JSON**, lưu bản riêng. Trên máy mới, **Nhập JSON v1 / v2 / v3**, kiểm tra xem trước rồi xác nhận. Khôi phục snapshot, task, prompt, báo cáo và phiên ở trạng thái đã pause. Cài lại quyền hệ thống và đăng ký Web Push trên thiết bị mới.

## 6. Kiểm thử và vận hành

`npm run check` chạy kiểm tra kiểu hiện có, lint, Node tests, Python tests và build. Hai bộ test mới kiểm tra reset/staleness, timezone/DST, điểm task, giới hạn tuần, dependency, mẫu prompt, điều kiện nhắc, cooldown/dedupe/snooze, lịch không có việc, báo cáo thiếu dữ liệu, backup, xuất public, endpoint xác thực, payload tối thiểu và chữ ký VAPID.

`npm run test:usage:e2e` là bài kiểm thử Chromium đầy đủ nếu máy có Playwright Chromium. Tùy chọn `CHROMIUM_PATH` nhận đường dẫn Chromium đã cài. Cần phục vụ bản build trước khi chạy script. Kịch bản gồm nhập usage, tạo task, ghi phiên, export, reset, offline và HTML độc lập. Xem báo cáo bàn giao để biết kết quả xác minh trong môi trường triển khai lần này.

Kiểm thử thật sau khi nối Worker

- Từ chối cấp quyền, sau đó xác nhận hộp thư vẫn chạy.
- Mở iPhone từ Safari thường rồi từ biểu tượng Home Screen và kiểm tra trạng thái hướng dẫn.
- Chặn mạng, dùng hộp thư đã cache, bật mạng và thử đồng bộ lại.
- Đóng app trước mốc Cron. Kiểm tra thông báo trên màn hình khóa, đúng origin khi chạm và chỉ có dữ liệu chung.
- Đổi giờ yên tĩnh, hoãn hoặc gỡ một mốc rồi đồng bộ. Kiểm tra lịch cũ không tiếp tục gửi.
- Tắt Worker tạm thời. Lab vẫn nhập usage, lưu task và xuất báo cáo. Màn cấu hình cần báo lỗi khi người dùng gửi yêu cầu.
- Gỡ subscription, kiểm tra không còn lịch trên Worker rồi ghép lại nếu chuyển máy.

Hướng cải tiến tiếp theo là kiểm thử WebKit/iPhone thực tế, cải thiện biên nhận local cho Web Push, nhập tệp quan sát đã xác minh từ Codex App Server nếu có client local và thêm history dạng append-only khi khối lượng dữ liệu lớn hơn giới hạn localStorage.
