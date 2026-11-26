# Roadmap thực thi
**Phạm vi:** 10 ticket sản phẩm, ước tính **50–81 giờ** chưa tính thời gian chờ xác nhận hoặc runner. Với 6 giờ/tuần khoảng **9–14 tuần**. Đây là giả định phân bổ, không phải ngày hứa giao. Giờ portfolio ở [chiến lược dự án](PORTFOLIO_STRATEGY.md) là ngân sách riêng. Nếu 6 giờ là tổng thời gian cho mọi việc, cộng giờ WakeGuard trước khi ấn định deadline.

| Pha | Ticket, công sức | Điều kiện vào | Kết quả để qua pha |
|---|---|---|---|
| 0 · Kiểm chứng | Audit và nghiên cứu đợt này, đã thực hiện. | v13 và source commit xác định. | Đối chiếu bằng chứng, mẫu thị trường, ghi rõ mục chưa test. |
| 1 · Độ tin cậy | REL-01, REL-02, REL-03 · 14–23 giờ | Chủ Lab chọn duyệt ticket; có snapshot test. | Nhắc hết hiệu lực bị chặn; restore phát hiện loss; đường CI tối thiểu quyền và có smoke usage. |
| 2 · Dự án và workflow | EVO-01 · 8–12 giờ | REL-02 xong | Approval idempotent trong local state; dùng lại prompt/usage/session và hàng task v13, public export sạch. |
| 3 · Theo dõi công nghệ | INT-01, INT-02 · 9–15 giờ | EVO-01; REL-03 trước INT-02 | Một finding có nguồn và chú giải Việt, một advisory test có match phiên bản, không sinh task ngoài consent. |
| 4 · Phát triển nghề nghiệp | CAR-01, CAR-02 · 10–16 giờ | EVO-01; CAR-01 trước CAR-02 | Hai JD có phân loại, một so khớp kỹ năng có chứng cứ và preview CV riêng tư. |
| 5 · Cải tiến liên tục | EVO-02 · 5–8 giờ | INT-01, CAR-01, REL-01, EVO-01 | Tối đa 15 đề xuất mở, 1 việc chính, báo cáo lịch sử giữ đúng kỳ dù reopen. |
| 6 · Kiểm chứng và vận hành | OPS-01 · 4–7 giờ | INT-02, CAR-02, EVO-02, REL-03 | Drill backup khôi phục, trace browser, kiểm thử trên iPhone thật hoặc ghi giới hạn; bàn giao hướng dẫn. |

**Trình tự dùng khi có một người.** REL-01 → REL-02 → REL-03 → EVO-01 → INT-01 → INT-02 → CAR-01 → CAR-02 → EVO-02 → OPS-01. Ba việc REL đủ điều kiện kỹ thuật để bắt đầu sau duyệt. Bắt đầu một việc/lần. CAR-01 có thể được kéo lên sau EVO-01 khi có hạn ứng tuyển; không thay dependency bắt buộc. Chia mỗi phiên thành block 30 phút: chọn một kết quả kiểm chứng được, ghi lại commit/test và bước đầu tiên của phiên tới.

**Điểm dừng hữu ích.** Dừng sau pha 1 vẫn có một Lab đáng tin cậy hơn. Dừng sau pha 2 có thể duyệt thủ công các đề xuất trong Markdown mà không cần cron. Đến pha 4 mới cần mở rộng mẫu JD và lập CV variants. Bắt đầu hồ sơ WakeGuard với mốc inventory ngắn khi ưu tiên chính chuyển sang portfolio. Chưa cần mở EasyTax.

**Ngân sách vận hành.** Ưu tiên static và kiểm khi mở Lab, không thêm dịch vụ trả phí. Không suy ra có quyền API LLM từ thuê bao ChatGPT. Khi quota GPT chưa nhập lại sau reset, để STALE. Khi GitHub/OSV offline, dùng last-good và ngày xác minh. Khi thiếu thiết bị, seed cũ, chứng cứ hoặc runner, ghi blocker, người phụ trách và tiêu chí mở lại; không đẩy trạng thái DONE dựa vào một bản tóm tắt của AI.

**Chu kỳ bảo trì.** Hằng tuần duyệt bằng chứng và JD, hằng tháng kiểm artifact CV và nợ test, hằng quý diễn tập restore trên profile sạch, kiểm quyền Worker và license dependency, hằng năm kiểm domain/host và khả năng dựng lại từ clone + backup. Chỉ release sau kiểm tra private export, dữ liệu cũ và game/Projects/Income/Workspace hoạt động. Đợt kế hoạch này không yêu cầu release.
