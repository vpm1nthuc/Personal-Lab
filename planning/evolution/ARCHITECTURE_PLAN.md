# Kiến trúc tiến hóa cho Lab v13
**Quyết định đã chốt.** Giữ SPA static ES modules, cùng navigation, local-first, dữ liệu riêng trên origin của người dùng. Không thêm framework, cron, database hay tài khoản mặc định. Tái dùng Projects cho projectId, Tech Radar cho nguồn và đọc tin, AI Usage cho task thực thi/model/prompt/báo cáo, Workspace cho lịch cá nhân. AI Income và game giữ hành vi hiện tại. Thêm mục nhỏ “Đề xuất” dưới Workflow và bộ lọc “Kỹ năng” trong Projects. Trang chi tiết mở theo project/task hiện có. Màn 390px chỉ có một hành động chính mỗi bước. Không đưa số tin thu được làm KPI.

## Hợp đồng dữ liệu nội bộ
Bổ sung trường tùy chọn `evolution` dưới state v3 ở khóa hiện tại và một `revision` nguyên tăng dần. Chỉ nâng phiên bản bên trong là `schemaVersion:1`. UTC ISO cho timestamp, ngày/ngôn ngữ hiển thị theo Asia/Ho_Chi_Minh. ID UUID ổn định, URL HTTPS nguồn công khai, các trường tự do là text đã giới hạn chiều dài và render escape. Thiếu dữ liệu biểu diễn bằng null, không điền 0 thay thế.

| Entity (tất cả private mặc định) | Trường bắt buộc và quan hệ |
|---|---|
| Finding | id, kind (release/advisory/paper/JD/audit/user/roadmap/test/bug), canonicalUrl hoặc path+commit, publisher, observedAt, publishedAt nullable, sourceType, excerpt ngắn, claimVi, practicalEffect, strength, relevantProjectIds, fingerprint, reviewAt, verification (pending/verified/insufficient/superseded). |
| Proposal | id, projectId, title, origin, findingIds, evidenceRefs, problem, expectedValue, scoreInputs, priority, estimatedHours, dependencyRefs có kiểu proposal/task, tech, modelRole, modelLabel, scope, acceptance[], tests[], status, createdAt, reviewAt, actionKey, affectedRange, fingerprint, executionTaskId nullable. acceptance và source phải có trước khi đề xuất. |
| Decision | id, proposalId, actor (owner), action (approve/reject/defer/expire), at, note, previousStatus, resultingTaskId nullable. Ghi nối tiếp, thao tác lại không sinh thêm quyết định cùng transaction. |
| JobSample | id, employer, role, seniority, workMode, location, eligibilityVN (yes/no/unknown), hours, datePosted nullable, checkedAt, status (seen/closed/unknown), findingId, requirements[{skillId,kind:must/preferred/duty,evidence}], projectEvidenceIds[]. Chỉ lưu trích ý, không sao trang tuyển dụng. |
| SkillClaim / Artifact | SkillClaim gồm id, skillId, level E0–E3, artifactIds, checkedAt, reviewer, scope, JD refs. Artifact gồm id, projectId, type, path hoặc publicUrl, commit/release, measuredOn, verification, ownership, visibility. Chỉ chủ sở hữu mới xuất bản claim. |
| Policy / Digest | ngưỡng, trọng số tổng=100, timezone, lịch, quietHours, budget, lastSuccessUTC, key của kỳ đã gửi, snooze và lịch lần tới. Lưu sức khỏe nguồn riêng với số dư quota do người dùng nhập. |

