# Trợ lý

Trợ lý chạy trên máy tính của bạn và nói chuyện với bạn qua Telegram. Trợ lý không gửi báo cáo hằng ngày, chỉ nhắn khi có tin tuyển dụng đạt 8 điểm, có công ty trả lời, có bài cần bạn tự mở, hoặc có bảng thống kê tuần, tháng.

## Cài đặt

Cần Node.js 24, Python 3 và Claude Code đã đăng nhập. Chạy một lần trong thư mục dự án:

```sh
npm ci --ignore-scripts
npx playwright install chromium
```

Sau đó bấm đúp **1. Cai dat.cmd** ở thư mục gốc. Trang cài đặt mở trong trình duyệt, chỉ máy bạn vào được, và có nút mở từng chỗ cần tới:

| Bước | Mở ở đâu | Dùng để |
| --- | --- | --- |
| 1. Khóa Gemini | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | Chấm điểm, tóm tắt Radar, tra công ty, đọc ảnh |
| 2. Khóa Groq | [console.groq.com/keys](https://console.groq.com/keys) | Hiểu câu nhắn khi lên lịch, tìm web |
| 3. Bot Telegram | [t.me/BotFather](https://t.me/BotFather) | Nơi nhắn việc và nhận hồ sơ |
| 4. Trạm Google | [script.google.com/create](https://script.google.com/create) | Ghi Google Calendar, tạo nháp Gmail |
| 5. Chạy trợ lý | Nút trên trang | Bật, tắt, tự chạy khi mở máy |

Mỗi khóa được thử với dịch vụ thật trước khi lưu. Lần sau mở trợ lý bằng **2. Mo tro ly.cmd**, hoặc bật tự chạy khi mở máy.

Bỏ qua bước nào thì phần đó tắt, phần còn lại vẫn chạy. Không có khóa Gemini thì Claude làm mọi việc và chỉ tìm việc một lần mỗi ngày để giữ hạn mức.

## Nhắn cho bot

| Nhắn | Kết quả |
| --- | --- |
| "7 giờ tối thứ sáu đi khám răng ở quận 3, nhắc trước 1 tiếng" | Thêm vào Google Calendar, có nút xóa ngay dưới tin |
| "tập gym 18h thứ 2 4 6 hằng tuần" | Lịch lặp lại, có nhắc trước |
| "tuần này tôi có gì" | Đọc lịch |
| "hủy buổi khám răng" | Hỏi lại bằng nút trước khi xóa |
| Dán bài, gửi link hoặc ảnh chụp tin tuyển dụng | Chấm điểm; đạt 8 thì soạn CV và thư |
| `/viec`, `/tin` | Hồ sơ đang chờ, tin công nghệ hôm nay |
| `/tim` | Tìm việc ngay |
| `/thongke`, `/thang` | Bảng thống kê tuần này, tháng này |

Lịch, `/viec` và `/tin` dùng được cả khi máy tính tắt, vì trạm nằm trong tài khoản Google của bạn. Tin tuyển dụng, `/tim` và thống kê thì chờ tới khi trợ lý trên máy chạy.

Thiếu giờ, giờ đã qua hoặc ngày không có thật thì bot hỏi lại. Trùng với việc khác thì bot báo.

## Tìm việc

1. Vài giờ một lần, đọc tin ở Diễn đàn UIT, TopCV, CareerViet, CareerLink và YBOX. Trợ lý theo robots.txt, đọc chậm và dừng khi trang từ chối. ITviec và JobsGO không cho đọc tự động nên đang tắt.
2. Loại tin trùng, hết hạn, sai địa điểm, sai cấp bậc hoặc thuộc công ty bạn không muốn nộp.
3. Mở lại các file trên GitHub để chắc rằng từng dữ kiện trong hồ sơ vẫn có bằng chứng.
4. Chấm trên thang 10. AI ghép yêu cầu với dữ kiện, còn điểm do mã tính. Kết quả sát ngưỡng được đọc lại.
5. Tin từ 8 điểm: tra công ty, xem hộp thư đã nộp chưa, viết CV một trang, thư riêng, và tin nhắn Zalo nếu nộp qua Zalo.
6. Mã kiểm từng con số, kỹ năng, tên cấm. Một lượt đọc khác đóng vai nhà tuyển dụng. Chưa đạt thì viết lại, tối đa ba vòng.
7. Gửi vào Telegram: file CV, thư, lý do chấm điểm và các nút. Nộp qua email thì bấm **Gửi**, xem lại người nhận rồi bấm lần nữa, thư mới đi.

### Facebook

Facebook không cho phần mềm đọc nhóm, và trợ lý không đăng nhập thay bạn. Có ba đường hợp lệ:

- **Bạn gửi bài cho bot.** Dán nội dung hoặc gửi ảnh chụp màn hình. Đây là đường chắc chắn nhất.
- **Email thông báo của nhóm.** Trong nhóm, bật thông báo tất cả bài viết. Trong Cài đặt Facebook, mục Thông báo, bật Email. Trạm Google chỉ đọc thư có chữ ký thật của Facebook. Bài được gửi trọn vẹn thì chấm luôn, bài bị cắt thì bạn nhận link.
- **Bài công khai trên công cụ tìm kiếm.** Mỗi ngày một lần, kết quả là link để bạn tự mở.

Thư báo việc của LinkedIn, ITviec và các trang tương tự cũng được đọc theo cách thứ hai.

## AI nào làm việc gì

| Việc | AI | Tốn hạn mức Claude |
| --- | --- | --- |
| Chấm điểm, tóm tắt Radar, soát lần đầu | Gemini 3.8 Flash, dự phòng 3.5 Flash-Lite | Không |
| Đọc ảnh tin tuyển dụng | Gemini 3.5 Flash-Lite | Không |
| Tìm web, tra công ty, ngách thu nhập | Groq (GPT-OSS 20B có công cụ tìm web, hạn mức riêng với phần chat), Gemini 3.5 Flash-Lite xếp kết quả | Không |
| Hiểu câu nhắn lên lịch | Groq, dự phòng Gemini 3.5 Flash-Lite | Không |
| Đọc trạng thái hộp thư | Mã, không dùng AI | Không |
| Viết CV, thư, tin nhắn | Claude Opus | Có, chỉ với tin từ 8 điểm |
| Soát lần cuối | Claude Sonnet | Có, chỉ với tin từ 8 điểm |

Link tìm web chỉ lấy từ trang mà công cụ thật sự đã mở, không lấy từ câu trả lời của AI, vì AI có lúc bịa link. Thiếu khóa Groq hoặc Gemini thì Claude tra công ty và tìm ngách, còn phần tìm bài công khai tạm nghỉ.

Mỗi lượt gọi chỉ nhận đúng phần dữ liệu của việc đó, không mang theo lịch sử. Bảng thống kê đếm số lượt của từng AI. Đổi phân công bằng mục `ai` trong `cau-hinh.json`.

## Thống kê

Bảng tuần được lập tối Chủ nhật, bảng tháng vào tối ngày cuối tháng, gửi thành một ảnh trong Telegram. Bản đầy đủ nằm ở **Workspace, Thống kê** trong Lab. Bảng gồm hồ sơ đã soạn, đã nộp, công ty trả lời, commit trên GitHub, giờ có lịch và lượt gọi AI, có so với kỳ trước. Số nào không lấy được thì ghi rõ, không thay bằng 0.

## Xem trong Lab

Mở Career Lab, mục **Chờ duyệt**, bấm **Chọn thư mục của trợ lý** và chọn thư mục dữ liệu bên dưới. Cần Chrome hoặc Edge trên máy tính. Không có gì được tải lên máy chủ.

## Dữ liệu và tùy chọn

Dữ liệu riêng nằm ở `../ung-tuyen/tro-ly`, cạnh thư mục dự án. Đổi chỗ bằng biến `LAB_AGENT_HOME`. Trợ lý không chạy nếu thư mục này nằm trong repo công khai.

| File | Nội dung |
| --- | --- |
| `ho-so.json` | Dữ kiện về bạn, mỗi dữ kiện có bằng chứng trên GitHub hoặc `xacNhan: true` |
| `cau-hinh.json` | Tùy chọn, chỉ ghi mục muốn khác mặc định |
| `khoa.json` | Các khóa. Đừng gửi file này cho ai |
| `trang-thai.json`, `lab.json` | Tin đã đọc, kết quả cho trang Lab |
| `ho-so/`, `thong-ke/`, `nhat-ky/` | CV và thư từng tin, ảnh thống kê, nhật ký |

| Tùy chọn | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `nguong` | 8 | Điểm tối thiểu để soạn hồ sơ |
| `quetMoiGio` | 4 | Số giờ giữa hai lần tìm việc, 0 là chỉ tìm khi bạn nhắn `/tim` |
| `tuKhoa` | 6 cụm từ | Từ khóa tìm việc |
| `toiDaHoSo` | 5 | Số hồ sơ tối đa mỗi lần chạy |
| `tranhCongTy` | | Công ty không nộp |
| `timWeb`, `radar`, `ngachThuNhap`, `thongKeTuan`, `thongKeThang` | `true` | Tắt từng phần |
| `tuDongGui` | `false` | Cho phép tự gửi email ứng tuyển |

Khi bật `tuDongGui`, thư chỉ tự đi nếu tin ghi rõ email nhận, hồ sơ đạt ngưỡng và qua vòng soát, không có cảnh báo, không có câu cần bạn tự trả lời, và hộp thư chưa có liên hệ trước đó.

Chạy từng phần bằng lệnh: `node backend/tro-ly/run.mjs career`, `radar`, `income`, `week` hoặc `month`. Thêm `--khong-thu` để không đụng tới Gmail và Telegram.

## Riêng tư và an toàn

- **Gemini miễn phí:** Google được dùng nội dung gửi lên để cải thiện sản phẩm. Tên, số điện thoại, email, LinkedIn và GitHub của bạn được thay bằng nhãn trước khi gửi. Kỹ năng, dự án, trường và kỳ thực tập thì Gemini thấy.
- **Groq:** mặc định không lưu nội dung gửi lên.
- **Telegram:** CV và thư đi qua máy chủ Telegram khi gửi cho bạn. Bot chỉ nghe tài khoản của bạn.
- **Trạm Google:** chỉ nhận lệnh có khóa ghép. Máy tính không ra lệnh gửi thư cho người khác được khi `tuDongGui` tắt. Muốn gỡ, chạy hàm `goBo` trong Apps Script rồi xóa dự án.
- AI đọc tin tuyển dụng không có công cụ nào, nên lời lẽ cài trong tin không điều khiển được trợ lý.
- Khi tra công ty, chỉ tên công ty được đưa lên công cụ tìm kiếm.

## Tin trên Radar

Workflow `Refresh Radar` đọc nguồn tin hai lần mỗi ngày và đẩy `news.json` lên nhánh `radar-data`. Trang Lab lấy bản mới nhất từ nhánh này, không cần triển khai lại.
