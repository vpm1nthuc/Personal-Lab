# Trợ lý hằng ngày

Trợ lý chạy trên máy tính của bạn, dùng gói Claude đang có qua Claude Code, không cần API key. Mỗi ngày trợ lý làm ba việc và gửi một email tóm tắt về hộp thư của chính bạn. Mỗi tuần có thêm phần nghiên cứu ngách thu nhập.

## Trợ lý làm gì

**Tìm việc**

1. Đọc tin mới ở Diễn đàn UIT, TopCV, CareerViet, CareerLink và YBOX. Trợ lý tuân theo robots.txt, đọc chậm, tối đa 9 trang mỗi nguồn trong một lần chạy và dừng ngay khi trang từ chối. ITviec và JobsGO không cho đọc tự động nên đang tắt.
2. Loại tin trùng, hết hạn, sai địa điểm, sai cấp bậc hoặc thuộc công ty bạn không muốn nộp.
3. Mở lại các file trên GitHub để chắc rằng từng dữ kiện trong hồ sơ vẫn có bằng chứng. Dữ kiện mất bằng chứng bị bỏ khỏi lần chạy đó.
4. Chấm từng tin trên thang 10. Claude đọc và ghép yêu cầu với dữ kiện, còn điểm do mã tính. Kết quả sát ngưỡng được đọc lại lần hai, hai lần lệch nhau thì đọc lần ba và lấy kết quả ở giữa.
5. Tin từ 8 điểm: tra công ty, tra hộp thư xem đã nộp chưa, rồi viết CV một trang và thư riêng.
6. Mã kiểm từng con số, kỹ năng, tên cấm. Một lượt đọc thứ hai đóng vai nhà tuyển dụng chấm lại. Chưa đạt thì viết lại, tối đa ba vòng. Hồ sơ vẫn chưa đạt được ghi rõ là cần bạn sửa.
7. Nộp qua email: để nháp trong Gmail, đã đính kèm CV. Nộp qua Zalo: soạn sẵn tin nhắn. Nộp trên trang tuyển dụng: có CV và thư để dán.

**Tóm tắt công nghệ**: chọn tin theo chủ đề bạn quan tâm, đọc bài gốc, viết phần mở đầu cho Tech Radar gồm có gì mới, ảnh hưởng gì tới bạn, nên học gì. Câu có con số không nằm trong bài gốc bị bỏ.

**Ngách thu nhập** (mỗi tuần một lần): đề xuất ý tưởng nhỏ kèm nguồn. Trợ lý mở từng trang được dẫn để tìm con số đã nêu. Trang không tồn tại hoặc nói khác thì bị loại.

## Cài đặt

Cần Node.js 24, Python 3, Claude Code đã đăng nhập và đã nối Gmail trong phần Connectors của claude.ai.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run tro-ly
```

Dữ liệu riêng nằm ở `../ung-tuyen/tro-ly`, cạnh thư mục repo. Đổi chỗ bằng biến môi trường `LAB_AGENT_HOME`. Trợ lý không chạy nếu thư mục này nằm trong repo công khai.

| File | Nội dung |
| --- | --- |
| `ho-so.json` | Dữ kiện về bạn. Mỗi dữ kiện có file bằng chứng trên GitHub hoặc `xacNhan: true` nếu bạn tự xác nhận. |
| `cau-hinh.json` | Tùy chọn. Chỉ ghi những mục muốn khác mặc định. |
| `lab.json` | Kết quả cho trang Lab. |
| `phan-hoi.json` | Quyết định và chủ đề quan tâm, do trang Lab ghi. |
| `ho-so/` | CV, thư và kết quả soát của từng tin. |
| `nhat-ky/` | Nhật ký từng ngày. |

Chạy từng phần: `node backend/tro-ly/run.mjs career`, `radar` hoặc `income`. Thêm `--khong-thu` để không đụng tới Gmail.

### Xem trong Lab

Mở Career Lab, mục **Chờ duyệt**, bấm **Chọn thư mục của trợ lý** và chọn thư mục dữ liệu ở trên. Cần Chrome hoặc Edge trên máy tính. Trình duyệt khác mở được file `lab.json` nhưng không ghi lại quyết định. Không có gì được tải lên máy chủ.

### Chạy tự động mỗi ngày

```powershell
powershell -ExecutionPolicy Bypass -File backend\tro-ly\cai-lich.ps1 -Gio 07:30
powershell -ExecutionPolicy Bypass -File backend\tro-ly\cai-lich.ps1 -Go
```

Dòng đầu đặt lịch, dòng sau gỡ lịch. Máy tắt lúc hẹn thì trợ lý chạy khi bật lại.

## Tùy chọn trong cau-hinh.json

| Mục | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `nguong` | 8 | Điểm tối thiểu để soạn hồ sơ. |
| `tuKhoa` | 6 cụm từ | Từ khóa tìm việc. |
| `toiDaHoSo` | 5 | Số hồ sơ tối đa mỗi lần chạy. |
| `tranhCongTy` | | Công ty không nộp. |
| `tuDongGui` | `false` | Cho phép tự gửi email ứng tuyển. |
| `toiDaTuGui` | 2 | Số thư tự gửi tối đa mỗi lần chạy. |
| `radar`, `ngachThuNhap`, `emailBaoCao` | `true` | Tắt từng phần. |

Khi bật `tuDongGui`, thư chỉ được gửi nếu đủ mọi điều kiện: nộp qua email ghi rõ trong tin, đạt ngưỡng điểm, qua vòng soát, không có cảnh báo, không có câu nào cần bạn tự trả lời, tra được công ty và hộp thư chưa có liên hệ trước đó. Thiếu một điều thì hồ sơ vẫn nằm ở nháp.

## Giới hạn an toàn

- Lượt Claude đọc tin tuyển dụng và bài báo không có công cụ nào, nên lời lẽ cài trong tin không thể làm gì ngoài việc cho ra một câu trả lời sai.
- Lượt Claude gọi Gmail không nhìn thấy nội dung tin. Người nhận, tiêu đề, nội dung và file do mã điền, và chỉ được gọi một lần.
- Email báo cáo chỉ gửi tới địa chỉ trong `ho-so.json`.
- Khi tra công ty, chỉ tên công ty được đưa lên công cụ tìm kiếm.

## Tin trên Radar

Workflow `Refresh Radar` đọc nguồn tin hai lần mỗi ngày và đẩy `news.json` lên nhánh `radar-data`. Trang Lab lấy bản mới nhất từ nhánh này, không cần triển khai lại.