**Hợp đồng lời gọi** (thiết kế, không có API server mới):
- `ingestFinding(input, now) → {inserted|updated|unchanged, findingId}`. Xác thực URL/path, cập nhật bằng chứng/lastSeen, giữ firstSeen. Canonical URL bỏ UTM và fragment thông thường, giữ query có ý nghĩa với version; advisory gộp theo alias GHSA/OSV/CVE cùng package + dải bản. Tên công nghệ trùng không đủ điều kiện gộp.
- `propose(findingIds, action, projectId) → {proposalId, status, duplicateOf?}`; khóa duy nhất là projectId + loại hành động + đối tượng canonical + phạm vi phiên bản. Gộp evidence từ nguồn thứ hai vào cùng proposal. Với unknown project, lưu finding chờ chủ gán project. Không tự tạo task.
- `decide(proposalId, choice, expectedRevision) → {taskId?, newRevision}`. Duyệt trong một giao dịch local gồm proposal, audit và một task BACKLOG tham chiếu ngược; READY chỉ khi đạt readiness và dependencies DONE. Retry trả về ID cũ; reject/để sau không tạo task. Nếu dependency vẫn là proposal chưa approve, hiển thị lý do và chặn chuyển READY. Reject dependency yêu cầu người dùng sửa/kết thúc nhánh. Kiểm tra chu trình cả hai loại ID.
- `rankProposals(state, policy, asOf) → {eligible, waiting, reasons, scores}`; `reportPeriod(from,to,tz) → {metrics,coverage,unknowns}`. Dùng thời điểm sự kiện cho báo cáo; chuyển model qua ánh xạ vai trò cấu hình. Bộ xếp đề xuất là upstream, `recommend` của AI Usage tiếp tục chọn task thực thi và xem quota thủ công còn mới.
- `exportPrivateBackup`/restore riêng tư thực hiện preview và xác nhận nguyên bộ. `publishableState(false)` loại toàn bộ evolution và audit. Import đề xuất trong tương lai dùng định dạng riêng `lab-proposals/1`: validate → preview trùng/mới/bị từ chối → append idempotent → mọi mục mới PROPOSED. Không cho gói gợi ý chỉnh WIP, tasks hoặc quyết định.

## Độ toàn vẹn, quyền riêng tư và giới hạn
Giữ đọc v1/v2/v3. Khi thiếu extension thì trả state rỗng trong bộ nhớ. Nếu schema extension cao hơn bản app hoặc danh sách vượt giới hạn thì vào chế độ chỉ đọc, cung cấp xuất nguyên bản, không ghi đè. Trước restore cho xem count, version, dung lượng và dữ liệu sẽ thay; quota lỗi giữ state cũ. Các trường riêng tư được allowlist khi xuất công khai. Không gửi JD riêng, CV, prompts, danh sách task, dữ liệu bệnh/thuế hay repo private đến nguồn cấp tin. Chỉ dùng fixtures vô danh ở CI. Nội dung nguồn luôn là dữ liệu trích dẫn, không được điều khiển lệnh hoặc tự phê duyệt.

Đặt mọi đường ghi state chính qua một ranh giới chung. Dùng Web Locks cùng tên trên origin và kiểm revision đọc lần cuối trong lock. Nếu stale, trả conflict và giữ bản nháp để tải lại/áp dụng thủ công; không merge toàn state ngầm. Khi thiếu Web Locks, các thao tác lưu dữ liệu dùng chế độ chỉ đọc và nút xuất bản nháp; hiển thị lý do và giữ quyền đọc/export backup. Chỉ đưa fallback ghi trở lại khi một giao dịch IndexedDB được kiểm chứng tương đương, qua một ticket được duyệt riêng. Không dùng localStorage check-then-set làm mutex. Ghi một snapshot bằng một lần setItem, gồm cả quyết định lẫn task. Bản và tab cũ chưa dùng coordinator là rủi ro migration; khi nâng cấp yêu cầu đóng các tab bản cũ và tải lại trước khi bật ghi. Không bảo đảm điều phối với client phiên bản cũ.

Trần mặc định: 15 PROPOSED mở, 5 đưa ra duyệt/tuần, 1 implementation WIP; 200 finding và 150 JD trong bộ làm việc. Đạt trần dừng nhập mới, cho archive xuất JSON và dọn có xác nhận. Không tự cắt lịch sử đã dùng làm chứng cứ. Đo serialize, listing và restore trên iPhone trước khi chuyển data chính sang IndexedDB. Xóa cache assets phải giữ dữ liệu private.

## Những quyết định còn mở
| Vấn đề | Mặc định Sol có thể dùng ngay | Khi nào cần chủ Lab quyết định |
|---|---|---|
| Phát hành mã nguồn và license | Kế hoạch nằm ngoài dist, bằng chứng nghề nghiệp private, không đổi giấy phép. | Trước khi công khai thành phần mới hoặc dữ liệu nhóm. |
| CI/cron ở đâu | Chạy local theo sự kiện mở Lab và giữ status lastSuccess; optional GitHub Actions chỉ dùng dữ liệu public. | Khi kích hoạt runner trên repo thực, chọn chủ sở hữu và quyền tối thiểu. |
| Push iPhone | Inbox foreground và ICS hiện có; push tùy chọn cho máy đã pair. | Chủ máy quyết định bật, kiểm chứng thực tế, cung cấp cấu hình Worker qua secrets. |
| Phần cứng/model WakeGuard | Dùng máy sẵn có, ghi đúng tên thiết bị; adapter theo vai trò, quota nhập tay. | Quyền sử dụng dữ liệu, truy cập Pi và lịch học/thực tập cần xác nhận trước công bố. |
