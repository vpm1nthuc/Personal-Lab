# AI Income Lab — nghiên cứu nền tảng, sản phẩm số, utility và đầu tư

Ngày kiểm tra: **19/11/2026**. Dành cho Vũ Phạm Minh Thức — sinh viên IT chuyên ngành AI, dùng Python, JavaScript, TypeScript, ML và Edge AI, đang có ChatGPT Plus. Đây là nghiên cứu ra quyết định và kế hoạch thử nghiệm; chưa có bằng chứng người mua cho sản phẩm đề xuất của Thức.

## Kết luận để đưa vào sản phẩm

Ưu tiên một utility chạy ngay trong trình duyệt giải quyết công việc nhỏ lặp lại; bán bộ template và CLI hỗ trợ cùng công việc để kiểm chứng nhanh; chỉ mở rộng sang API hoặc mô hình open-core sau khi có người trả tiền và yêu cầu sử dụng lặp lại. ChatGPT hỗ trợ nghiên cứu, code, tests, tài liệu và phân tích phản hồi. Người làm vẫn phải kiểm chứng dữ liệu, quyền sử dụng, chất lượng, phân phối và hỗ trợ. Không mô hình nào loại bỏ nhu cầu tìm người mua.

**Không chọn Lemon Squeezy để mở cửa hàng mới:** thông báo chính thức ngày 16/11/2026 đã đóng đăng ký mới; dừng giao dịch 31/03/2027. Các bài hướng dẫn cũ vẫn mô tả đăng ký và mức phí, nên phải ưu tiên thông báo chuyển đổi mới. [S01]

ChatGPT Plus không mặc định bao gồm quyền API miễn phí; giữ quy trình sao chép ngữ cảnh → mở ChatGPT → người dùng lưu kết quả. Website không tự chạy ChatGPT nền hoặc điều khiển cookie hoặc session. [S02]

## Bằng chứng thực tế và giới hạn suy luận

| Trường hợp | Điều quan sát được | Độ tin cậy và bài học |
|---|---|---|
| TypingMind — Tony Dinh, cập nhật 09/10/2025 | Nhà sáng lập tự công bố doanh thu khoảng US$130–160k/tháng, hơn nửa từ phiên bản Team trả định kỳ; quảng cáo thử US$600 chỉ có hai chuyển đổi. | **Tự công bố, không kiểm toán**. Có sản phẩm và khách hàng, không chứng minh người mới đạt kết quả tương tự. Sản phẩm tiếp tục cần cập nhật và phân phối; bán B2B giúp khác biệt nhưng tăng trách nhiệm hỗ trợ. [S03] |
| ShipFast — Marc Lou, hồi ký 08/09/2026 | Nhà sáng lập kể boilerplate đạt US$40k tháng đầu; đồng thời nói phần lớn trong 36 dự án không thành công, từng bỏ AI landing-page product do không gắn với nhu cầu bản thân. | **Tự công bố và có lợi ích quảng bá**. Chứng minh có người bán tài sản code, không chứng minh thị trường starter-kit chung còn dễ. Dùng chuyên môn và case study cụ thể, tránh prompt pack chung. [S04] |
| ScreenshotOne — bài founder 10/04/2025 | Công bố US$200k ARR, hơn 400 khách sau gần ba năm. | **Nhà sáng lập tự công bố**, có ảnh dashboard nhưng chưa được kiểm toán độc lập. API nhỏ có thể bán subscription; không phải mô hình không hạ tầng hay không hỗ trợ. [S05] |
| Wordsworth AI — thông báo 03/06/2026 | Nhà sáng lập kể đã có doanh thu sáu chữ số rồi đóng cuối 03/2026: phạm vi mở rộng, khó đo hiệu quả nhanh; pivot self-serve có CAC hơn US$50 so với mức sẵn lòng trả US$10–20/tháng. | **Hậu kiểm tự công bố**, có thiên lệch chọn mẫu. Đừng đồng nhất demo chất lượng với hiệu quả kinh tế trên từng khách hàng tốt; phải giới hạn phạm vi và đo chi phí thu hút và duy trì khách. [S06] |
| Reddit r/SaaS 09/2026 | Tranh luận: AI dễ thay utility đơn giản; người phản biện nhấn mạnh tính ổn định, bảo trì và workflow nhiều người. | **Giai thoại cộng đồng**, không phải số liệu thị trường. Dùng để tìm câu hỏi phỏng vấn, không để tính xác suất thành công. [S07] |
| Indie Hackers 09/04/2026 — sáu Excel templates | Tác giả rao bundle US$29; không công bố giao dịch. | **Bằng chứng có chào bán, chưa phải bằng chứng có doanh thu**. Không đưa giá niêm yết vào cột thu nhập thực tế. [S08] |

Đã xem các nguồn công khai có thể kiểm chứng; không đọc nhóm Facebook hoặc Threads riêng tư. Không dùng ảnh doanh thu không rõ nguồn, khóa học làm giàu hoặc số liệu từ trang tổng hợp như bằng chứng độc lập. Không có mẫu đại diện để suy ra tỷ lệ thất bại chung.

## Nền tảng phân phối và thanh toán: phí thực tế cần tính

