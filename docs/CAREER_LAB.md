# Career Lab

Career Lab giúp một người tìm việc trả lời ba câu hỏi: tin nào đáng xem, mình có gì để chứng minh, và hồ sơ nào đang chờ xử lý. Mọi thứ chạy trong trình duyệt, không cần tài khoản hay API trả phí.

## Bắt đầu

1. Mở **Career Lab → Hồ sơ & CV → Sửa hồ sơ**. Điền thông tin liên hệ, kinh nghiệm, học vấn và kỹ năng, hoặc bấm **Nhập CV**.
2. Bấm **Quét repository**, chọn dự án muốn dùng. Mở **Chi tiết** để ghi mục tiêu và phần bạn trực tiếp làm, rồi bật **Cho phép dùng trong CV**.
3. Sang **Việc làm**, bấm **Tìm việc mới** hoặc **Thêm JD**. Tiêu chí và trọng số nằm trong **Tiêu chí**.
4. Mở một tin và làm theo bước đang được tô đậm: Quan tâm → Tạo CV → Soạn & kiểm tra email → tự gửi → Tôi đã ứng tuyển.

## Quy trình

```mermaid
flowchart LR
  A[Phát hiện] --> B[Chuẩn hóa] --> C[Xác minh] --> D[Gộp trùng] --> E[Chấm điểm] --> F[Xem xét]
  F --> G[Chuẩn bị CV] --> H[Soạn hồ sơ] --> I{Người dùng duyệt và tự gửi} --> J[Theo dõi]
```

Đây là pipeline cố định gồm các hàm thuần, không dùng agent. Kết quả giống nhau với cùng đầu vào nên kiểm thử được.

| Tệp trong `frontend/src/` | Vai trò |
| --- | --- |
| `career-text.js`, `career-skills.js` | Đọc ngày, lương, trợ cấp, số năm kinh nghiệm; nhận diện khoảng 85 kỹ năng. |
| `career-import.js`, `career-sources.js` | Nhập thủ công và adapter cho từng nguồn. |
| `career-filter.js` | Áp tiêu chí, gộp tin trùng, nhận tin đăng lại. |
| `career-evidence.js`, `career-match.js` | Bằng chứng từ GitHub và cách tính điểm. |
| `career-cv.js`, `career-letters.js` | Tạo CV, kiểm tra nội dung, soạn thư. |
| `career-tracker.js` | Trạng thái, nhắc việc, số liệu tổng quan. |
| `career-ai.js` | Lớp AI tùy chọn. |
| `career-model.js` | Cấu trúc dữ liệu, giá trị mặc định, chuẩn hóa. |
| `career.js`, `career-view.js` | Điều khiển và giao diện. |

## Nguồn tin

Lab gọi trực tiếp API hoặc RSS công khai: Remotive, Jobicy, Remote OK, We Work Remotely, và trang tuyển dụng công ty dùng Greenhouse, Lever, Ashby hoặc SmartRecruiters. Có thể thêm công ty trong **Nguồn**. Trang công ty được hỏi lại sau ít nhất 1 giờ, các nguồn còn lại sau 6 giờ.

LinkedIn, ITviec, TopCV, VietnamWorks, Indeed, Facebook và các trang tương tự không có API công khai hoặc không cho phép đọc tự động. Với những trang này, dán JD hoặc dùng dấu trang **Lưu tin vào Lab** trên trang đang mở. Trên LinkedIn và Facebook, dấu trang chỉ lấy phần bạn bôi đen.

Lab không suy đoán: tin không nêu hạn, lương hoặc trợ cấp thì các mục đó để trống và hiện “chưa rõ”.

## Cách tính điểm

| Phần | Trọng số mặc định | Giá trị |
| --- | --- | --- |
| Kỹ năng kỹ thuật | 35 | Có bằng chứng 1, tự xác nhận 0,6, còn lại 0. Kỹ năng bắt buộc nặng hơn kỹ năng ưu tiên. |
| Mức liên quan của dự án | 25 | Phần kỹ năng trong JD mà hai dự án phù hợp nhất phủ được. |
| Kinh nghiệm | 15 | So số năm yêu cầu với hồ sơ. |
| Học vấn | 10 | Nhóm ngành và bằng cấp nêu trong JD. |
| Ngoại ngữ | 5 | Ngoại ngữ nêu trong JD và có trong hồ sơ. |
| Địa điểm & hình thức | 10 | Theo tiêu chí. |

Phần nào JD không nêu thì không tính, và trọng số được chia lại cho các phần còn lại. Lab hiện cả điểm cao nhất có thể nếu bạn xác nhận những mục chưa rõ. **Điểm đo mức trùng khớp với hồ sơ đã lưu, không phải xác suất trúng tuyển.**

Mỗi kỹ năng thuộc một trong bốn nhóm: đã có bằng chứng trong dự án, đã có kiến thức, chưa đủ thông tin xác nhận, chưa có kinh nghiệm. Kỹ năng không có trong hồ sơ luôn vào nhóm “chưa đủ thông tin”, không bị kết luận là không biết.

