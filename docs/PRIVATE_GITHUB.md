# GitHub riêng tư — không token trong frontend

Public sync đọc REST API không cần key. Private sync trực tiếp cần backend OAuth/session riêng; Lab tĩnh không giả lập phần đó. Có thể lưu URL private thủ công và mở bằng phiên GitHub bình thường.

Phương án có xác thực, tùy chọn:

1. Tạo helper repository **PRIVATE**. Chép mẫu ở cuối trang này vào `.github/workflows/private-repo-export.yml` của repo helper. Giữ điều kiện `github.event.repository.private == true` để job chỉ chạy trong repo riêng tư.
2. Tự tạo fine-grained PAT read-only chỉ cho repo được phép. Lưu vào GitHub helper → Settings → Secrets and variables → Actions dưới tên `LAB_READ_TOKEN`. Không gửi token cho Lab hoặc Claude, không commit vào source. Metadata read là quyền tối thiểu; kiểm tra endpoint với scope được cấp.
3. Run workflow trong helper PRIVATE. Nó đọc metadata owner/private bằng gh api, không đọc code. Không in JSON/token vào log. File được lưu artifact có thời hạn1ngày và chỉ người có quyền vào repo helper được đọc.
4. Tải artifact, giải nén private-repos.json. Lab → Kết nối GitHub → Nhập metadata repo riêng tư. Dữ liệu được merge trên thiết bị và gắn nhãn private. Không đưa JSON này lên public build/repo.
5. Thu hồi token/xóa artifact khi không cần. Private Actions có quota included theo tài khoản; không bật paid overage nếu yêu cầu0đ.

Đây là export/import có xác thực tại GitHub, không phải live OAuth private sync hay cross-device cloud sync. Metadata cũng có thể nhạy cảm, nên giữ trong helper PRIVATE và backup cá nhân.

## Mẫu workflow

```yaml
name: Export private repo metadata (manual, private helper only)
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  export:
    if: github.event.repository.private == true
    runs-on: ubuntu-latest
    steps:
      - name: Read allowed owner repositories
        env:
          GH_TOKEN: ${{ secrets.LAB_READ_TOKEN }}
        run: |
          test -n "$GH_TOKEN" || { echo "Configure LAB_READ_TOKEN first"; exit 1; }
          gh api --paginate 'user/repos?visibility=private&affiliation=owner&per_page=100' --jq '.[] | {id:(.id|tostring),name,html_url,description,language,pushed_at}' | jq -s '{repositories: .}' > private-repos.json
      - uses: actions/upload-artifact@v4
        with:
          name: private-repos
          path: private-repos.json
          retention-days: 1
```