| Nền tảng | Theo tài liệu chính thức khi kiểm tra | Hệ quả cho MVP |
|---|---|---|
| Gumroad | Không phí tháng. Direct: 10% + US$0.50, **chưa bao gồm** card processing 2.9% + US$0.30; Discover 30% đã gồm processing. [S09] | Phí cố định làm sản phẩm quá rẻ kém hiệu quả. Ví dụ giả định sale trực tiếp US$10, card thông thường, chưa thuế và chênh lệch tỷ giá: phí khoảng US$2.09, còn US$7.91 trước các chi phí khác. Đây là phép tính, không doanh thu dự báo. |
| Gumroad payout | Việt Nam, thanh toán bằng VND có trong danh sách, cần KYC và tài khoản hợp lệ. Số dư tối thiểu chuẩn US$100 mới payout. [S10] | Sale đầu tiên không đồng nghĩa nhận tiền về ngân hàng ngay. Xác nhận điều kiện tham gia trước khi nhận đơn; không tạo pháp nhân nước ngoài chỉ để vượt giới hạn MVP. |
| Paddle | Mức niêm yết pay-as-you-go 5% + US$0.50/giao dịch Checkout, không phí tháng. [S11] | Có thể phù hợp phần mềm hoặc subscription sau review; không mặc định mọi cá nhân hoặc sản phẩm được duyệt. |
| Upwork | Phí freelancer biến đổi 0–15% theo hợp đồng. [S12] | Không dùng quy tắc cũ cố định 10%; xem phí trước đề xuất. Kênh này có bidding, gặp gỡ và chăm sóc khách, không phù hợp mục tiêu ít thao tác nhất. |
| Fiverr | Người bán nhận 80% giá trị order hoàn tất. [S13] | Có công tìm khách, thống nhất yêu cầu, sửa đổi và hỗ trợ. Không coi phí nền tảng là toàn bộ chi phí. |
| Lemon Squeezy | Đóng đăng ký mới, đang wind-down. [S01] | Loại khỏi lựa chọn người mới dù trang pricing cũ còn tồn tại. |

## Các mô hình: cách thực hiện, tự động hóa, con người và rủi ro

Tất cả khoảng thời gian và chi phí dưới đây là **ngân sách thử nghiệm do người nghiên cứu đề xuất**, không số trung bình thị trường; chưa gồm laptop, điện, Internet, giá trị giờ làm và gói ChatGPT đã mua. Không cần mua API để thử bản đầu.

### 1. Browser utility theo ngách — lựa chọn chính

Ví dụ kiểm chứng: **ML CSV Audit & Evaluation Report** — đọc CSV cục bộ; kiểm tra giá trị thiếu, schema và nhóm người tham gia; xuất báo cáo HTML và biểu đồ. Dựa năng lực dữ liệu và đánh giá mô hình của Thức, không đưa dữ liệu nội bộ CADIVI hoặc video khuôn mặt vào demo.

- Người mua giả thuyết: nhóm sinh viên và trợ lý nghiên cứu và freelancer ML đang cần báo cáo dữ liệu lặp lại. Nhu cầu trả tiền chưa xác minh; có thể nhóm học thuật chỉ muốn miễn phí.
- Bản đầu: một schema linh hoạt, năm kiểm tra quyết định, báo cáo in được. Không train mô hình, không chat AI backend, không upload dữ liệu.
- ChatGPT: đề xuất acceptance criteria, viết parser, UI, tests và tài liệu, phân tích phản hồi đã ẩn danh. Người làm: kiểm tra phép tính, CSV edge cases, accessibility, quyền sở hữu dữ liệu và thông điệp bán.
- MVP 7–14 ngày, tiền bổ sung US$0 trong free hosting quota, vận hành giả định 2–4 giờ/tuần sau ổn định. Dịch vụ AI trả phí không phải dependency.
- Kiếm tiền: miễn phí audit cơ bản; bán bản offline hoặc pro bundle hoặc cập nhật hằng năm hoặc hỗ trợ sau khi chứng minh có yêu cầu lặp lại. Không gắn subscription giả tạo vào công việc chỉ dùng một lần.
- Phân phối: README demo, tài liệu giải quyết đúng truy vấn, một cộng đồng cho phép giới thiệu và người dùng thử tự nguyện; không spam. Hoàn toàn không marketing sẽ giảm cơ hội có người mua.
- Rủi ro: thư viện miễn phí hoặc ChatGPT có thể làm tương đương, CSV nhạy cảm, hỗ trợ schema không giới hạn. Khác biệt cần đo: ít thao tác, báo cáo có thể tái lập, dữ liệu ở máy người dùng.
- Doanh thu thực tế của ý tưởng này: **chưa có**. ScreenshotOne và TypingMind chỉ là case tham chiếu mô hình, không phải validation ngách.

### 2. Bộ sản phẩm số, CLI và template theo workflow — kiểm chứng nhanh nhất

Một sample miễn phí + bộ notebook hoặc CLI kiểm tra CSV và mẫu báo cáo; tài liệu tiếng Việt, test fixture synthetic, giấy phép rõ, một phiên bản runtime hỗ trợ. Không bán bài làm học thuật giả danh hoặc dữ liệu của người khác.

ChatGPT có thể viết phần lớn draft code, README, FAQ, mẫu video và test. Người làm phải chạy lại trên dữ liệu mới, kiểm tra giấy phép và giải thích giới hạn. 3–7 ngày, US$0 thêm để chuẩn bị offer, 2–4 giờ/tuần giả định. Giao file tự động, nhưng cập nhật dependency, hoàn tiền và trả lời câu hỏi vẫn có. Giá thử US$9–19 là **giả thuyết**, không giá thị trường. Đo mua thật, không chỉ lượt tải hoặc star. Cạnh tranh mạnh; một prompt pack chung dễ sao chép, một workflow kiểm thử được có cơ sở tốt hơn. ShipFast chỉ chứng minh sản phẩm code có thể bán, không bảo đảm bộ mới bán được.

### 3. Open-core developer tool / hosted API — mở rộng dài hạn có điều kiện

