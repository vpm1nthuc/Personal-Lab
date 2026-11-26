# Chuyển động trong Phố Mộng Mơ

Bản cập nhật nhịp đọc và giao diện lớn được mô tả trong [Nhịp chơi dễ theo dõi](READABLE_GAMEPLAY.md). Các mốc tốc độ bên dưới ghi lại lần triển khai chuyển động trước đó.

Bản trước tạo lại toàn bộ bàn cờ sau mỗi hành động. Việc đó làm quân đổi ô ngay, hiệu ứng xuất hiện lặp lại và dễ mất vị trí cuộn hoặc tiêu điểm bàn phím. Bản này giữ nút bàn cờ và vùng cuộn, cập nhật riêng các ô thay đổi. Xúc xắc và quân di chuyển trong một lớp riêng.

| Nguồn đã đối chiếu | Kỹ thuật áp dụng trong game |
| --- | --- |
| [Chessground của Lichess](https://github.com/lichess-org/chessground) | Cập nhật ít phần tử và biểu diễn nước đi bằng chuyển động. Bàn cờ Phố Mộng Mơ giữ 24 nút, chỉ cập nhật nội dung ô cần thay đổi. |
| [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/) và [Easing](https://www.gsap.com/docs/v3/Eases/) | Chia lượt thành nhịp gieo, đi và đáp. Xúc xắc thứ hai trễ 45 ms. Đường đi bám từng ô, có độ nảy ngắn giữa hai ô. |
| [Juice It or Lose It, GDC](https://www.gdcvault.com/play/1016487/Juice-It-or-Lose) | Kết hợp âm thanh nhỏ, ô đáp nảy, hạt sáng và số xu thay đổi để giải thích kết quả. Pháo giấy dành cho lần mở tổng kết đầu tiên. |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) | Giới hạn số hạt, dọn hiệu ứng khi hoàn tất và áp dụng tùy chọn giảm chuyển động. |
| [web.dev](https://web.dev/articles/animations-guide) | Dùng transform và opacity cho chuyển động chính. Đọc tọa độ các ô một lượt trước khi tạo đường đi. |

## Nhịp, hiệu năng và khả năng tiếp cận

- Chế độ Đầy đủ cho xúc xắc tối đa 435 ms và đường đi tối đa khoảng 1,1 giây trước khi hiện lựa chọn ở ô đích. Chế độ Nhanh rút ngắn hai nhịp và dừng chuyển động trang trí của khung cảnh.
- Bỏ qua hiệu ứng hoàn tất lượt hiện tại ngay. Giảm chuyển động áp dụng cả khi chọn trong menu và khi hệ điều hành yêu cầu. Thông tin trên bàn cờ, xu và nhật ký vẫn hiển thị đủ.
- Tối đa 8 hạt tại một ô và 26 hạt trong tổng kết. Lớp hiệu ứng dùng CSS và Web Animations API có sẵn. Bản tải HTML gói toàn bộ JavaScript, CSS và SVG.
- Kết quả lượt được lưu trước khung hình đầu tiên. Bỏ qua, đổi hướng màn hình hoặc ra nền chỉ kết thúc phần trình diễn. Khi đóng khung game trong Lab, trang game được dỡ khỏi khung để dừng bot và âm thanh. Mở lại chọn Chơi tiếp.

## Kiểm tra bản cập nhật

- Chạy lại 28 kiểm thử của dự án, gồm 36 ván mô phỏng bot trong bộ kiểm thử luật.
- Thử trên Chromium khổ 320 px và 390 px. Đổi bản đồ giữ tên đang nhập. Đi qua Nhà từ ô 23 và bỏ qua hiệu ứng vẫn kết thúc ở ô 2 với đúng 1.380 xu. Chế độ Giảm chuyển động hiện kết quả ngay và bot chuyển lượt bình thường.
- Mua tiệm đổi chủ sở hữu trên bàn và hiện số xu vừa chi. Kết thúc ván hiện bảng điểm và 26 hạt pháo giấy. Đóng cửa sổ game dỡ khung chơi.
- Kích thước điện thoại được mô phỏng trong Chromium. Chưa đo tốc độ khung hình hay chạy trên iPhone thực.
