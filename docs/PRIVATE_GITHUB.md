# GitHub riêng tư — không token trong frontend

Public sync đọc REST API không cần key. Private sync trực tiếp cần backend OAuth/session riêng; Lab tĩnh không giả lập phần đó. Có thể lưu URL private thủ công và mở bằng phiên GitHub bình thường.

Phương án có xác thực, tùy chọn:

1. Tạo helper repository **PRIVATE**. Chép mẫu `scripts/private-repo-export.yml` từ mã nguồn Lab vào `.github/workflows/private-repo-export.yml` của repo helper. Giữ điều kiện `github.event.repository.private == true` để job chỉ chạy trong repo riêng tư.
2. Tự tạo fine-grained PAT read-only chỉ cho repo được phép. Lưu vào GitHub helper → Settings → Secrets and variables → Actions dưới tên `LAB_READ_TOKEN`. Không gửi token cho Lab hoặc ChatGPT, không commit vào source. Metadata read là quyền tối thiểu; kiểm tra endpoint với scope được cấp.
3. Run workflow trong helper PRIVATE. Nó đọc metadata owner/private bằng gh api, không đọc code. Không in JSON/token vào log. File được lưu artifact có thời hạn1ngày và chỉ người có quyền vào repo helper được đọc.
4. Tải artifact, giải nén private-repos.json. Lab → Kết nối GitHub → Nhập metadata repo riêng tư. Dữ liệu được merge trên thiết bị và gắn nhãn private. Không đưa JSON này lên public build/repo.
5. Thu hồi token/xóa artifact khi không cần. Private Actions có quota included theo tài khoản; không bật paid overage nếu yêu cầu0đ.

Đây là export/import có xác thực tại GitHub, không phải live OAuth private sync hay cross-device cloud sync. Metadata cũng có thể nhạy cảm, nên giữ trong helper PRIVATE và backup cá nhân.