Từ utility đã có sử dụng: thêm SDK và CLI miễn phí, paid hosted batch reports hoặc team history chỉ nếu khách cần. ChatGPT hỗ trợ code, SDK, tests, migration; người làm chịu an toàn dữ liệu, uptime, billing và abuse. Bản pilot 4–8 tuần, hosting static có thể US$0 nhưng API, storage và email có quota và chi phí khi tăng tải; không gọi đây là zero-cost vô hạn. Ops 4–8 giờ/tuần là giả định thấp chỉ sau khi ổn định. Subscription có ý nghĩa nếu tác vụ thực sự lặp. Case ScreenshotOne cho thấy có thể làm niche API, đồng thời nhu cầu support và hạ tầng không biến mất. Không nên là dự án đầu khi chưa có nhu cầu trả tiền.

### 4. AI automation services — có thể thu tiền sớm hơn, vận hành cao

Bán đầu ra cụ thể: chuyển CSV thành báo cáo, trích xuất document hoặc FAQ RAG trên dữ liệu khách cho phép; thử pilot nhỏ với acceptance criteria và không cam kết kết quả kinh doanh vô hạn. Python/JS + job schedule deterministic; chỉ dùng inference khách trả hoặc BYOK hợp lệ khi cần, không lấy ChatGPT Plus làm backend miễn phí. ChatGPT soạn spec, tests và scripts, người làm discovery, xin quyền dữ liệu, tích hợp, đánh giá và xử lý lỗi. Pilot 1–2 tuần, tiền tool có thể US$0 nhưng giờ làm và tìm khách đáng kể; ops thường trên 8 giờ/tuần cho mỗi đợt tùy scope. Thu phí dự án và bảo trì, không passive. Bài học Wordsworth: scope creep và khó chứng minh ROI có thể triệt tiêu doanh thu. Xếp thấp theo sở thích ít giao tiếp của Thức.

### 5. Affiliate, educational resources và research products — không ưu tiên nếu ngại nội dung

Có thể viết hướng dẫn hoặc benchmark tái lập, bán bản chuyên sâu và dùng affiliate **công khai** nếu chương trình cho phép. ChatGPT soạn outline, code và bản dịch; người làm phải thử tool, kiểm tra đúng sai, cập nhật, thực hiện công bố liên kết. Không biến nội dung AI hàng loạt thành giả đánh giá trải nghiệm. US$0 thử, 2–4 tuần cho bộ đầu, 4–8 giờ/tuần duy trì giả định. Phụ thuộc traffic, phân phối, chính sách SEO và niềm tin; không phù hợp nếu không muốn làm marketing. Không có thu nhập đã xác minh cho ý tưởng cụ thể này.

### 6. AI và chứng khoán — workspace nghiên cứu, không phải kế hoạch bù tiền ChatGPT

AI hỗ trợ đọc báo cáo gốc, tính ratio bằng code đã kiểm tra, phân loại tin và lập danh sách câu hỏi. SEC EDGAR có dữ liệu công khai, JSON APIs và yêu cầu fair access; Qlib là bộ nghiên cứu mã nguồn mở, không bảo chứng lợi nhuận. [S14–S15]

Phân biệt nghiên cứu tài chính với bot giao dịch: chatbot có thể tóm tắt sai hoặc bỏ bối cảnh; ML và backtest có thể có look-ahead, survivorship, data snooping, overfitting, chi phí, slippage và thanh khoản. Bắt buộc train và test theo thời gian, holdout chưa chạm, benchmark, walk-forward, phí thực tế và nhật ký giả lập được ghi trước khi kết quả tương lai xuất hiện. Không kết nối tài khoản, không gửi lệnh thật, không khuyến nghị mã mua hoặc bán.

Bài Lopez-Lira và Tang (v6, 28/10/2025) báo kết quả phản ứng tin và drift trong nghiên cứu; phần hit rate cao cho initial reaction được abstract gọi là **non-tradable**, và lợi nhuận giảm khi LLM phổ biến. Không diễn giải thành chiến lược đảm bảo lợi nhuận. [S16] Paper *Financial Statement Analysis with LLMs* (2407.17866) đã **withdrawn ngày 20/02/2025** vì bất nhất dữ liệu và phân tích khi tái lập; không dùng headline cũ “GPT thắng analyst” làm chứng cứ. [S17] SEC, FINRA và NASAA cảnh báo bot AI hứa lợi nhuận chắc chắn và việc lệ thuộc thông tin AI. [S18]

Kết quả đề xuất: lưu báo cáo và giả thuyết trong Lab; nếu muốn kinh doanh thì bán công cụ tổ chức và thẩm định dữ liệu với quyền dùng rõ ràng, không bán tín hiệu cam kết. Không xếp giao dịch vốn thật vào Top 3 tạo thu nhập ít vốn.

## Bảng điểm minh bạch

Đây là **điểm quyết định của người nghiên cứu**, không xác suất thành công hay thống kê thị trường. Thang 1–5; 5 thuận lợi hơn cho mục tiêu Thức. `Điểm /100 = Σ(trọng số × điểm/5)`. Mọi row score và tiêu chí nên hiển thị trong UI, cho phép chỉnh weights. Chênh dưới 5 điểm coi là gần ngang nhau.

