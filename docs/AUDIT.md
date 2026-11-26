# Audit và kế thừa V3

Phân tích bản HTML Web OS cũ (938.959bytes) và source module v2 đã lưu. Đã đọc runtime, schema, form handlers, API, persistence và build scripts. Nhận diện Chart.js/chess là thư viện/game độc lập.

| Thành phần cũ | Quyết định V3 |
|---|---|
| Project CRUD, public GitHub, notes, prompt handoff, RSS updater | Giữ cấu trúc module và mở rộng |
| CV hub/skill chart, donation/pricing, provider keys, offline chatbot | Bỏ khỏi UX chính để tập trung bốn nhu cầu mới |
| WakeGuard telemetry và Mood F1 demo | Là mô phỏng; không coi là model runtime thật, bỏ khỏi UI chính |
| Góc Cờ thật, HTML app nhập từ người dùng | Giữ game như asset riêng; HTML app sandbox không allow-same-origin |
| Ranking thu nhập định tính ít nguồn | Thay bằng8mô hình,45nguồn,12tiêu chí có trọng số, case thành công lẫn thất bại |
| Nguồn thêm chỉ bookmark | Có type RSS/API/manual, refresh/status, export cấu hình nguồn |
| Self-baking HTML | Thay bằng project module + JSON backup; không bắt người dùng sửa HTML lớn |

Public seed giữ ba project theo bản v2 mới hơn (WakeGuard Attention-GRU). Dữ liệu đã sửa cá nhân được giữ khi merge GitHub; không ghi đè bằng description từ API. Ngày GitHub source tách ngày sửa local.

Migration nhận v1 `thuc-lab-backup`, v2 vàv3, giữ HTML game, notes, task, prompt tests. Dữ liệu gốc được giữ nguyên trong trường legacy tại máy, có nút xuất lại; không ship vào public build. LocalStorage key v3 cố định theo origin, không đổi theo mỗi build. Trước nhập/xóa có recovery copy. QA records không có trong public seed/build.

Kiến trúc: core(URL/validation/ranking/merge), store(migration/backup), api(GitHub/RSS/Atom/HN/DEV), income/workspace views, UI utilities, main event/forms, CSS và scripts riêng. Không nhiều nhân viên AI hay orchestration engine.
