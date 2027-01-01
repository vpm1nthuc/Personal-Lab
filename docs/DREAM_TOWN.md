# Phố Mộng Mơ

Ngày phát hành: 20/11/2026. Game mua bán bất động sản nguyên bản, 2D pastel, chạy trên trình duyệt. Không dùng ảnh, âm thanh, API hay dịch vụ trả phí. Tất cả SVG và âm thanh Web Audio do project tạo.

## Hai bộ sưu tập

- Games và GitHub Projects có danh sách riêng. Mỗi nhóm hiện tối đa 3 thẻ; `See more · Xem tất cả` mở toàn bộ nhóm đó, `Thu gọn` trả về 3 thẻ.
- Khi chỉ có 2 game thì hiện đúng 2, không tạo game giả. Khi thêm game thứ tư sẽ có See more.
- Form thêm/sửa có Bộ sưu tập và 5 loại ảnh minh họa tích hợp. URL game được nhúng trong sandbox; nếu website ngoài chặn iframe có nút mở tab riêng.
- Đồng bộ GitHub không ghi đè lựa chọn nhóm, hình, ghi chú hoặc game đã cài. Migration catalog chỉ thêm game mới một lần, không tự thêm lại sau khi người dùng xóa.

## Ba bản đồ

| Bản đồ | Lợi thế |
| --- | --- |
| Làng Matcha | Lương qua Nhà 200 xu |
| Đảo San Hô | Lương 180 xu, đi tàu miễn phí |
| Phố Kẹo Ngọt | Lương 180 xu, thẻ thưởng tiền cộng thêm 30 xu |

24 ô gồm 16 cửa tiệm thuộc 8 khu (mỗi khu 2 tiệm), Nhà, 3 ô bưu thiếp, tàu, quỹ phố, lễ hội, vườn nghỉ. Chọn 2–4 cư dân, chơi với bot hoặc nhiều người chuyền máy. Đây là game tại máy, không có phòng online.

## Luật

1. Mỗi lượt gieo hai xúc xắc. Đổ đôi không thêm lượt. Qua Nhà nhận lương.
2. Tiệm trống: mua theo giá hoặc đấu giá một vòng. Mỗi cư dân theo thứ tự chỗ ngồi được trả giá đúng một lần hoặc bỏ qua; tối thiểu 40 xu, tăng ít nhất 20 xu. Chỉ người thắng trả tiền.
3. Thuê = thuê cơ bản × (1 + cấp xây) × 1,5 nếu đủ hai tiệm cùng khu × 1,3 nếu khu thịnh vượng; áp dụng năng lực Mèo rồi làm tròn. Tối đa 3 cấp. Mỗi 3 vòng đổi một khu thịnh vượng.
4. Bưu thiếp ngẫu nhiên: +80/120/160 xu, phí sửa mái 90 xu, +1 sao hoặc +60 xu và đổi khu thịnh vượng. Tàu tùy chọn đi thêm 4 ô rồi xử lý ô đích.
5. Quỹ phố thu 70 xu. Vườn nghỉ cho 50 xu. Lễ hội chọn góp 80 xu nhận sao hoặc nhận 30 xu.
6. Bốn nhiệm vụ (mỗi nhiệm vụ 1 lần): sở hữu 3 tiệm, nâng 2 lần, đi 2 vòng, nhận 3 bưu thiếp. Thưởng 120 xu và 1 sao. Cáo Cam thưởng thêm 50 xu.
7. Mèo Mít giảm 20% tiền thuê phải trả; Thỏ Mây thêm 40 xu mỗi lần qua Nhà; Gấu Bơ giảm 20% chi phí xây; Cáo Cam thêm tiền nhiệm vụ.
8. Giao dịch chỉ dành cho tiệm cấp 0, chưa thế chấp. Người mua xác nhận trên màn hình. Bot chỉ chấp nhận giá ≤80% giá gốc và còn ít nhất 150 xu.
9. Khi thiếu tiền, trả trước số đang có rồi bán cấp xây (thu 50% chi phí) hoặc thế chấp tiệm trống (thu 50% giá gốc, ngừng thu thuê). Chuộc với 55% giá gốc. Khi đủ tiền, tự trả phần nợ. Phá sản chuyển tài sản cho chủ nợ hoặc về ngân hàng; người đó rời ván.
10. Hết 12/16/24 vòng hoặc chỉ còn 1 người: tổng điểm = tiền mặt + giá gốc tiệm − nợ thế chấp + chi phí xây còn lại + 80 × sao. Người phá sản xếp sau người còn chơi. Hòa điểm xét sao rồi thứ tự chỗ ngồi.

## Nhịp chơi dễ theo dõi

Xúc xắc mở lớn và chờ chạm “Đi … ô”. Nhịp mặc định Thư thả cho bot đọc kết quả và xem giao dịch lâu hơn. Menu có hướng dẫn 4 bước và tùy chọn xác nhận từng hành động của bot.

## Chuyển động

Trong menu game, chọn Đầy đủ, Nhanh hoặc Giảm chuyển động. Bản cập nhật dùng chuyển động theo vị trí ô và phản hồi số xu riêng theo từng người. Kết quả lượt được lưu trước khi hoạt ảnh chạy, nên bỏ qua hoặc tải lại không gieo hay trả tiền lần nữa.

## Lưu ván và triển khai

- Ván lưu tự động trong `localStorage`, key `dream-town-save-v1`; mở game chọn Chơi tiếp. Giữ nguyên luật và random seed khi tải lại. Không đồng bộ giữa điện thoại/trình duyệt; tránh chơi đồng thời hai tab cùng ván.
- Source: `frontend/assets/dream-town/{engine.js,game.js,art.js,style.css,index.html}`. Engine không phụ thuộc DOM, kiểm thử bằng Node.
- Build tạo thêm `dist/assets/pho-mong-mo.html`: một file độc lập chứa toàn bộ JS/CSS/SVG, dùng để tải về hoặc tự host riêng.
- Lab giữ nguyên các khu Tech Radar, AI Income và Workspace của V3. Không thêm tài khoản, phí hay key bắt buộc.

## Nguồn tham khảo thiết kế

Tham khảo vòng lặp mua/bán, xây nhà và đấu giá của luật Hasbro để chọn các cơ chế quen thuộc, sau đó thiết kế tên, bản đồ, đồ họa, nhiệm vụ, nhân vật và cách kết thúc riêng. Đây không phải bản sao luật Monopoly chính thức.

- https://instructions.hasbro.com/en-in/instruction/monopoly-game
- https://instructions.hasbro.com/en-nz/instruction/travel-monopoly-fun-on-the-run

Cách trình bày chuyển động tham khảo [Chessground của Lichess](https://github.com/lichess-org/chessground), [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/), [canvas-confetti](https://github.com/catdad/canvas-confetti) và [hướng dẫn hoạt ảnh của web.dev](https://web.dev/articles/animations-guide). Nhịp chơi và hướng dẫn tham khảo các bản [MONOPOLY của Marmalade](https://www.marmaladegamestudio.com/games/monopoly), [Ubisoft](https://www.ubisoft.com/en-us/games/new-monopoly) và [Business Tour](https://store.steampowered.com/app/397900/Business_Tour__Board_Game_with_Online_Multiplayer/).

Không sao chép hình ảnh, token hoặc bộ thẻ từ sản phẩm thương mại.