| Tiêu chí | Trọng số | Cơ sở chấm thuận lợi |
|---|---:|---|
| Chi phí ban đầu | 10 | 5: có thể pilot US$0 thêm; 1: cần vốn hoặc chi phí đáng kể |
| Chi phí duy trì | 8 | 5: static không có inference; 1: compute, data hoặc license liên tục |
| Tự động hóa | 12 | 5: tự giao hàng bằng quy trình ổn định; 1: mỗi đơn cần nhiều xử lý riêng |
| ChatGPT hỗ trợ | 8 | 5: hỗ trợ phần lớn công việc sản xuất mà không cần mua API; 1: không giải quyết hạn chế chính |
| Tốc độ MVP | 8 | 5: ≤1 tuần; 4: ≤2; 3: ≤4; 2: ≤8; 1: >8 |
| Ít giờ vận hành | 12 | 5: <2 giờ/tuần; 4: 2–4; 3: 4–8; 2: 8–15; 1: >15 (ước tính) |
| Ít marketing và làm việc với khách | 10 | 5: đã có phân phối chứng minh; 3: vẫn cần kênh phân phối; 1: bán hàng hoặc tương tác khách liên tục |
| Khả năng kiểm soát rủi ro | 8 | Xét phạm vi, nền tảng hoặc API phụ thuộc, dữ liệu và tổn thất có thể xảy ra; không suy xác suất |
| Khả năng mở rộng | 8 | Chi phí biên, khả năng tái sử dụng và giới hạn mở rộng |
| Tiềm năng doanh thu | 6 | Khả năng định giá hữu dụng tương đối; không dự báo thu nhập |
| Doanh thu lặp lại | 6 | Tần suất nhu cầu và lý do duy trì subscription |
| Khớp kỹ năng | 4 | ML, dữ liệu, Python, JavaScript cùng portfolio cụ thể |

| Mô hình | Điểm theo thứ tự 12 tiêu chí trên | Tổng |
|---|---|---:|
| Browser utility theo ngách | 5,5,4,5,4,4,3,3,4,3,3,5 | 80.0 |
| Toolkit, template và CLI theo workflow | 5,5,4,5,5,4,3,3,4,2,2,5 | 79.2 |
| Open-core developer API | 4,3,4,4,2,2,2,2,5,4,5,5 | 66.8 |
| Nội dung, affiliate và tài nguyên | 5,5,3,4,3,2,1,2,4,2,2,3 | 60.0 |
| Dịch vụ automation | 5,4,2,4,4,1,1,3,2,3,4,5 | 58.8 |
| Giao dịch AI vốn thật | 1,2,2,2,2,2,4,1,2,1,1,3 | 38.8; ngoài shortlist |

**Top 3:** (1) kiểm chứng nhanh gần US$0: toolkit; (2) hướng doanh thu lặp lại: utility có cập nhật hằng năm hoặc tính năng team khi đã đo nhu cầu lặp; (3) mở rộng dài hạn: open-core hoặc hosted API từ cùng utility. Đây là một thang tiến hóa, không mở ba dự án song song.

## Thử nghiệm đề xuất: 14 ngày, chặn tối đa 20 giờ, US$0 chi bổ sung

**Giả thuyết:** nhóm đang làm ML tabular cần báo cáo audit có thể tái lập và tiết kiệm ít nhất 15 phút mỗi lần. Chọn một nhóm người dùng, không gộp mọi sinh viên và mọi SME.

1. Ngày 1–2 (3 giờ): tìm 10 bài hỏi công khai về giá trị thiếu, schema hoặc rò rỉ giữa các nhóm; ghi URL và nguyên văn nhu cầu. Chuẩn bị sample synthetic CSV, offer một trang, screenshot output; chưa viết hệ thống lớn.
2. Ngày 3–4 (3 giờ): mời 5 người dùng tự nguyện thử luồng hiện tại hoặc điền form phản hồi; đề nghị họ mô tả tác vụ cuối vừa làm, tần suất, workaround và mức giá có thể chấp nhận. Không thu dữ liệu nhạy cảm. Thức tự duyệt mọi bài đăng/tin nhắn.
3. Ngày 5–7 (6 giờ): xây 5 kiểm tra định trước, preview report, export HTML, tests với ba CSV: tốt, lỗi và trường hợp biên; host static trong quota. ChatGPT viết draft; người làm kiểm tra chỉ số và lỗi.
4. Ngày 8–11 (5 giờ): cho ít nhất 5 người hoàn thành một tác vụ thật; ghi thời gian đến output, lỗi, nhu cầu quay lại. Mở checkout thật chỉ sau khi điều kiện payout và KYC được xác nhận. Giá thử US$9–19 không giả sale.
5. Ngày 12–14 (3 giờ): tổng hợp receipts và thời gian, tính net bằng số thực; lưu quyết định trong Experiment Tracker.

**Tiếp tục** khi có ít nhất 5 người thử đúng segment, ít nhất 3 tự hoàn thành và xác nhận hữu ích, ít nhất 2 giao dịch thật không phải bạn bè mua ủng hộ hoặc ít nhất 2 cam kết trả tiền cụ thể đủ để thử checkout tiếp, và có ít nhất 2 người cần dùng lại. Cam kết không được ghi thành doanh thu. **Dừng hoặc đổi phân khúc** nếu sau 10 cuộc trao đổi phù hợp không ai có nhu cầu lặp hoặc trả tiền; có nhiều click nhưng không hoàn thành thì sửa UX; có hoàn thành nhưng không trả thì kiểm tra giá trị hoặc offer trước khi thêm feature. Những ngưỡng này là ngưỡng quyết định đề xuất, không bảo đảm thống kê.

**Không chi quảng cáo, mua API hoặc xây tính năng tài khoản và thanh toán team trước khi qua cổng kiểm chứng.** Nếu Thức không muốn tương tác khách nào, chỉ có thể thử phân phối self-serve và chấp nhận thời gian phản hồi chậm; không nên giả định AI tự tìm khách miễn phí.

## Nguồn

