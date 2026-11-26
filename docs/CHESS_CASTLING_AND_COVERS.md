# Góc Cờ: nhập thành và ảnh bìa riêng

## Vấn đề và thay đổi

Thư viện chess.js được nhúng sẵn vẫn sinh và thực hiện O-O/O-O-O chính xác.
Luồng chọn ô cũ chỉ nhận ô đích của Vua (c hoặc g); chọn Vua rồi chạm Xe
sẽ đổi quân đang chọn sang Xe. Không có hướng dẫn nhập thành riêng.

Luồng mới nhận cả chạm/kéo Vua tới ô đích lẫn Vua tới Xe. Tất cả được chuẩn hóa
thành e1g1/e1c1/e8g8/e8c8 trước khi đưa vào chess.js hoặc giao thức online.
Không thêm luật tùy ý và không sửa mã nguồn thư viện luật. Nút nhập thành hiện
khi chọn Vua và hợp lệ; ô đích có nhãn O-O/O-O-O, Xe có viền vàng.
Sau nước nhập thành, cả bốn ô Vua/Xe di chuyển đều được đánh dấu.

Nước không hợp lệ có thông báo về quyền nhập thành, quân chắn, bị chiếu hoặc
ô đi qua/đến bị tấn công. Menu và sảnh có hướng dẫn bằng hình. Premove được
chuẩn hóa ngay khi đặt nhưng vẫn kiểm tra tính hợp lệ bằng chess.js khi đến lượt.
Undo, FEN, PGN và luồng gửi lệnh của khách online giữ nguyên cơ chế hiện tại.

## Quy tắc tham khảo

FIDE Laws of Chess, Điều 3.8.2:
https://handbook.fide.com/chapter/e012023

Vua đi hai ô về phía Xe, Xe sang ô Vua vừa đi qua. Vua và Xe không hoán đổi
đúng vị trí. Xe bị tấn công hoặc ô b bị tấn công không tự cấm nhập thành xa;
tất cả ô giữa Vua và Xe vẫn phải trống. Vua/Xe đi rồi quay về không khôi phục quyền.

## Hai bìa hoàn toàn riêng

- `assets/covers/chess-story.webp`: Vua kem và Xe xanh trên bàn cờ trong phòng
  đọc sách, ánh sáng ấm, phong cách tranh truyện.
- `assets/covers/town-story.webp`: phố đảo ven biển, nhà cửa, thỏ bán bánh,
  xúc xắc và tiền vàng, tông hồng đào và xanh biển.

Hai ảnh gốc được tạo riêng rồi tối ưu thành WebP 1440 × 720; lưu trực tiếp trong
project, không gọi dịch vụ ảnh khi chạy. `coverPathFor` dùng đúng bìa cho hai
game cài sẵn, kể cả khi dữ liệu localStorage cũ đã gán nhầm bìa. Ảnh repo khác
và các ghi chú cá nhân vẫn giữ nguyên.

Brief ảnh: chess = chibi king/rook, cozy study, mint ivory/forest green;
town = coastal property trading village, dice/coins, coral/turquoise/lavender;
cả hai là ảnh ngang 2:1, không chữ/logo và các chủ thể nằm giữa khung.

## Kiểm chứng

`npm run check`: typecheck, lint, 36 kiểm thử Node, 5 kiểm thử Python và build.
10 kiểm thử mới gồm cả bốn kiểu nhập thành bằng ô đích/Xe, khai cuộc thật,
trường hợp cấm, quyền sau Undo, PGN/FEN, controller chọn ô, canonical move cho
guest/premove, renderer cả hai hướng bàn và bìa không trùng kể cả dữ liệu cũ.

Phần online kiểm tra hợp đồng lệnh và lịch sử, chưa thử hai thiết bị thực.
Công cụ xem trước trình duyệt từ chối URL preview trong phiên này; không thể
xác nhận giao diện bằng ảnh chụp browser hay thao tác iPhone thực tế.
