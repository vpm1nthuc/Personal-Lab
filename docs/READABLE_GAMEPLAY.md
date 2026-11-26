# Nhịp chơi dễ theo dõi · 20/11/2026

## Thiết kế được áp dụng

Người chơi mở bảng xúc xắc lớn, chạm hoặc giữ rồi thả để gieo. Kết quả hiển thị bằng hai mặt xúc xắc và phép cộng. Người chơi bấm Đi … ô để bắt đầu di chuyển. Bản cập nhật ghi kết quả và bước trình diễn đang chờ vào ván lưu. Mở lại trình duyệt tiếp tục bước xác nhận mà không gieo hay trả tiền lần nữa.

Các giao dịch hiện bảng riêng gồm nhân vật, tên người thực hiện, cửa tiệm, số xu thay đổi và nhật ký hành động. Sau giao dịch của người thật, bảng chờ xác nhận. Hành động của bot được giữ trên màn hình theo nhịp đã chọn. Tạm dừng để đọc giữ bảng đến khi chạm tiếp tục. Trong menu có tùy chọn chạm tiếp tục sau từng hành động bot.

| Nhịp | Xúc xắc lăn | Đọc kết quả bot | Mỗi bước đi | Chờ quyết định bot | Thẻ hành động bot |
| --- | --- | --- | --- | --- | --- |
| Thư thả, mặc định | 1.100 ms | 2.400 ms | 190 ms | 1.700 ms | 3.200 ms |
| Vừa phải | 850 ms | 1.800 ms | 145 ms | 1.200 ms | 2.600 ms |
| Gọn hơn | 600 ms | 1.200 ms | 110 ms | 850 ms | 1.900 ms |

Đây là các mốc thiết kế của Phố Mộng Mơ, lựa chọn để người mới đọc kịp hành động. Tốc độ hoạt ảnh và chế độ Giảm chuyển động được điều khiển riêng. Người thật vẫn xác nhận kết quả khi giảm chuyển động.

## Khả năng quan sát và hướng dẫn

- Xúc xắc lớn khoảng 86–124 px mỗi viên tùy màn hình. Nhân vật di chuyển 38–58 px và ảnh chân dung trong bảng hành động 90 px.
- Bàn có nút phóng lớn và khung cuộn riêng. Thẻ đang tới lượt và thẻ ô đang dừng giải thích chủ tiệm, số xu và hành động tiếp theo.
- Hướng dẫn 4 bước xuất hiện khi lần đầu vào bàn. Nội dung gồm điều kiện thắng, vòng gieo–xem–đi, mua/thuê/nâng cấp và điều khiển bot/phóng bàn.
- Tài sản hiển thị điểm hiện tại bên cạnh số tiệm và sao. Luật đầy đủ, nhiệm vụ và hướng dẫn từng bước mở lại từ menu.

## Nguồn tham khảo công khai

| Game / nguồn | Nội dung đã đối chiếu | Áp dụng |
| --- | --- | --- |
| [MONOPOLY của Marmalade](https://www.marmaladegamestudio.com/games/monopoly) | Chơi cùng AI, chuyền một thiết bị, Quick Mode và House Rules | Nhịp chơi có tùy chọn, giải thích rõ chế độ cùng máy và cùng thiết bị |
| [MONOPOLY của Ubisoft](https://www.ubisoft.com/en-us/games/new-monopoly) | Thành phố hoạt họa phản ánh phát triển bất động sản | Làm nổi bật cửa tiệm vừa mua/nâng cấp và chủ sở hữu |
| [Các chế độ MONOPOLY của Ubisoft](https://www.ubisoft.com/en-us/help/new-monopoly/gameplay/article/game-modes-in-monopoly/000109736) | Classic, Fast, Speed Die và House Rules | Đặt nhịp thư thả làm mặc định, cho đổi trong menu |
| [Business Tour, trang của nhà phát triển trên Steam](https://store.steampowered.com/app/397900/Business_Tour__Board_Game_with_Online_Multiplayer/) | Trò chơi bàn nhiều người, nhiệm vụ, tương tác xây tài sản | Bảng hành động có tên người chơi và hướng dẫn nhiệm vụ |

Cơ chế, đồ họa, tên và các mốc thời gian trong bản cập nhật được triển khai riêng cho Phố Mộng Mơ.

## Kiểm tra

- 31 kiểm thử tự động (26 Node, 5 Python), có kiểm tra tên người mua/số tiền khi đã chuyển lượt và nội dung tiền thuê cho cả hai phía. Bộ luật còn chạy 36 ván bot mô phỏng.
- Chromium khổ 320 px và 390 px. Xác nhận xúc xắc lớn, hướng dẫn 4 bước, thẻ mua/nâng cấp và chế độ đọc từng bước cho bot.
- Tải lại khi đang chờ Đi 3 ô. Kết quả được khôi phục, tiếp tục về ô 3, trả phí đúng một lần, còn 1.110 xu trong ván thử.
- Bảng kết quả bot có nút tạm dừng, giữ được phép cộng 5 + 3 = 8 trên màn hình. Nút phóng lớn chỉ mở cuộn trong bàn, trang không tràn ngang.
- Chưa kiểm tra trên iPhone thực hay đo FPS trên thiết bị.
