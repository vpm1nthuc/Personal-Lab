import {scoreOpportunity} from './core.js';
export const research={
  "checkedAt": "2026-11-19",
  "scope": "Digital products, browser utilities, developer tools, automation services, other and financial research",
  "evidenceStandard": "Official pages verify policy only; founder revenue is self-reported; community is anecdotal; proposals are hypotheses. No user revenue exists.",
  "criteria": [
    {
      "id": "initialCost",
      "label": "Chi phí ban đầu",
      "weight": 10
    },
    {
      "id": "maintenanceCost",
      "label": "Chi phí duy trì",
      "weight": 8
    },
    {
      "id": "automation",
      "label": "Tự động hóa",
      "weight": 12
    },
    {
      "id": "chatgptFit",
      "label": "Claude hỗ trợ",
      "weight": 8
    },
    {
      "id": "mvpSpeed",
      "label": "Tốc độ MVP",
      "weight": 8
    },
    {
      "id": "lowOps",
      "label": "Ít giờ vận hành",
      "weight": 12
    },
    {
      "id": "lowMarketing",
      "label": "Ít marketing/client work",
      "weight": 10
    },
    {
      "id": "riskControl",
      "label": "Kiểm soát rủi ro",
      "weight": 8
    },
    {
      "id": "scalability",
      "label": "Mở rộng",
      "weight": 8
    },
    {
      "id": "revenuePotential",
      "label": "Tiềm năng tương đối",
      "weight": 6
    },
    {
      "id": "recurrence",
      "label": "Nhu cầu lặp lại",
      "weight": 6
    },
    {
      "id": "skillFit",
      "label": "Khớp kỹ năng",
      "weight": 4
    }
  ],
  "scoreNotice": "Mô hình quyết định thang 1–5; không phải xác suất thành công. Điểm cao thuận lợi hơn. Ước tính chưa gồm máy, Claude đã có và giá trị giờ làm. Chênh dưới 5 điểm coi là gần ngang nhau.",
  "evidence": [
    {
      "id": "S01",
      "title": "Lemon Squeezy migration",
      "url": "https://docs.lemonsqueezy.com/migration",
      "type": "official",
      "publishedAt": "2026-11-16",
      "checkedAt": "2026-11-19",
      "finding": "Đóng đăng ký mới từ 16/11/2026 và dừng giao dịch ngày 31/03/2027. Không chọn nền tảng này để mở cửa hàng mới."
    },
    {
      "id": "S02",
      "title": "What is ChatGPT Plus?",
      "url": "https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Quyền sử dụng API không mặc định nằm trong gói Plus; không dùng session hoặc API không chính thức."
    },
    {
      "id": "S03",
      "title": "Tony Dinh: October 2025 updates",
      "url": "https://news.tonydinh.com/p/oct-2025-updates-code-money-and-travel",
      "type": "founder-self-report",
      "publishedAt": "2025-10-09",
      "checkedAt": "2026-11-19",
      "finding": "Founder tự công bố TypingMind có doanh thu khoảng US$130–160 nghìn/tháng, hơn 50% từ bản Team trả định kỳ. Chưa kiểm toán độc lập."
    },
    {
      "id": "S04",
      "title": "Marc Lou: 36 startups",
      "url": "https://marclou.beehiiv.com/p/i-ve-made-3m-with-my-36-startups",
      "type": "founder-self-report",
      "publishedAt": "2026-09-08",
      "checkedAt": "2026-11-19",
      "finding": "Founder kể ShipFast đạt US$40 nghìn tháng đầu và phần lớn dự án khác thất bại. Không phải kết quả điển hình của người mới."
    },
    {
      "id": "S05",
      "title": "ScreenshotOne US$200k ARR",
      "url": "https://screenshotone.com/blog/200000-arr-and-400-paying-customers/",
      "type": "founder-self-report",
      "publishedAt": "2025-04-10",
      "checkedAt": "2026-11-19",
      "finding": "Founder tự công bố US$200 nghìn ARR và hơn 400 khách sau gần ba năm. API chuyên ngách có thể bán định kỳ, nhưng vẫn cần vận hành."
    },
    {
      "id": "S06",
      "title": "Shutting down Wordsworth AI",
      "url": "https://siddhantmanocha.substack.com/p/shutting-down-wordsworth-ai",
      "type": "founder-self-report",
      "publishedAt": "2026-06-03",
      "checkedAt": "2026-11-19",
      "finding": "Đã có doanh thu nhưng đóng cửa cuối tháng 03/2026. Founder nêu scope creep, khó chứng minh giá trị, CAC hơn US$50 so với mức sẵn lòng trả US$10–20/tháng khi chuyển hướng."
    },
    {
      "id": "S07",
      "title": "SaaS và sức ép AI DIY",
      "url": "https://www.reddit.com/r/SaaS/comments/1wb2ypn/what_are_you_selling_that_a_20_ai_subscription/",
      "type": "community-anecdote",
      "publishedAt": "2026-09-08",
      "checkedAt": "2026-11-19",
      "finding": "Tranh luận cộng đồng về tự làm bằng AI so với trả tiền cho sự tiện lợi và ổn định; không phải thống kê hoặc doanh thu đã xác minh."
    },
    {
      "id": "S08",
      "title": "Excel template offer trên Indie Hackers",
      "url": "https://www.indiehackers.com/post/i-built-6-excel-financial-templates-for-startups-after-years-of-analyzing-businesses-heres-what-i-learned-0f4a363816",
      "type": "seller-offer",
      "publishedAt": "2026-04-09",
      "checkedAt": "2026-11-19",
      "finding": "Tác giả rao bộ template US$29, không công bố số bán. Bằng chứng có offer không phải bằng chứng có doanh thu."
    },
    {
      "id": "S09",
      "title": "Gumroad fees",
      "url": "https://gumroad.com/help/article/66-gumroads-fees",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Direct: 10% + US$0.50, cộng phí xử lý thẻ 2.9% + US$0.30. Discover: 30%, đã gồm phí xử lý. Không phí tháng."
    },
    {
      "id": "S10",
      "title": "Gumroad payouts",
      "url": "https://gumroad.com/help/article/13-getting-paid",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Có Vietnam/VND trong danh sách. Cần tài khoản hợp lệ, KYC và số dư tối thiểu chuẩn US$100 trước khi payout."
    },
    {
      "id": "S11",
      "title": "Paddle pricing",
      "url": "https://www.paddle.com/pricing",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Mức niêm yết: 5% + US$0.50 mỗi giao dịch Checkout, không phí tháng. Không mặc định mọi hồ sơ được duyệt."
    },
    {
      "id": "S12",
      "title": "Upwork freelancer pricing",
      "url": "https://www.upwork.com/pricing/freelancer",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Phí freelancer từ 0% đến 15% theo hợp đồng; không mặc định cố định 10%."
    },
    {
      "id": "S13",
      "title": "Fiverr earnings",
      "url": "https://help.fiverr.com/hc/en-us/articles/9234443621137-Your-earnings-page",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Freelancer nhận 80% giá trị order đã hoàn tất, gồm extras và tips theo tài liệu."
    },
    {
      "id": "S14",
      "title": "SEC EDGAR APIs",
      "url": "https://www.sec.gov/search-filings/edgar-application-programming-interfaces",
      "type": "official",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Dữ liệu submissions và XBRL công khai qua JSON API; tuân thủ fair access. Không đồng nghĩa có giá chứng khoán thời gian thực miễn phí."
    },
    {
      "id": "S15",
      "title": "Microsoft Qlib",
      "url": "https://github.com/microsoft/qlib",
      "type": "official-repository",
      "publishedAt": null,
      "checkedAt": "2026-11-19",
      "finding": "Bộ công cụ nghiên cứu đầu tư định lượng gồm pipeline và backtesting. Mã nguồn mở không bảo đảm lợi nhuận."
    },
    {
      "id": "S16",
      "title": "Can ChatGPT forecast stocks? v6",
      "url": "https://arxiv.org/abs/2304.07619",
      "type": "research-paper",
      "publishedAt": "2025-10-28",
      "checkedAt": "2026-11-19",
      "finding": "Nghiên cứu phản ứng tin và biến động tiếp theo. Abstract gọi phản ứng ban đầu là không thể giao dịch; lợi nhuận giảm khi mức sử dụng LLM tăng. Không dự báo lợi nhuận cá nhân."
    },
    {
      "id": "S17",
      "title": "Financial Statement Analysis with LLMs — withdrawn",
      "url": "https://arxiv.org/abs/2407.17866",
      "type": "withdrawn-paper",
      "publishedAt": "2025-02-20",
      "checkedAt": "2026-11-19",
      "finding": "Paper bị rút vì bất nhất dữ liệu và phân tích khi tái lập; không dùng để khẳng định AI vượt chuyên gia phân tích."
    },
    {
      "id": "S18",
      "title": "SEC/FINRA/NASAA AI investment fraud alert",
      "url": "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/artificial-intelligence-fraud",
      "type": "official",
      "publishedAt": "2024-01-25",
      "checkedAt": "2026-11-19",
      "finding": "Cảnh báo bot AI hứa lợi nhuận chắc chắn và việc phụ thuộc hoàn toàn vào thông tin do AI tạo."
    },
    {
      "id": "video-s1",
      "title": "OpenAI: ChatGPT and API billing",
      "url": "https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform",
      "type": "official",
      "finding": "ChatGPT và API có hệ thống tính phí riêng; Plus không phải API entitlement.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s2",
      "title": "YouTube monetization policies",
      "url": "https://support.google.com/youtube/answer/1311392",
      "type": "official",
      "finding": "Inauthentic content bao gồm nội dung lặp lại/sản xuất hàng loạt; đổi tên từ 15/7/2025.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s3",
      "title": "TeamYouTube clarification July 2025",
      "url": "https://support.google.com/youtube/thread/356734251/response-to-creator-questions-about-ypp-policies-july-2025?hl=en-GB",
      "type": "official",
      "finding": "AI không bị cấm kiếm tiền như một nhóm; nội dung vẫn phải đáp ứng chính sách.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s4",
      "title": "YouTube Partner Program eligibility",
      "url": "https://support.google.com/youtube/answer/72851",
      "type": "official",
      "finding": "Điều kiện nhận quảng cáo: 1.000 người đăng ký và 4.000 giờ xem trong 12 tháng, hoặc 10 triệu lượt xem Shorts trong 90 ngày; cần xét duyệt.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s5",
      "title": "YouTube partner earnings overview",
      "url": "https://support.google.com/youtube/answer/72902",
      "type": "official",
      "finding": "Trang xem: 55% doanh thu quảng cáo ròng. Shorts: 45% phần doanh thu được chia từ Creator Pool. Không phải RPM cố định.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s6",
      "title": "YouTube GenAI disclosure",
      "url": "https://support.google.com/youtube/answer/14328491",
      "type": "official",
      "finding": "Disclosure cho nội dung synthetic/altered có vẻ thực; không mặc nhiên mất monetization do gắn nhãn.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s7",
      "title": "YouTube Shorts monetization policies",
      "url": "https://support.google.com/youtube/answer/12504220",
      "type": "official",
      "effectiveAt": "2027-02-01",
      "finding": "Trang công bố thay đổi hiệu lực 1/2/2027 về mức 10 triệu lượt xem Shorts đủ điều kiện trong 90 ngày để được chia doanh thu từng tháng.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s8",
      "title": "MoneyPrinterTurbo",
      "url": "https://github.com/harry0703/MoneyPrinterTurbo",
      "type": "official-repository",
      "finding": "Python/FFmpeg AI video workflow; backend/provider cấu hình riêng, không phải dịch vụ render miễn phí trong static web.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s9",
      "title": "ShortGPT installation",
      "url": "https://github.com/RayVentura/ShortGPT/blob/stable/installation-notes.md",
      "type": "official-repository",
      "finding": "Setup có OpenAI/ElevenLabs API keys; gói thuê bao giao diện chat không thay cho API key.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s10",
      "title": "ShortGPT releases",
      "url": "https://github.com/RayVentura/ShortGPT/releases",
      "type": "official-repository",
      "finding": "Có release hỗ trợ Gemini API; không chứng minh pipeline miễn phí lâu dài.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s11",
      "title": "MoviePy",
      "url": "https://github.com/Zulko/moviepy",
      "type": "official-repository",
      "finding": "Video editing Python, MIT; sử dụng FFmpeg.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s12",
      "title": "FFmpeg legal",
      "url": "https://ffmpeg.org/legal.html",
      "type": "official",
      "finding": "LGPL/GPL tùy thành phần/build; kiểm tra khi redistribute.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s13",
      "title": "Whisper",
      "url": "https://github.com/openai/whisper",
      "type": "official-repository",
      "finding": "Local ASR, code và model weights MIT; vẫn tốn compute.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s14",
      "title": "Piper voice licensing",
      "url": "https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md",
      "type": "official-repository",
      "finding": "Engine GPL; voice-model rights cần xem training chain/MODEL_CARD.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s15",
      "title": "YouTube Data API revision history",
      "url": "https://developers.google.com/youtube/data/revision_history",
      "type": "official",
      "finding": "Upload qua unverified API projects mới có thể bị private restriction; cần audit để gỡ.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s16",
      "title": "Pieter Levels: AI-coded flight game",
      "url": "https://levels.io/fly-pieter-com-vibecoded-flight-simulator/",
      "type": "self-reported",
      "publishedAt": "2025-02-22",
      "revenue": "$1M ARR (launch run-rate, self-reported)",
      "verifiedRevenue": false,
      "finding": "Tác giả tự công bố $1M ARR sau 17 ngày; doanh thu quy năm, không phải tiền đã nhận hoặc lợi nhuận.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s17",
      "title": "Pieter Levels: all projects",
      "url": "https://levels.io/projects",
      "type": "self-reported",
      "updatedAt": "2026-11-17",
      "verifiedRevenue": false,
      "finding": "Chính tác giả xếp fly.pieter.com vào nhóm kiếm tiền được nhưng không bền vững.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s18",
      "title": "AI sci-fi series YPP reapplication",
      "url": "https://www.reddit.com/r/aitubers/comments/1ulq33c/reapplying_for_youtube_monetization_does_my_ai/",
      "type": "community-anecdote",
      "publishedAt": "2026-07-02",
      "verifiedRevenue": false,
      "finding": "Creator tự kể mất monetization rồi reapply thành công; không xác minh revenue, không suy ra tỉ lệ thành công chung.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s19",
      "title": "Sora Shorts inauthentic-content demonetization",
      "url": "https://www.reddit.com/r/YouTubeCreators/comments/1st56a0/ai_slop_second_channel_got_demonetized_for/",
      "type": "community-anecdote",
      "publishedAt": "2026-04-23",
      "verifiedRevenue": false,
      "finding": "Creator tự kể kênh Sora từng viral/monetized rồi mất monetization; không xác nhận độc lập.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s20",
      "title": "itch.io payments",
      "url": "https://itch.io/docs/creators/payments",
      "type": "official",
      "finding": "Open revenue share 0–100%, ví dụ mặc định 10%, thêm phí payment processor.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s21",
      "title": "Roblox DevEx",
      "url": "https://create.roblox.com/docs/production/monetization/developer-exchange",
      "type": "official",
      "finding": "Mức chuẩn $0.0038 mỗi Earned Robux, tối thiểu 30.000, từ 13 tuổi, cần xác minh email, thuế và thanh toán. Payout không bảo đảm chỉ vì có balance.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s22",
      "title": "Steam Direct Fee",
      "url": "https://partner.steamgames.com/doc/gettingstarted/appfee",
      "type": "official",
      "finding": "$100 mỗi app; được hoàn khi doanh thu gộp điều chỉnh đạt $1.000; vẫn phải trả trước.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s23",
      "title": "Apple Developer membership",
      "url": "https://developer.apple.com/programs/whats-included/",
      "type": "official",
      "finding": "US$99 mỗi năm hoặc giá nội tệ khả dụng.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s24",
      "title": "Google Play Console setup",
      "url": "https://support.google.com/googleplay/android-developer/answer/6112435",
      "type": "official",
      "finding": "Phí đăng ký US$25 một lần; không phải miễn phí phát hành Play.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s25",
      "title": "Steam Content Survey",
      "url": "https://partner.steamgames.com/doc/gettingstarted/contentsurvey",
      "type": "official",
      "finding": "Khai báo AI player-consumed content;live-generated cần guardrails;AI coding efficiency không phải trọng tâm.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s26",
      "title": "Gemini CLI authentication",
      "url": "https://geminicli.com/docs/get-started/authentication/",
      "type": "official",
      "finding": "GoogleAIPro dùng Googlelogin chính thức cho GeminiCLI; không cần lách cookie.",
      "checkedAt": "2026-11-19"
    },
    {
      "id": "video-s27",
      "title": "Google forum: consumer subscription and third-party API",
      "url": "https://discuss.ai.google.dev/t/question-official-way-for-a-third-party-desktop-app-to-use-a-users-google-ai-pro-ultra-subscription-with-gemini/199349",
      "type": "official-support-forum",
      "publishedAt": "2026-11-16",
      "finding": "Không có luồng official cho thirdparty app gọi GeminiAPI bằng quota consumerGoogleAIPro/Ultra.",
      "checkedAt": "2026-11-19"
    }
  ],
  "opportunities": [
    {
      "id": "csv-utility",
      "title": "Browser utility: kiểm tra CSV và xuất báo cáo ML",
      "category": "Web apps",
      "summary": "Xử lý CSV cục bộ, kiểm tra schema, giá trị thiếu và nhóm dữ liệu, xuất báo cáo HTML có thể tái lập. Chưa xác minh có người mua trong ngách này.",
      "role": "Ưu tiên kiểm chứng; chỉ thử subscription khi nhu cầu thực sự lặp lại.",
      "customers": "Giả thuyết: nhóm ML, trợ lý nghiên cứu hoặc freelancer cần audit và report nhiều lần. Người học có thể chỉ muốn miễn phí.",
      "initialBudget": "US$0 bổ sung trong quota; đã có máy, Internet và Claude.",
      "operatingBudget": "US$0 cho bản static không có AI backend; thanh toán có phí theo giao dịch.",
      "firstProduct": "7–14 ngày (ước tính).",
      "weeklyHours": "2–4 giờ sau khi ổn định (ước tính).",
      "marketing": "README demo, tài liệu giải quyết đúng truy vấn và cộng đồng cho phép giới thiệu; vẫn cần phân phối.",
      "customerContact": "Thử nghiệm tự nguyện, phản hồi và hỗ trợ có giới hạn.",
      "automatable": [
        "Parse CSV",
        "Kiểm tra bằng quy tắc quyết định",
        "Biểu đồ và xuất report",
        "Giao tài sản số"
      ],
      "humanRequired": [
        "Xác minh nhu cầu trả tiền",
        "Kiểm tra metric và trường hợp biên",
        "Review quyền dữ liệu",
        "Phân phối và hỗ trợ"
      ],
      "chatgptWorkflow": [
        "Soạn spec và acceptance criteria",
        "Viết parser, UI và tests",
        "Soạn README và FAQ",
        "Phân tích phản hồi đã ẩn danh"
      ],
      "revenueModel": "Miễn phí phần cơ bản; bán bản offline/pro bundle; chỉ thêm annual updates hoặc team nếu có nhu cầu lặp lại.",
      "risks": [
        "Claude hoặc thư viện miễn phí thay thế",
        "Scope schema tăng vô hạn",
        "Dữ liệu nhạy cảm",
        "Người học ít muốn trả tiền"
      ],
      "competitors": "DIY với Python, Pandas và ChatGPT; chưa có market sizing cho ngách đề xuất.",
      "evidenceIds": [
        "S03",
        "S05",
        "S07"
      ],
      "stopRule": "Sau 10 cuộc trao đổi đúng phân khúc không thấy nhu cầu trả tiền hoặc dùng lặp: đổi ngách trước khi thêm tính năng.",
      "fitRationale": "Khớp chuyên môn ML và data evaluation; không cần GPU/API; chất lượng đo được. Khác biệt cần nằm ở UX, độ tin cậy và báo cáo.",
      "scores": {
        "initialCost": 5,
        "maintenanceCost": 5,
        "automation": 4,
        "chatgptFit": 5,
        "mvpSpeed": 4,
        "lowOps": 4,
        "lowMarketing": 3,
        "riskControl": 3,
        "scalability": 4,
        "revenuePotential": 3,
        "recurrence": 3,
        "skillFit": 5
      },
      "score": 80.0,
      "scoreType": "researcher-decision-model-not-success-probability",
      "checkedAt": "2026-11-19",
      "reportedRevenue": null,
      "status": "Research"
    },
    {
      "id": "ml-toolkit",
      "title": "Toolkit, CLI và template theo workflow ML",
      "category": "Digital products",
      "summary": "Gói notebook/CLI kiểm tra CSV, mẫu báo cáo, tests, hướng dẫn tiếng Việt và dữ liệu mẫu tổng hợp. Không bán prompt pack chung.",
      "role": "Hướng kiểm chứng nhanh gần US$0.",
      "customers": "Giả thuyết: người làm dữ liệu và báo cáo muốn tiết kiệm thời gian thiết lập.",
      "initialBudget": "US$0 bổ sung.",
      "operatingBudget": "Không bắt buộc phí hosting; có phí giao dịch và điều kiện payout.",
      "firstProduct": "3–7 ngày (ước tính).",
      "weeklyHours": "2–4 giờ (ước tính).",
      "marketing": "Offer rõ, sample miễn phí và kênh cộng đồng phù hợp; không tự có traffic.",
      "customerContact": "Vẫn cần trả lời FAQ, hoàn tiền và sửa lỗi.",
      "automatable": [
        "Đóng gói",
        "Chạy tests",
        "Giao file",
        "Tạo báo cáo"
      ],
      "humanRequired": [
        "Kiểm tra đầu ra",
        "Xác minh license",
        "Chọn người mua cụ thể",
        "Hỗ trợ và hoàn tiền"
      ],
      "chatgptWorkflow": [
        "Viết bản nháp code và tests",
        "README",
        "Kịch bản demo",
        "FAQ"
      ],
      "revenueModel": "Giá thử US$9–19 là giả thuyết; giao file một lần; bán major update nếu có giá trị.",
      "risks": [
        "Sao chép",
        "Giải pháp miễn phí",
        "Dependency lỗi thời",
        "Offer chưa có giao dịch"
      ],
      "competitors": "Starter kits và repository mở; tránh ngách generic.",
      "evidenceIds": [
        "S04",
        "S08",
        "S09",
        "S10"
      ],
      "stopRule": "Chỉ có lượt tải miễn phí hoặc star mà không có willingness to pay: sửa offer/ngách; không ghi lượt tải thành doanh thu.",
      "fitRationale": "Có thể dùng Claude cùng chuyên môn sẵn có để sản xuất; tái sử dụng code và tự giao hàng, nhưng doanh thu lặp lại thấp.",
      "scores": {
        "initialCost": 5,
        "maintenanceCost": 5,
        "automation": 4,
        "chatgptFit": 5,
        "mvpSpeed": 5,
        "lowOps": 4,
        "lowMarketing": 3,
        "riskControl": 3,
        "scalability": 4,
        "revenuePotential": 2,
        "recurrence": 2,
        "skillFit": 5
      },
      "score": 79.2,
      "scoreType": "researcher-decision-model-not-success-probability",
      "checkedAt": "2026-11-19",
      "reportedRevenue": null,
      "status": "Research"
    },
    {
      "id": "developer-api",
      "title": "Open-core developer tool và hosted API",
      "category": "Developer tools",
      "summary": "Nâng utility có người trả tiền thành SDK/CLI mở và dịch vụ batch/team trả phí. Không xây hạ tầng trước khi xác minh nhu cầu.",
      "role": "Hướng mở rộng dài hạn có điều kiện.",
      "customers": "Developer/team có nhu cầu batch và workflow lặp lại đã được xác minh.",
      "initialBudget": "Demo static US$0; pilot API dùng quota, không chi hạ tầng trước validation.",
      "operatingBudget": "Compute, storage, email và chống lạm dụng tăng theo sử dụng; không miễn phí vô hạn.",
      "firstProduct": "4–8 tuần (ước tính).",
      "weeklyHours": "4–8 giờ hoặc hơn (ước tính).",
      "marketing": "Docs, SDK, tích hợp và case study; B2B cần niềm tin.",
      "customerContact": "Onboarding, sự cố, billing và bảo mật.",
      "automatable": [
        "API và jobs",
        "Fulfillment thanh toán",
        "Docs và tests"
      ],
      "humanRequired": [
        "Uptime",
        "Chống lạm dụng",
        "Bảo mật",
        "SLA và hỗ trợ"
      ],
      "chatgptWorkflow": [
        "SDK",
        "Tests",
        "Docs",
        "Migrations"
      ],
      "revenueModel": "Subscription, theo mức sử dụng hoặc team license.",
      "risks": [
        "Chi phí hạ tầng",
        "SLA",
        "Dữ liệu riêng tư",
        "Khối lượng hỗ trợ tăng"
      ],
      "competitors": "Các API chuyên ngách sẵn có; cần giải quyết một công việc cụ thể.",
      "evidenceIds": [
        "S05",
        "S06",
        "S11"
      ],
      "stopRule": "Chưa có ít nhất hai khách dùng lặp lại và cam kết trả tiền: giữ bản static/toolkit.",
      "fitRationale": "Mở rộng và recurring tốt hơn nhưng chi phí, độ tin cậy và vận hành khiến mô hình này không phù hợp để bắt đầu từ US$0.",
      "scores": {
        "initialCost": 4,
        "maintenanceCost": 3,
        "automation": 4,
        "chatgptFit": 4,
        "mvpSpeed": 2,
        "lowOps": 2,
        "lowMarketing": 2,
        "riskControl": 2,
        "scalability": 5,
        "revenuePotential": 4,
        "recurrence": 5,
        "skillFit": 5
      },
      "score": 66.8,
      "scoreType": "researcher-decision-model-not-success-probability",
      "checkedAt": "2026-11-19",
      "reportedRevenue": null,
      "status": "Research"
    },
    {
      "id": "education-affiliate",
      "title": "Tài nguyên học tập, research product và affiliate",
      "category": "Other",
      "summary": "Benchmark hoặc hướng dẫn có thử nghiệm; bán bản chuyên sâu; công bố affiliate nếu chương trình cho phép.",
      "role": "Chỉ thử nếu muốn làm nội dung đều đặn.",
      "customers": "Người học và developer có vấn đề cụ thể.",
      "initialBudget": "US$0 bổ sung.",
      "operatingBudget": "Thời gian cập nhật, kiểm chứng và phí nền tảng khi bán.",
      "firstProduct": "2–4 tuần (ước tính).",
      "weeklyHours": "4–8 giờ (ước tính).",
      "marketing": "Traffic và niềm tin là hạn chế chính; không phù hợp nếu tránh đăng bài.",
      "customerContact": "Phản hồi và cập nhật.",
      "automatable": [
        "Bản nháp",
        "Code benchmark",
        "Định dạng"
      ],
      "humanRequired": [
        "Thử công cụ",
        "Xác minh thông tin",
        "Công bố liên kết",
        "Phân phối"
      ],
      "chatgptWorkflow": [
        "Outline",
        "Bản nháp",
        "Code",
        "Biên tập"
      ],
      "revenueModel": "Bán report/resource hoặc affiliate được cho phép.",
      "risks": [
        "Nội dung lỗi thời",
        "Chính sách SEO/nền tảng",
        "Giả trải nghiệm",
        "Traffic không mua"
      ],
      "competitors": "Tài liệu miễn phí và nội dung AI hàng loạt.",
      "evidenceIds": [
        "S07",
        "S08"
      ],
      "stopRule": "Không tiếp cận đúng người dùng sau thử nghiệm: đổi kênh trước khi tăng sản xuất.",
      "fitRationale": "Dễ sản xuất nhưng marketing nặng, khó khác biệt bằng AI đơn thuần.",
      "scores": {
        "initialCost": 5,
        "maintenanceCost": 5,
        "automation": 3,
        "chatgptFit": 4,
        "mvpSpeed": 3,
        "lowOps": 2,
        "lowMarketing": 1,
        "riskControl": 2,
        "scalability": 4,
        "revenuePotential": 2,
        "recurrence": 2,
        "skillFit": 3
      },
      "score": 60.0,
      "scoreType": "researcher-decision-model-not-success-probability",
      "checkedAt": "2026-11-19",
      "reportedRevenue": null,
      "status": "Research"
    },
    {
      "id": "automation-service",
      "title": "Dịch vụ automation với phạm vi cố định",
      "category": "Services",
      "summary": "CSV thành báo cáo, document automation hoặc pilot RAG trên dữ liệu khách cho phép, với acceptance criteria rõ.",
      "role": "Có thể thu tiền sớm; kém phù hợp mục tiêu ít tương tác khách.",
      "customers": "SME có workflow lặp lại và chủ dữ liệu đồng ý.",
      "initialBudget": "Pilot có thể US$0 về công cụ; không miễn phí giờ làm.",
      "operatingBudget": "Nếu cần inference: khách trả hoặc BYOK hợp lệ; không dùng Plus làm backend.",
      "firstProduct": "1–2 tuần cho một pilot (ước tính).",
      "weeklyHours": "Thường hơn 8 giờ tùy scope (ước tính).",
      "marketing": "Discovery, proposal, đàm phán và làm việc trực tiếp với khách.",
      "customerContact": "Cao: quyền dữ liệu, yêu cầu, review và sự cố.",
      "automatable": [
        "Script ETL",
        "Báo cáo",
        "Jobs theo lịch bằng quy tắc"
      ],
      "humanRequired": [
        "Discovery",
        "Acceptance",
        "Quyền truy cập dữ liệu",
        "Tích hợp",
        "Hỗ trợ"
      ],
      "chatgptWorkflow": [
        "Spec",
        "Code",
        "Tests",
        "Hướng dẫn"
      ],
      "revenueModel": "Phí dự án và bảo trì có phạm vi.",
      "risks": [
        "Scope creep",
        "ROI khó đo",
        "Dữ liệu riêng tư",
        "Phụ thuộc từng khách"
      ],
      "competitors": "Freelancers và integrators.",
      "evidenceIds": [
        "S06",
        "S12",
        "S13"
      ],
      "stopRule": "Không có acceptance criteria đo được hoặc khách đòi cam kết đầu ra vô hạn: không nhận scope đó.",
      "fitRationale": "Khớp kỹ năng nhưng đổi giờ lấy tiền. Không được công khai dữ liệu nội bộ CADIVI.",
      "scores": {
        "initialCost": 5,
        "maintenanceCost": 4,
        "automation": 2,
        "chatgptFit": 4,
        "mvpSpeed": 4,
        "lowOps": 1,
        "lowMarketing": 1,
        "riskControl": 3,
        "scalability": 2,
        "revenuePotential": 3,
        "recurrence": 4,
        "skillFit": 5
      },
      "score": 58.8,
      "scoreType": "researcher-decision-model-not-success-probability",
      "checkedAt": "2026-11-19",
      "reportedRevenue": null,
      "status": "Research"
    },
    {
      "id": "ai-finance-research",
      "title": "AI hỗ trợ nghiên cứu chứng khoán",
      "category": "Finance research",
      "summary": "Tóm tắt báo cáo gốc, tính ratio bằng code, kiểm tra giả thuyết và paper log. Không tự giao dịch hoặc hứa alpha.",
      "role": "Nghiên cứu; loại giao dịch vốn thật khỏi Top 3.",
      "customers": "Chưa xác lập offer tư vấn mua/bán; dùng cá nhân để nghiên cứu.",
      "initialBudget": "Nghiên cứu EDGAR có thể miễn phí; giao dịch thật cần vốn có rủi ro.",
      "operatingBudget": "Dữ liệu, license, phí và slippage có thể phá lợi thế.",
      "firstProduct": "Không ước tính thời gian tạo alpha tin cậy.",
      "weeklyHours": "Nghiên cứu và kiểm tra liên tục.",
      "marketing": "Không áp dụng nếu nghiên cứu cá nhân.",
      "customerContact": "Không kết nối tài khoản giao dịch.",
      "automatable": [
        "Tải báo cáo được phép",
        "Tính ratio",
        "Audit dữ liệu"
      ],
      "humanRequired": [
        "Xác minh nguồn",
        "Kiểm tra look-ahead và survivorship bias",
        "Benchmark, phí và slippage",
        "Review trước mọi quyết định"
      ],
      "chatgptWorkflow": [
        "Tóm tắt có trích dẫn",
        "Code phân tích",
        "Checklist kiểm chứng"
      ],
      "revenueModel": "Không dự báo lợi nhuận; chỉ xem công cụ dữ liệu khi quyền sử dụng rõ.",
      "risks": [
        "Mất vốn",
        "Overfitting",
        "Hallucination",
        "Look-ahead",
        "Backtest không thể giao dịch",
        "Thay đổi chế độ thị trường"
      ],
      "competitors": "Không đánh giá như cách kiếm tiền bảo đảm.",
      "evidenceIds": [
        "S14",
        "S15",
        "S16",
        "S17",
        "S18"
      ],
      "stopRule": "Không trading thật; không ghi backtest thành doanh thu thực tế.",
      "fitRationale": "Rủi ro vốn và khó xác minh không khớp mục tiêu ít vốn. Một paper nổi tiếng đã bị rút nhắc nhở phải kiểm chứng.",
      "scores": {
        "initialCost": 1,
        "maintenanceCost": 2,
        "automation": 2,
        "chatgptFit": 2,
        "mvpSpeed": 2,
        "lowOps": 2,
        "lowMarketing": 4,
        "riskControl": 1,
        "scalability": 2,
        "revenuePotential": 1,
        "recurrence": 1,
        "skillFit": 3
      },
      "score": 38.8,
      "scoreType": "researcher-decision-model-not-success-probability",
      "checkedAt": "2026-11-19",
      "reportedRevenue": null,
      "status": "Research"
    },
    {
      "id": "html5-game-template",
      "title": "HTML5 game/source template cho một ngách giáo dục",
      "category": "Games",
      "summary": "Demo offline mobile + bán source/license/PWYW; kiểm chứng người dùng trước multiplayer/server.",
      "scores": {
        "initialCost": 5,
        "maintenanceCost": 5,
        "automation": 3,
        "chatgptFit": 5,
        "mvpSpeed": 3,
        "lowOps": 3,
        "lowMarketing": 1,
        "riskControl": 2,
        "scalability": 4,
        "revenuePotential": 2,
        "recurrence": 2,
        "skillFit": 4
      },
      "initialBudget": "0đ nếu dùng máy/host có sẵn và itch.io; estimate, không tính công lao động",
      "operatingBudget": "Web/itch.io có thể 0đ phí cố định. Steam $100/app; Play $25 đăng ký một lần; Apple $99/năm. Roblox cần đạt DevEx. Chi phí backend tăng theo sử dụng.",
      "firstProduct": "7–14 ngày (giả định)",
      "weeklyHours": "2–4 giờ/tuần cho thử nghiệm nhỏ (giả định, cần đo thực tế)",
      "customers": "Giả thuyết: giáo viên/developer cần source/template giáo dục.",
      "marketing": "Vẫn cần audience, phân phối và phản hồi. Không tự có traffic.",
      "customerContact": "Playtest, bugfix, hoàn tiền và hỗ trợ giấy phép.",
      "automatable": [
        "Core-loop ideas",
        "JS/TS module implementation",
        "Inline SVG and sound synthesis",
        "Unit tests and README",
        "Store copy"
      ],
      "chatgptWorkflow": [
        "Core-loop ideas",
        "JS/TS module implementation",
        "Inline SVG and sound synthesis",
        "Unit tests and README",
        "Store copy"
      ],
      "humanRequired": [
        "Playtest và cân bằng",
        "Kiểm tra quyền asset/license",
        "Tìm người thử đúng nhóm",
        "Phát hành, hỗ trợ lỗi"
      ],
      "revenueModel": "Source/template sale; Pay-what-you-want; Assets; License cho giáo viên/developer",
      "risks": [
        "Distribution thiếu",
        "Dễ bị sao chép",
        "Gameplay không giữ người",
        "Support/license overhead"
      ],
      "competitors": "Nhiều sản phẩm miễn phí và nội dung AI dễ thay thế.",
      "evidenceIds": [
        "video-s16",
        "video-s17",
        "video-s20",
        "video-s25"
      ],
      "stopRule": "14 ngày, 20 giờ làm, 0đ thêm. Tiếp tục khi có ít nhất 5 người thử đúng nhóm, 2 yêu cầu dùng lại hoặc góp ý hữu ích và 1 bằng chứng sẵn sàng trả tiền. Đây là ngưỡng tự đặt cho thử nghiệm, không phải chuẩn thị trường.",
      "fitRationale": "Phù hợp thử nghiệm nhỏ bằng Claude và code sẵn có; khâu biên tập, kiểm thử và phân phối vẫn cần con người."
    },
    {
      "id": "original-ai-video",
      "title": "Video giải thích AI kỹ thuật có demo gốc",
      "category": "Video",
      "summary": "Claude hỗ trợ kịch bản/code, footage demo thật; dùng video phân phối sản phẩm và CV trước khi phụ thuộc ads.",
      "scores": {
        "initialCost": 5,
        "maintenanceCost": 4,
        "automation": 2,
        "chatgptFit": 4,
        "mvpSpeed": 3,
        "lowOps": 1,
        "lowMarketing": 1,
        "riskControl": 2,
        "scalability": 4,
        "revenuePotential": 2,
        "recurrence": 2,
        "skillFit": 3
      },
      "initialBudget": "0đ thêm với công cụ và máy hiện có; dựng video trên máy; không hứa tạo video AI không giới hạn",
      "operatingBudget": "FFmpeg/MoviePy/Whisper chạy máy sẵn có; asset/voice cần giấy phép. MoneyPrinterTurbo/ShortGPT có provider và dependencies riêng; Plus không bao API.",
      "firstProduct": "7–14 ngày (giả định)",
      "weeklyHours": "4–8 giờ/video giải thích ngắn (giả định, cần ghi lại thực tế)",
      "customers": "Người học AI/IT cần demo kỹ thuật nguyên bản.",
      "marketing": "Vẫn cần audience, phân phối và phản hồi. Không tự có traffic.",
      "customerContact": "Phản hồi người xem, kiểm tra thông tin và chính sách.",
      "automatable": [
        "Research outline",
        "Script draft",
        "Demo code",
        "Caption and metadata"
      ],
      "chatgptWorkflow": [
        "Research outline",
        "Script draft",
        "Demo code",
        "Caption and metadata"
      ],
      "humanRequired": [
        "Fact-check",
        "Demo recording",
        "Biên tập voice và pacing",
        "Asset rights",
        "Final review/upload"
      ],
      "revenueModel": "Product traffic; Later YPP ads if eligible; Sponsorship sau audience",
      "risks": [
        "YPP review",
        "Copyright",
        "Repetitive-content policy",
        "Audience/distribution",
        "Compute/time"
      ],
      "competitors": "Nhiều sản phẩm miễn phí và nội dung AI dễ thay thế.",
      "evidenceIds": [
        "video-s1",
        "video-s2",
        "video-s3",
        "video-s4",
        "video-s5",
        "video-s6",
        "video-s7",
        "video-s18",
        "video-s19"
      ],
      "stopRule": "3 video trong 14 ngày, tổng 12–18 giờ, 0đ thêm. Đo tỉ lệ giữ người xem, bình luận có chất lượng, lượt bấm demo và số giờ mỗi video; không dự báo thu nhập quảng cáo.",
      "fitRationale": "Phù hợp thử nghiệm nhỏ bằng Claude và code sẵn có; khâu biên tập, kiểm thử và phân phối vẫn cần con người."
    }
  ],
  "recommendedSequence": [
    "ml-toolkit",
    "csv-utility",
    "developer-api"
  ],
  "experiment": {
    "title": "MVP CSV Audit trong 14 ngày",
    "status": "Proposed",
    "startedAt": null,
    "hoursBudget": 20,
    "cashBudgetUSD": 0,
    "actualHours": 0,
    "actualCost": 0,
    "actualRevenue": 0,
    "note": "Các số thực tế khởi đầu 0 nghĩa chưa thực hiện, không phải kết quả thử nghiệm.",
    "steps": [
      "Thu thập 10 nhu cầu công khai có URL.",
      "Mời 5 người thử tự nguyện; không thu dữ liệu nhạy cảm.",
      "Xây 5 kiểm tra bằng quy tắc, xuất report và tests.",
      "Chỉ mở checkout thật sau khi xác nhận eligibility/KYC; US$9–19 là giá thử giả thuyết.",
      "Tổng kết receipts, giờ làm và quyết định."
    ],
    "continueRule": "Ít nhất 5 người đúng phân khúc thử, 3 người hoàn thành và xác nhận hữu ích, 2 giao dịch thật hoặc cam kết trả tiền rõ, cùng 2 người muốn dùng lại. Cam kết chưa phải doanh thu.",
    "stopRule": "Sau 10 cuộc trao đổi phù hợp không ai cần dùng lặp hoặc trả tiền: đổi ngách trước khi thêm tính năng."
  }
};
export const initialSources=[
  {
    "id": "openai",
    "title": "OpenAI News",
    "url": "https://openai.com/news/rss.xml",
    "type": "rss",
    "category": "LLM & Agents",
    "primary": true,
    "enabled": true
  },
  {
    "id": "hf",
    "title": "Hugging Face",
    "url": "https://huggingface.co/blog/feed.xml",
    "type": "rss",
    "category": "AI / ML",
    "primary": true,
    "enabled": true
  },
  {
    "id": "github",
    "title": "GitHub Changelog",
    "url": "https://github.blog/changelog/feed/",
    "type": "rss",
    "category": "Software",
    "primary": true,
    "enabled": true
  },
  {
    "id": "google",
    "title": "Google Research",
    "url": "https://research.google/blog/rss/",
    "type": "rss",
    "category": "Research",
    "primary": true,
    "enabled": true
  },
  {
    "id": "msr",
    "title": "Microsoft Research",
    "url": "https://www.microsoft.com/en-us/research/feed/",
    "type": "rss",
    "category": "Research",
    "primary": true,
    "enabled": true
  },
  {
    "id": "arxiv",
    "title": "arXiv cs.AI",
    "url": "https://export.arxiv.org/rss/cs.AI",
    "type": "rss",
    "category": "Research",
    "primary": true,
    "enabled": true
  },
  {
    "id": "cloudflare",
    "title": "Cloudflare Blog",
    "url": "https://blog.cloudflare.com/rss/",
    "type": "rss",
    "category": "Software",
    "primary": true,
    "enabled": true
  },
  {
    "id": "hn",
    "title": "Hacker News",
    "url": "https://news.ycombinator.com/",
    "type": "hn",
    "category": "Software",
    "primary": false,
    "enabled": true
  },
  {
    "id": "dev",
    "title": "DEV AI",
    "url": "https://dev.to/api/articles?tag=ai",
    "type": "devto",
    "category": "AI / ML",
    "primary": false,
    "enabled": true
  },
  {
    "id": "anthropic",
    "title": "Anthropic",
    "url": "https://www.anthropic.com/news",
    "type": "manual",
    "category": "LLM & Agents",
    "primary": false,
    "enabled": true
  },
  {
    "id": "deepmind",
    "title": "Google DeepMind",
    "url": "https://deepmind.google/blog/",
    "type": "manual",
    "category": "Research",
    "primary": false,
    "enabled": true
  },
  {
    "id": "trending",
    "title": "GitHub Trending",
    "url": "https://github.com/trending",
    "type": "manual",
    "category": "Software",
    "primary": false,
    "enabled": true
  }
];
export const categories=['Tất cả','LLM & Agents','AI / ML','Vision & Edge','Research','Software','Industry'];
export const opportunities=research.opportunities.map(o=>({...o,score:scoreOpportunity(o.scores)})).sort((a,b)=>b.score-a.score).map((o,i)=>({...o,rank:i+1}));
export const promptTemplates = [
  {id:'news',label:'Tổng hợp tin AI quan trọng',text:'Hãy đóng vai AI research analyst. Tổng hợp các diễn biến AI/ML, LLM, AI Agents, coding tools và open-source quan trọng trong 7 ngày gần nhất. Sử dụng web để kiểm chứng; với mỗi tin ghi rõ ngày, nguồn gốc, tác động đối với sinh viên IT chuyên AI, cơ hội thực hành và link nguồn. Phân biệt thông tin đã xác minh và nhận định. Ưu tiên tối đa 8 tin có ích, không quảng cáo.'},
  {id:'opportunities',label:'Tìm cơ hội thu nhập ít vận hành',text:'Hãy tìm các cách tạo thu nhập từ kỹ năng IT/AI với ngân sách ban đầu 0đ, ưu tiên sản phẩm số hoặc web tool hoạt động ít phải bảo trì. Nghiên cứu thảo luận Reddit, Facebook công khai, Threads, YouTube cùng tài liệu chính thống. Với mỗi ý tưởng đánh giá nhu cầu thực, bằng chứng trả tiền, phân phối, rủi ro và số giờ vận hành hàng tuần; không hứa hẹn thu nhập. Chọn một thí nghiệm 7 ngày khả thi nhất.'},
  {id:'validate',label:'Thẩm định ý tưởng trước khi làm',text:'Tôi có một ý tưởng micro-tool/sản phẩm số. Hãy đóng vai PM và indie hacker. Xác định khách hàng, vấn đề phải trả tiền mới giải quyết được, đối thủ miễn phí, giá trị khác biệt, kênh phân phối không cần quảng cáo, thí nghiệm 7 ngày không cần code nhiều và tiêu chí dừng. Phản biện các giả định chưa được kiểm chứng.'},
  {id:'build',label:'Lập kế hoạch xây công cụ',text:'Hãy đóng vai senior full-stack engineer. Giúp tôi thiết kế và tạo một web utility nhỏ gọn dùng HTML/CSS/JS hoặc framework tối thiểu, có thể deploy miễn phí trên Cloudflare Pages; ưu tiên hữu dụng hơn phức tạp. Cung cấp acceptance tests, cấu trúc project, hướng dẫn triển khai và cách kiểm thử chức năng trước khi public.'},
  {id:'stock',label:'Phân tích cổ phiếu — không dự đoán chắc chắn',text:'Giúp tôi nghiên cứu doanh nghiệp/cổ phiếu dựa trên báo cáo tài chính và dữ liệu thị trường cập nhật từ nguồn đáng tin cậy. Không tự tạo giá, tin hoặc khuyến nghị mua/bán chắc chắn. Phân tích doanh thu, biên lợi nhuận, dòng tiền, nợ, định giá tương đối, rủi ro và kịch bản tăng/giảm. Nêu ngày dữ liệu, giả định và các yếu tố có thể làm phân tích sai. Đây là nghiên cứu, không phải lệnh giao dịch.'}
];