S01 https://docs.lemonsqueezy.com/migration (chính thức; đóng đăng ký từ 16/11/2026, dừng giao dịch 31/03/2027)
S02 https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus (chính thức; Plus và API riêng)
S03 https://news.tonydinh.com/p/oct-2025-updates-code-money-and-travel (founder; 09/10/2025)
S04 https://marclou.beehiiv.com/p/i-ve-made-3m-with-my-36-startups (founder; 08/09/2026)
S05 https://screenshotone.com/blog/200000-arr-and-400-paying-customers/ (founder; 10/04/2025)
S06 https://siddhantmanocha.substack.com/p/shutting-down-wordsworth-ai (founders; 03/06/2026)
S07 https://www.reddit.com/r/SaaS/comments/1wb2ypn/what_are_you_selling_that_a_20_ai_subscription/ (cộng đồng, không đại diện)
S08 https://www.indiehackers.com/post/i-built-6-excel-financial-templates-for-startups-after-years-of-analyzing-businesses-heres-what-i-learned-0f4a363816 (offer; 09/04/2026)
S09 https://gumroad.com/help/article/66-gumroads-fees (chính thức)
S10 https://gumroad.com/help/article/13-getting-paid (chính thức)
S11 https://www.paddle.com/pricing (chính thức)
S12 https://www.upwork.com/pricing/freelancer (chính thức)
S13 https://help.fiverr.com/hc/en-us/articles/9234443621137-Your-earnings-page (chính thức)
S14 https://www.sec.gov/search-filings/edgar-application-programming-interfaces (chính thức)
S15 https://github.com/microsoft/qlib (repo chính chủ)
S16 https://arxiv.org/abs/2304.07619 (paper, v6 28/10/2025)
S17 https://arxiv.org/abs/2407.17866 (paper **withdrawn** 20/02/2025)
S18 https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/artificial-intelligence-fraud (SEC, FINRA và NASAA; 25/01/2024)


---

# AI Video & Game Monetization — nghiên cứu phục vụ Personal AI Lab V3

Ngày kiểm tra: **19/11/2026**. Phạm vi: các nguồn công khai, nguồn chính thức về nền tảng/công cụ và lời kể trực tiếp của người làm. Mọi khoản tiền dưới đây có đơn vị USD, không phải thu nhập dự kiến của Minh Thức. Không có dữ liệu tài khoản thanh toán độc lập để xác nhận doanh thu cá nhân.

## Kết luận thực dụng

- Không chọn nhà máy Shorts AI tự đăng hàng loạt làm thử nghiệm thu nhập đầu tiên. Có thể tự động hóa khâu dựng, nhưng việc tạo giá trị riêng, rà nguồn, bản quyền, chất lượng và phân phối vẫn cần người.
- Dùng ChatGPT đang trả phí làm người hỗ trợ viết kịch bản/code trong giao diện chính thức. Xuất JSON/kịch bản/code để công cụ cục bộ xử lý. Không dùng cookie/session hay trình điều khiển chat ngầm. Gói Plus và OpenAI API tính phí riêng [S1].
- Google AI Pro có thể tăng hạn mức cho Gemini CLI khi đăng nhập Google qua luồng chính thức, nhưng không biến subscription thành API key miễn phí cho ứng dụng bên thứ ba. Đó là công cụ cục bộ tùy chọn, không phải thành phần bắt buộc của Lab [S26–S27].
- Với game, ưu tiên **HTML5 puzzle/educational game hoặc bộ source/template nhỏ** phát hành qua web/itch.io trước. Có thể kiểm chứng gameplay và ý định trả tiền mà chưa trả phí vào cửa Steam hay mobile store. Học cách tìm người chơi quan trọng ngang coding.
- Game thành công nhờ AI coding không chứng minh thu nhập thụ động. Trường hợp fly.pieter.com có cột mốc doanh thu tự công bố rất lớn nhưng chính người tạo sau đó xếp nó vào nhóm thu được tiền, không bền vững [S16–S17].

## A. AI Video / YouTube

### Chính sách và ngưỡng kiếm tiền

YouTube đổi tên chính sách nội dung lặp lại thành **inauthentic content** từ 15/7/2025 để làm rõ nội dung lặp lại hoặc sản xuất hàng loạt không đủ điều kiện. AI không tự động khiến video bị cấm kiếm tiền; giá trị gốc và tuân thủ chính sách mới là điều kiện quan trọng [S2–S3].

Theo trang YPP được kiểm tra, ngưỡng chia sẻ quảng cáo là 1.000 subscriber và 4.000 giờ xem công khai hợp lệ trong 12 tháng, hoặc 1.000 subscriber và 10 triệu lượt xem Shorts hợp lệ trong 90 ngày. Thời gian xem Shorts Feed không cộng vào ngưỡng 4.000 giờ. Đạt ngưỡng vẫn phải qua xét duyệt [S4]. Không đánh đồng ngưỡng tiếp cận fan-funding sớm với ngưỡng quảng cáo.

Watch-page ads chia 55% doanh thu ròng cho creator; Shorts chia 45% phần được phân bổ từ Creator Pool [S5]. Đây không phải RPM cố định hoặc bảo đảm tiền trên mỗi lượt xem. Shorts dễ thử ý tưởng ngắn, nhưng đòi khối lượng view lớn và lượt xem không chuyển thẳng thành doanh thu bền vững. Video dài phù hợp hơn khi Minh Thức có nội dung kỹ thuật nguyên bản, ví dụ giải thích pipeline WakeGuard hoặc lỗi RAG, nhưng tốn thời gian nghiên cứu/dựng hơn. Nhận định so sánh này là suy luận chiến lược, không phải thống kê RPM.