### Thế nào là bằng chứng

- **Tính:** tệp mã nguồn có import thư viện, tệp cấu hình, tệp kiểm thử, hoặc kỹ năng bạn tự xác nhận kèm mô tả.
- **Không tính:** thư viện chỉ được khai báo trong `requirements.txt` hoặc `package.json`.
- Repository fork chỉ được tính sau khi bạn xác nhận phần mình trực tiếp làm.
- Dự án trong danh sách chặn không bao giờ vào CV, kể cả khi được thêm bằng tay.

## CV và thư

CV theo vị trí chỉ sắp xếp và chọn lọc nội dung đã có. Trước khi xuất, Lab dò kỹ năng, số liệu, công ty, chứng chỉ và dự án không có trong hồ sơ. Các mục đó phải được sửa hoặc bạn xác nhận từng mục. Bộ dò làm việc theo từ khóa và con số nên không thay cho việc tự đọc lại.

CV xuất bằng lệnh in của trình duyệt (chọn Lưu thành PDF), HTML hoặc văn bản. Lab không sửa trực tiếp tệp .docx hoặc PDF của bạn.

Lab không gửi email. Sau khi bạn đánh dấu đã kiểm tra, Lab mở cửa sổ soạn thư trong Gmail hoặc ứng dụng mail. Bạn đính kèm CV và bấm gửi. Sửa nội dung thì phải duyệt lại.

## AI (tùy chọn)

- **Không cần API:** trong một tin, bấm **Phân tích bằng AI → Chép và mở Claude**, dán vào khung chat, rồi dán JSON trả về.
- **Có API:** chọn Claude, Gemini, API tương thích OpenAI hoặc Ollama trong **Hồ sơ & CV → Cài đặt AI**. Với Claude, để trống tên model thì Lab dùng `claude-opus-5-6`. Cài đặt này cũng bật nút **Gửi tới Claude** ở các trang khác. Có thể trỏ địa chỉ API qua Cloudflare AI Gateway.

Mỗi lần phân tích gọi tối đa hai lượt trên model chính và một lượt trên model dự phòng, chờ tối đa 60 giây mỗi lượt (Claude: 180 giây), và bị giới hạn theo giờ. Kết quả phải đúng cấu trúc mới được lưu. JD và hồ sơ không đổi thì dùng lại kết quả cũ. Chi phí chỉ được tính khi bạn nhập đơn giá token.

## Dữ liệu và riêng tư

| Dữ liệu | Nơi lưu |
| --- | --- |
| Hồ sơ, tin, CV, thư, lịch sử | `state.career` trong localStorage và tệp sao lưu JSON |
| Lịch phỏng vấn, follow-up | Task trong Workspace |
| API key | sessionStorage, mất khi đóng tab, không vào sao lưu |

- Bản HTML công khai của Lab không chứa dữ liệu Career Lab, trừ khi bạn chọn kèm dữ liệu riêng.
- Prompt AI không kèm thông tin liên hệ của bạn hay lịch sử ứng tuyển. Email và số điện thoại xuất hiện trong JD được che.
- JD, README và kết quả AI là dữ liệu không tin cậy: chuyển thành văn bản, escape khi hiển thị, và không ảnh hưởng tới quy tắc lọc. Câu giống lệnh dành cho AI được cảnh báo.
- localStorage không mã hóa. Người dùng chung máy và trình duyệt có thể đọc.

`state.career.schema` đang là 1. Bản sao lưu cũ không có phần này được thêm giá trị mặc định. Dữ liệu từ schema mới hơn được giữ nguyên và khóa chỉnh sửa. Bản Lab cũ hơn giữ nguyên phần `career` khi mở, nên có thể quay lại phiên bản trước mà không mất dữ liệu.

## Kiểm thử

```sh
npm run check            # kiểu, lint, unit test, nguồn tin, build
npm run test:career:e2e  # luồng Career Lab ở 4 kích thước màn hình
```

Unit test nằm ở `tests/lab/career-jobs.test.js` và `tests/lab/career-docs.test.js`. E2E dùng mạng giả lập và đi hết luồng từ tìm tin tới khôi phục bản sao lưu.

## Giới hạn

- Kỹ năng ngoài danh mục không được nhận ra. Tin chỉ có một kỹ năng nhận ra được sẽ không được xếp “Nên ứng tuyển”.
- Quét GitHub không đăng nhập bị giới hạn 60 lượt gọi mỗi giờ, mỗi repository tốn 4 lượt. Mỗi repository chỉ đọc tối đa 30 tệp mã nguồn.
- Lab chỉ tìm tin và nhắc việc khi đang mở.
- Tối đa 600 tin. localStorage thường giới hạn khoảng 5 MB cho mỗi địa chỉ site.
- Các adapter API AI mới được kiểm thử bằng phản hồi giả lập.
