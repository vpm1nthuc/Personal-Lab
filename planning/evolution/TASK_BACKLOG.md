# Backlog đề xuất của Personal AI Lab
**Đây là backlog kế hoạch chính thức của đợt khảo sát.** Cả 10 dòng có status PROPOSED, project ref kế hoạch LAB (khi duyệt ánh xạ về projectId thật của catalog), createdAt 2026-11-22. Review REL-01/02/03 ngày 29/11/2026; các mục còn lại 06/12/2026. Chưa ghi dữ liệu vào thiết bị cá nhân vì luồng hợp lệ hiện có chuyển PROPOSED sang BACKLOG và backup restore thay toàn bộ state. Bản đồ dữ liệu trong [kiến trúc](ARCHITECTURE_PLAN.md), hướng triển khai và DoD theo ID trong [handoff](SOL_IMPLEMENTATION_GUIDE.md).

| Task · tiêu đề | Priority · điểm hiện tại | Vector C/P/U/R/L/E/O/K/D | Giờ | Dependency cần DONE |
|---|---:|---|---:|---|
| REL-01 · Nhắc đúng trạng thái | P0 · 85 | 3/4/4/3/2/1/0/1/4 | 3–5 | — |
| REL-02 · Khôi phục và ghi dữ liệu an toàn | P0 · 82 | 3/4/4/4/3/3/0/3/4 | 6–10 | — |
| REL-03 · Tách quyền CI và chạy test đường vào usage | P1 · 83 | 3/4/3/4/3/2/0/1/4 | 5–8 | — |
| EVO-01 · Kho đề xuất, phê duyệt đúng một lần | P1 · 73 | 3/4/3/4/3/3/0/2/0 | 8–12 | REL-02 |
| INT-01 · Bằng chứng và bản tin Việt trong Radar | P2 · 63 | 2/3/2/4/3/2/0/1/0 | 5–8 | EVO-01 |
| INT-02 · Kiểm tra dependency và advisory | P1 · 72 | 3/4/3/3/3/2/1/2/0 | 4–7 | INT-01, REL-03 |
| CAR-01 · Mã hóa JD thành nhu cầu kỹ năng | P1 · 74 | 4/3/3/3/3/2/0/1/0 | 6–10 | EVO-01 |
| CAR-02 · Nối bằng chứng dự án vào CV | P1 · 76 | 4/3/3/4/3/2/0/1/0 | 4–6 | CAR-01 |
| EVO-02 · Xếp đề xuất có giới hạn và báo cáo theo kỳ | P1 · 72 | 3/4/2/4/3/2/0/2/0 | 5–8 | INT-01, CAR-01, REL-01, EVO-01 |
| OPS-01 · Diễn tập khôi phục, đo iPhone và bàn giao | P2 · 66 | 3/4/2/3/2/2/1/2/0 | 4–7 | INT-02, CAR-02, EVO-02, REL-03 |