Nội dung AI tạo/biến đổi có vẻ thực, làm người thật nói/làm việc không xảy ra hoặc dựng lại sự kiện cần disclosure. AI hỗ trợ outline/script/thumbnail và một số chỉnh sửa nhỏ không mặc nhiên cần disclosure. Việc gắn nhãn tự nó không làm mất khả năng kiếm tiền [S6].

**Thay đổi đã được công bố nhưng chưa hiệu lực ngày nghiên cứu:** trang Shorts hiện thông báo từ 1/2/2027 có điều kiện 10 triệu lượt xem Shorts hợp lệ/90 ngày để được chia phần doanh thu Shorts trong từng tháng. Cần kiểm tra lại trước thử nghiệm dài hạn thay vì đóng băng giả định từ 2025 [S7].

### Các dạng video và khả năng phù hợp

| Hướng | ChatGPT hỗ trợ | Người vẫn cần làm | Đánh giá cho user |
|---|---|---|---|
| Shorts/faceless kể chuyện chung | Idea, draft script, shot list, title, subtitle | Fact-check, original angle, quyền asset, xem lại toàn bộ, phát hành | Dễ bị sao chép; không ưu tiên sản xuất hàng loạt |
| Video dài giải thích AI/CV | Outline, code demo, narration, diagram scripts | Kiểm chứng code, trích dẫn, ghi demo thật, biên tập | Có thể hỗ trợ CV và dẫn traffic cho sản phẩm |
| Storytelling/animation AI | Storyboard, consistency notes, prompts | Art direction, chọn cảnh, sửa liên tục, quyền voice | Rủi ro chi phí render và tính nhất quán |
| Educational screen-recording | Dàn bài, bài tập, captions | Xác nhận kiến thức và giọng giải thích riêng | Gần chuyên môn nhất, có thể bắt đầu bằng công cụ sẵn có |

### Open-source: miễn phí code không có nghĩa miễn phí vận hành

| Công cụ | Chức năng thực | Giới hạn cần biết |
|---|---|---|
| [MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | Python workflow tạo video từ chủ đề/kịch bản, ghép media, TTS/subtitle qua các backend | Cần máy chạy, FFmpeg và cấu hình provider. README hiện có nhiều lựa chọn API; không nhận quyền API từ Plus. Không có bằng chứng doanh thu của người dùng chỉ từ số star [S8] |
| [ShortGPT](https://github.com/RayVentura/ShortGPT) | Framework thử nghiệm dựng shorts, tìm asset, voice và LLM | Setup liệt kê OpenAI/ElevenLabs keys; release có Gemini support. Không chọn làm dependency bắt buộc của web static [S9–S10] |
| [MoviePy](https://github.com/Zulko/moviepy) / FFmpeg | Dựng deterministic từ script/asset người dùng đã duyệt; MoviePy MIT | Phải chạy trên máy/runner thích hợp. Giấy phép FFmpeg tùy cấu hình LGPL/GPL, lưu ý khi phân phối binary [S11–S12] |
| [Whisper](https://github.com/openai/whisper) | Tạo transcript/subtitle cục bộ | Code và weights MIT; tốn CPU/GPU/thời gian và vẫn cần sửa lỗi nhận dạng [S13] |
| [Piper](https://github.com/OHF-Voice/piper1-gpl) | TTS cục bộ | Engine GPL; mỗi voice có nguồn dữ liệu/giấy phép riêng. Phải kiểm tra MODEL_CARD trước thương mại, không nói mọi voice đều dùng bán được [S14] |

**Pipeline không mua thêm API:** nghiên cứu + kịch bản bằng ChatGPT UI → xuất script/shot list đã duyệt → dùng demo màn hình/SVG/asset có quyền → tự thu voice hoặc voice local đã kiểm tra → MoviePy/FFmpeg dựng/caption → xem lại → tải lên YouTube Studio. Khâu dựng có thể lặp lại bằng script; tạo chủ đề/kiểm chứng/phát hành không nên giao mù. Scheduled upload bằng API chính thức cần OAuth/quota; client chưa được xác minh có thể bị giới hạn video private [S15]. Static hosting của Lab không phải máy render video và không tự điều khiển tài khoản YouTube.

### Case cộng đồng: kết quả không đồng nhất

1. **AI sci-fi series, Reddit r/aitubers, tháng 7/2026 — tự công bố, độ tin cậy thấp đến vừa:** người tạo nói dùng Midjourney/Dreamina/ChatGPT/Veo/Sora, bị demonetize và appeal thất bại; sau đó cập nhật được trở lại YPP khi reapply. Không cung cấp doanh thu đã kiểm chứng. Đây là chứng cứ việc kiếm tiền có thể được chấp nhận, đồng thời chi phí/duyệt chính sách gây gián đoạn; không phải mẫu tự động hoàn toàn [S18].
2. **Kênh Sora Shorts, Reddit r/YouTubeCreators, 23/4/2026 — tự công bố, độ tin cậy thấp:** người đăng nói kênh từng viral và được monetize, rồi mất monetization vì inauthentic content. Không xác nhận độc lập tên kênh hoặc số tiền; không suy rộng tỉ lệ thất bại cho mọi creator [S19]. Không sử dụng các bình luận hướng dẫn tránh liên kết tài khoản.

**MVP video đề xuất (ước tính kế hoạch, chưa phải kết quả):** làm 3 video giải thích một vấn đề hẹp bằng demo kỹ thuật thật trong 14 ngày; ngân sách tăng thêm tối đa 0đ ngoài máy/mạng/subscription đang có; giới hạn 12–18 giờ tổng. Đo retention tương đối giữa 3 video, bình luận có nhu cầu, số lượt vào công cụ/demo, giờ làm/video. Dừng tự động hóa sâu nếu phải sửa quá nhiều hoặc không có tín hiệu nhu cầu; không coi thiếu tiền quảng cáo sau 14 ngày là bằng chứng YPP chắc chắn thất bại.

## B. AI Game Development

### Công việc AI làm được và phần không tự biến mất

ChatGPT có thể đề xuất core loop, viết JS/TS/Python/Lua, tạo SVG/sound synth đơn giản, soạn test và mô tả store. Developer cần kiểm tra gameplay, server authority/security cho multiplayer, cân bằng/retention, tải trên điện thoại, accessibility, quyền tài sản và việc phát hành. Không nhúng inference trả phí vào mỗi lượt chơi nếu mục tiêu là zero-cost.

| Loại | Mô hình thu tiền | Phí / rào cản được kiểm tra | Chốt phù hợp |
|---|---|---|---|
| HTML5 web/itch.io | Bán game, pay-what-you-want, source, asset/template, tài trợ; ads khi có đủ audience | itch.io không cần phí niêm yết trước, revenue share do người bán chọn 0–100%, mặc định ví dụ 10%; phí processor vẫn tồn tại [S20] | Điểm vào tốt nhất; thử offline/singleplayer để hạn chế vận hành |
| Roblox | Passes, developer products, paid access, subscription, eligible creator rewards | DevEx có eligibility, min30.000 Earned Robux, ≥13 tuổi, email/tax/payment verification; chuẩn $0,0038/Earned Robux [S21] | Coding hỗ trợ được nhưng cần retention/live-ops; mua Robux không phải tự tạo cash-out |
| Steam | Bán game/DLC, game asset riêng trên kênh phù hợp | $100 cho mỗi app; recoup khi đạt $1.000 adjusted gross revenue, không phải hoàn tiền trước; còn review/marketing/support [S22] | Không đáp ứng vốn đầu 0; chỉ cân nhắc sau demo có traction |
| Mobile native | Ads, IAP, game mua một lần | Apple Developer $99/năm; Google Play registration $25 một lần [S23–S24] | Web-first trước để tránh phí phát hành ngay |

Steam yêu cầu khai báo AI content tạo sẵn hoặc sinh lúc chạy liên quan đến nội dung người chơi dùng; live-generated cần mô tả guardrails. Việc dùng coding tools để tăng năng suất không phải trọng tâm của phần này. Disclosure không miễn trách nhiệm nội dung/quyền sở hữu [S25].

### Case trực tiếp: viral launch khác recurring profit

**fly.pieter.com, Pieter Levels — nguồn tác giả, không kiểm toán:** tác giả công bố game bay trình duyệt xây bằng AI đạt **$1M ARR sau 17 ngày** tính từ lúc bắt đầu 22/2/2025. ARR là doanh thu quy năm tại một nhịp chạy, không phải đã nhận $1M, không phải lợi nhuận ròng. Tác giả có sẵn lượng người theo dõi lớn; không dùng con số này làm baseline cho sinh viên mới bắt đầu [S16].

**Cập nhật độ bền:** trang tổng hợp dự án của chính Levels được kiểm tra ngày 19/11/2026 (trang ghi cập nhật 17/11/2026) xếp fly.pieter.com vào nhóm thu tiền được nhưng không bền vững. Cùng trang ghi nhiều dự án thất bại; đây là lời tự phân loại, không phải phân tích tài chính độc lập [S17]. Bài học: code tạo nhanh có thể tạo launch peak, nhưng phân phối, giữ người chơi và người mua quảng cáo mới quyết định dòng tiền lâu dài.

### MVP game/source đề xuất

**Phỏng đoán có thể kiểm chứng:** developer/giáo viên muốn một bộ HTML5 puzzle hoặc game giáo dục chạy offline, dễ nhúng, đủ source, không backend. Không mặc định thị trường này đã được xác nhận.

- Ngày 1–2: hỏi/quan sát nhu cầu tại 1–2 cộng đồng cho phép chia sẻ; xem các sản phẩm tương tự và review tiêu cực. Chốt 1 core loop và một buyer.
- Ngày 3–6: dùng ChatGPT viết module nhỏ, SVG nội bộ, audio synth; tự chơi, test touch/offline/save và gửi 5 người dùng thử có đồng ý.
- Ngày 7: trang demo + README + license rõ ràng; phát hành free demo/PWYW trên itch.io, không spam cộng đồng.
- Tuần 2: ghi số lượt chơi thật, tỉ lệ hoàn thành, lỗi, yêu cầu tính năng, ý định mua/source purchase nếu có. Không tự điền doanh thu.
- **Ngưỡng kế hoạch:** giới hạn 20 giờ build, 0đ tăng thêm; tiếp tục nếu ≥5 người đúng đối tượng dùng thử, ≥2 người quay lại hoặc nêu nhu cầu cụ thể, và ≥1 ý định trả tiền có bằng chứng. Đây là ngưỡng ra quyết định do người dùng đặt, không phải benchmark thị trường. Nếu thiếu traffic, thử kênh phân phối trước khi kết luận gameplay thất bại.

## Thứ hạng tương đối cho hai nhóm này

Đây là đánh giá phân tích theo constraint của user, không phải thống kê khả năng thành công: **(1) source/template game HTML5 nhỏ; (2) video kỹ thuật nguyên bản hỗ trợ portfolio/sản phẩm; (3) web game free + donation thử audience; (4) Roblox; (5) Steam/mobile native; (6) nhà máy faceless Shorts tự động hàng loạt.** Có thể thay đổi khi có tín hiệu khách hàng. Không gộp doanh thu người khác thành dự báo cho user.

## Giới hạn khảo sát

Đã đọc nguồn chính thức, GitHub, Reddit và blog tác giả. Chưa tìm được case video tự động vừa có doanh thu kiểm toán độc lập vừa phù hợp điều kiện không thêm API. Không khẳng định phủ toàn bộ Facebook/Threads/YouTube; các nhóm đóng và nội dung cần đăng nhập không truy cập. Hai case Reddit là anecdote không đại diện. Những con số từ course/affiliate hoặc “AI passive-income” promo không được dùng để xác nhận hiệu quả.

## Nguồn

S1. [OpenAI — Managing billing for ChatGPT and API](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform).
S2. [YouTube monetization policies](https://support.google.com/youtube/answer/1311392).
S3. [TeamYouTube clarification July2025](https://support.google.com/youtube/thread/356734251/response-to-creator-questions-about-ypp-policies-july-2025?hl=en-GB).
S4. [YPP overview and eligibility](https://support.google.com/youtube/answer/72851).
S5. [YouTube partner earnings overview](https://support.google.com/youtube/answer/72902).
S6. [Disclosing GenAI content](https://support.google.com/youtube/answer/14328491).
S7. [YouTube Shorts monetization policies](https://support.google.com/youtube/answer/12504220).
S8. [MoneyPrinterTurbo official repository](https://github.com/harry0703/MoneyPrinterTurbo).
S9. [ShortGPT installation notes](https://github.com/RayVentura/ShortGPT/blob/stable/installation-notes.md).
S10. [ShortGPT releases](https://github.com/RayVentura/ShortGPT/releases).
S11. [MoviePy official repository](https://github.com/Zulko/moviepy).
S12. [FFmpeg legal/license](https://ffmpeg.org/legal.html).
S13. [Whisper official repository](https://github.com/openai/whisper).
S14. [Piper voice licensing](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md).
S15. [YouTube Data API revision history](https://developers.google.com/youtube/data/revision_history).
S16. [Pieter Levels — fly.pieter.com build](https://levels.io/fly-pieter-com-vibecoded-flight-simulator/).
S17. [Pieter Levels — projects](https://levels.io/projects).
S18. [Reddit — AI sci-fi YPP reapplication](https://www.reddit.com/r/aitubers/comments/1ulq33c/reapplying_for_youtube_monetization_does_my_ai/).
S19. [Reddit — Sora Shorts demonetization](https://www.reddit.com/r/YouTubeCreators/comments/1st56a0/ai_slop_second_channel_got_demonetized_for/).
S20. [itch.io payments](https://itch.io/docs/creators/payments).
S21. [Roblox DevEx](https://create.roblox.com/docs/production/monetization/developer-exchange).
S22. [Steam Direct Fee](https://partner.steamgames.com/doc/gettingstarted/appfee).
S23. [Apple Developer membership](https://developer.apple.com/programs/whats-included/).
S24. [Google Play Console setup](https://support.google.com/googleplay/android-developer/answer/6112435).
S25. [Steam Content Survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey).
S26. [Gemini CLI official authentication](https://geminicli.com/docs/get-started/authentication/).
S27. [Google AI developer forum — no consumer subscription API for third-party app, 16/11/2026](https://discuss.ai.google.dev/t/question-official-way-for-a-third-party-desktop-app-to-use-a-users-google-ai-pro-ultra-subscription-with-gemini/199349).

## Đối chiếu trải nghiệm cộng đồng

- Một bài `r/SideProject` tháng 1/2026 mô tả sau 30 ngày làm 2 app có 52 lượt tải và $24 doanh thu — cho thấy tạo app nhanh không đồng nghĩa có khách hàng. https://www.reddit.com/r/SideProject/comments/1qs3rf5/everyones_posting_10k_mrr_screenshots_i_made_24/
- Một bài `r/SaaS` tháng 5/2026 báo cáo sau một năm làm dự án vẫn $0 doanh thu. Không thể từ một ví dụ suy ra tỷ lệ thất bại toàn thị trường, nhưng đây là đối trọng cần thiết với video thu nhập lớn. https://www.reddit.com/r/SaaS/comments/1tp6pxi/1_year_as_a_fulltime_indie_dev_0_revenue_30_days/
- Một chủ dự án `r/Entrepreneur` tháng 6/2026 chia sẻ app do AI hỗ trợ đã có người dùng và lợi nhuận nhỏ, đồng thời cho biết phần lớn người dùng tới từ marketing Facebook, chứ không phải AI tự tìm khách hàng. Con số do người đăng tự báo cáo, chưa kiểm toán. https://www.reddit.com/r/Entrepreneur/comments/1ujzku1/experience_starting_an_app_with_ai_0_experience/
- Thảo luận `r/ChatGPT` tháng 10/2026 có cả người thừa nhận đã trả tiền AI nhưng chưa kiếm được đồng nào. Đây là phản ví dụ với những lời quảng cáo "mua ChatGPT = có thu nhập". https://www.reddit.com/r/ChatGPT/comments/1xgzhyd/has_anyone_used_chatgpt_to_help_make_a_bit_of/
- Các video YouTube về AI làm side hustle hay Threads affiliate có thể hữu ích để xem quy trình, nhưng không xác minh được doanh thu chỉ qua video: https://www.youtube.com/watch?v=1LCtk1uS30s và https://www.youtube.com/watch?v=3HKq66xcWpE
- Kết quả tìm kiếm công khai có nhắc đến nhu cầu freelancer xây landing page/video/automation trong hội nhóm Facebook, nhưng không xác minh được từng khách hàng/đơn hàng; không dùng làm doanh thu kỳ vọng: https://signal.ai.vn/?tags=automation%2Cfreelance%2Cworkflow%2Cpython