| Task | Nguồn / chứng cứ | Vấn đề cần xử lý và giá trị mong đợi | Công nghệ và model đề xuất | Acceptance + test chính |
|---|---|---|---|---|
| REL-01 | audit/bug · ai-usage-core.js:320 | Hủy nhắc blocker cũ và kiểm lại điều kiện từng loại lúc gửi. | JS, PWA · Sol Debug | BLOCKED→READY, review→DONE, deadline dời và mở lại blocker; đúng một nhắc cho lần mới. |
| REL-02 | data integrity · store.js:39,115 | Phát hiện hai tab cùng ghi, nhập vượt trần; giữ được bản nguyên để khôi phục. | JS, Web Locks, storage · Sol High | Hai tab, quota đầy, bản cũ, bản tương lai và cap+1; xác minh ID/count trước/sau hoặc từ chối nguyên tử. |
| REL-03 | security/test · .github/workflows/check-and-news.yml | Giới hạn quyền ghi và đưa test giao diện usage vào CI. | Actions, npm, browser · Sol | Job test read-only, SHA được đối chiếu nguồn chính thức, có kết quả 2 bộ E2E hoặc ghi rõ runner bị chặn. |
| EVO-01 | workflow · ai-usage-core.js:1, store.js | Cho duyệt đề xuất, giữ lịch sử, chặn trùng khi nhấn hai lần. | ES modules, storage · Sol High | Restore legacy giữ task; hai lần approve sinh đúng một BACKLOG. Export public chứa 0 private proposal. |
| INT-01 | Radar · core.js:9–10, update_news.py | Một phát hiện có nguồn, tác động, tóm tắt Việt đã kiểm và hành động cụ thể. | ES modules, feed · Sol | Hai URL tracking cùng nội dung hợp nhất, URL khác version giữ riêng; offline có timestamp. |
| INT-02 | security · package-lock.json / OSV | Biết advisory nào chạm đúng dự án và version đang dùng. | OSV, lockfile, CI · Sol | Fixture affected/unaffected, alias trùng còn một; thiếu nguồn hiển thị unknown và không ghi dữ liệu riêng. |
| CAR-01 | career/JD · J1–J6 | Tách yêu cầu bắt buộc, ưu tiên, địa lý và khoảng trống theo nhóm nghề. | JS, schema, UX · Sol | Nhập 2 JD đủ field, loại Americas khỏi remote-VN, bài hết hạn bị loại khỏi mẫu mới. |
| CAR-02 | portfolio · bằng chứng W/E/L trong skill matrix | Phân biệt claim CV, code đã đọc và phép đo đã tái lập. | JS, versioned artifacts · Sol | Gắn E1–E3 theo vật chứng. Artifact mất link gắn cần kiểm; công khai chỉ xuất mục chủ chọn. |
| EVO-02 | policy/report · ai-usage-core.js:214,360 | Tách xếp đề xuất khỏi gợi việc thực thi, giữ độ đúng của báo cáo quá khứ. | JS analytics, usage templates · Sol High | Cap, dedupe, cycle, reopen sau kỳ, quota stale; cùng input cho cùng thứ tự và số đo theo kỳ. |
| OPS-01 | maintenance · usage-sw.js, workers/usage-reminders/ | Có kết quả kiểm phục hồi/mất mạng và deliverability theo thiết bị. | PWA, Worker, mobile QA · Sol + chủ máy | Runbook khôi phục so khớp dữ liệu, trace viewport và push thật hoặc ghi UNVERIFIED có lý do. |

## Công thức có thể cấu hình
Mỗi chiều 0–4. C = tác động nghề nghiệp, P = tác động sản phẩm, U = khẩn, R = tái sử dụng, L = học có artifact, E = công sức, O = chi phí vận hành, K = rủi ro triển khai, D = dependency readiness. Với chiều lợi ích: 0 không có bằng chứng, 2 cải thiện một luồng/nhóm JD, 4 giải quyết vấn đề lặp hoặc gây tác động nhiều luồng. U=4 cho lỗi đang tái hiện ảnh hưởng người dùng/dữ liệu, 2 cho mục theo kỳ, 0 cho ý tưởng chưa có thời hạn. E theo giờ 0 ≤2, 1 ≤5, 2 ≤10, 3 ≤20, 4 >20 (dùng cận trên; tăng 1 bậc, tối đa 4, khi cần kiểm đồng thời đa tab như REL-02). O 0 cục bộ miễn phí, 1 CI có quota, 2 dịch vụ cần trông, 3 nhiều dịch vụ, 4 phí định kỳ; K 0 tài liệu, 1 hồi tác dễ, 2 chạm dữ liệu có backup, 3 đồng thời/migration, 4 thao tác không hồi tác. D=4 không còn dependency mở, 2 có dữ liệu nhưng chờ quyết định, 0 còn dependency bắt buộc. Các tiêu chí là đánh giá lập kế hoạch, không phải kết quả benchmark.

**Score** = round((18C + 22P + 16U + 10R + 8L + 10(4−E) + 4(4−O) + 6(4−K) + 6D) / 4). Ví dụ REL-01 là round(340/4) = 85. Chỉnh trọng số phải không âm, tổng 100; lưu policy version và lý do. Rủi ro triển khai cao trừ điểm, còn rủi ro **không xử lý** phải phản ánh ở U/P và priority. Quan sát mới có thể đổi cả hai.

**Thứ tự thực hiện**: kiểm chứng và duyệt → dependency hoàn tất → rủi ro mất dữ liệu/bảo mật hoặc nhắc sai đang xảy ra → priority → score → deadline sớm nhất → createdAt/ID. Chưa approve luôn nằm ngoài hàng thực thi. Vì vậy REL-02 được ưu tiên trước REL-03 dù điểm thấp hơn một điểm. Tái tính D khi dependency đóng. Score chỉ hỗ trợ quyết định, không dự báo xác suất nhận việc, usage tiêu hao hoặc giá trị tiền. Doanh thu, phần trăm tiết kiệm, quota và kết quả test chưa đo phải để trống.
