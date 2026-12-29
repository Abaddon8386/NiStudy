# Nhật ký thay đổi — NiStudy

Tài liệu này ghi các mốc phiên bản của NiStudy. Trước 07/12/2026 sản phẩm có tên làm việc là Nihongo. Các bản 0.x là trước ngày ra mắt; bản 1.0 dành cho ra mắt ở giai đoạn 7 của `docs/00-plan.md`. Mỗi mốc ứng với một thẻ (tag) đặt ở commit cuối của mốc.

Lưu ý quan trọng: từ mốc 0.10 (08/12/2026), toàn bộ nội dung học N5–N4 đã chuyển sang trạng thái đã duyệt: kana 208, kanji 245, từ vựng 1297 (N5 668, N4 629), ngữ pháp 141 điểm (N5 69, N4 72), 40 bài đọc, 40 bài nghe, 30 kịch bản kaiwa. Mỗi mục ghi "duyệt theo ủy quyền tác giả 07/12/2026, chưa người bản ngữ soát": tác giả ủy quyền cho quy trình soát (nhiều lượt rà soát độc lập, rồi người điều phối soát lại và sửa). Chưa có người bản ngữ soát, nên nội dung vẫn có thể sai. Các mốc 0.1–0.9 vẫn là bản nháp.

Mã trong ngoặc là mã commit ngắn. Nguồn: lịch sử commit và nhật ký làm việc của dự án.

---

## [Chưa phát hành]

### Thêm
- Câu điền từ (trắc nghiệm, thi thử) dùng bộ 3 từ nhiễu soạn sẵn theo từng câu ví dụ, đã rà để chỉ một đáp án đúng: N5 256 câu, N4 285 câu; câu mơ hồ (N5 271, N4 174) không dùng làm câu điền từ. Thiếu bộ hoặc mất mạng thì chọn nhiễu ngẫu nhiên như cũ (19847a5, d3df503, b863cb1). Duyệt theo ủy quyền, chưa người bản ngữ soát.
- Lệnh `data:ruby-audit`: đối chiếu cách đọc furigana trong nội dung tự soạn với JMdict và KANJIDIC2 (kể cả biến âm, số đếm); báo cáo ghi ngoài repo. Lần chạy 08/12/2026: 3378 cụm, không có cách đọc sai rõ ràng.
- Màn "Hôm nay ôn" trước phiên ôn: số thẻ đến hạn và thẻ mới, chia theo loại, vài thẻ mẫu không lộ đáp án, thời gian ước tính; màn hết thẻ gợi ý Đọc, Nghe, Kiểm tra (cea49dc).
- Chọn giọng đọc: giọng tiếng Nhật có trên thiết bị, 5 kiểu giọng (Tự nhiên, Trẻ con, Dễ thương, Trầm, Chậm rõ, chỉnh cao độ và tốc độ), mỗi nhân vật một giọng ở bài nghe và kaiwa; tùy chọn chỉ lưu trên thiết bị (2c3252b).
- Giọng nhân vật VOICEVOX (839c8da):
  - Âm thanh dựng sẵn cho 40 bài nghe và 30 kịch bản kaiwa, 3 dàn giọng (A: 春日部つむぎ + 玄野武宏, mặc định; B: ずんだもん + 青山龍星; C: 冥鳴ひまり + 四国めたん) hoặc giọng của máy.
  - Ghi nguồn "VOICEVOX:<tên>" dưới trình phát và trên `/nguon-du-lieu`.
  - File lỗi hoặc mất mạng thì đọc bằng giọng máy; service worker không lưu sẵn các file này.
  - Lệnh `audio:build` dựng lại câu đã đổi (cần VOICEVOX engine chạy trên máy).
- Production chạy trên project Supabase riêng (`nihongo-prod`), tách khỏi dev: đủ migration, nội dung N5–N4, SMTP riêng qua Gmail, mẫu email tiếng Việt. Đăng nhập Google bật trên production.
- Luyện từ `/luyen-tu`: Ghép thẻ (6 cặp) và Phản xạ (60 giây, có Tạm dừng/Chơi tiếp, tự dừng khi tab ẩn); kỷ lục lưu trên thiết bị (cdcd173, f066152).
- Ôn lỗi sai `/on-loi-sai`: gom câu sai từ trắc nghiệm, ngữ pháp, thi thử; gỡ khi đúng 2 lần; trả lời xong hiện câu đã điền từ đúng (cdcd173, 0f8c4eb).
- Lưu từ: nút ★ ở mặt sau thẻ, trang `/da-luu` có lọc, phát âm, câu ví dụ (cfae53e, bc8ad00).
- Chạm từ tra nghĩa: chạm cụm furigana ở bài đọc và bài nghe để xem cách đọc, nghĩa, Hán Việt, âm On/Kun, câu ví dụ, "Từ có chữ này" (kể cả từ có kanji sau okurigana); lưu từ ngay trong bảng tra (3419511, 67feecd, 07aa4c7, ca9267f).
- Thống kê `/thong-ke`: mức sẵn sàng N5/N4 theo kanji, từ vựng, ngữ pháp; lịch ôn 12 tuần; thẻ hay quên; lịch sử trắc nghiệm và thi thử.
- Lộ trình theo bài `/lo-trinh`: mỗi cấp chia thành các bài, có "Luyện bài này"; thẻ "Tiếp tục lộ trình" ở trang chính (8eaf88f, 018c2ef). Thanh bên máy tính thêm "Lộ trình" và "Tất cả bài học".
- Gợi ý theo tầng khi ôn (nút "Gợi ý" hoặc phím H), không đổi điểm chấm (8d21f26).
- Câu ví dụ có furigana cho cả 1297 từ vựng N5–N4, hiện ở mặt sau thẻ, bảng tra và trang Đã lưu; đã duyệt theo ủy quyền tác giả 20/12/2026, chưa người bản ngữ soát (96528ec, f5c1d0b). Trắc nghiệm chế độ Đọc có thêm dạng điền từ vào câu (74c2acf); thi thử phần từ vựng có thêm câu ngữ cảnh (868b276).
- Đề nghị chuyển cấp N5 → N4 khi đã học hết thẻ mới, ở màn "Hôm nay ôn", màn hết thẻ và tổng kết (108336a, 8d9f6a7).
- Màn "Quay lại sau khi nghỉ" và gợi ý "Ôn 30 thẻ trước" khi có từ 60 thẻ đến hạn; mốc chuỗi 3/7/14/30/50/100/200/365 ngày (cdcd173).
- "Luyện 10 câu phần yếu" trên phiếu điểm thi thử (cdcd173).
- Đường đi hôm nay đánh dấu xong các trạm Kiểm tra nhanh, Luyện đọc, Luyện nghe, Ngữ pháp, Nói, Kaiwa theo ngày (3950a7c, 226eded).
- Nhãn thiếu giọng tiếng Nhật ở các màn có phát âm, dẫn tới Cài đặt (676530a, e48ec08).
- Trang chính sách riêng tư nêu thêm các dữ liệu lưu trên thiết bị: lỗi sai, từ đã lưu, kỷ lục luyện từ, mốc chuỗi, dấu kỹ năng trong ngày.
- Bấm "Quên" làm tổng số thẻ của phiên tăng thì hiện nhãn ngắn "+1 · Thẻ này sẽ quay lại cuối phiên" và báo cho trình đọc màn hình (564fb1b).

### Thay đổi
- Giao diện trong app v3 (383fcd0): bầu trời đổi theo giờ (đêm thay cho chế độ tối), "đường đi hôm nay" trên trang chính, nút lún, màn ăn mừng (pháo hoa, trời sao, dấu triện) sau phiên ôn và trắc nghiệm, màu riêng cho từng kỹ năng, sơ đồ mẫu câu ngữ pháp, dấu 合格 ở kết quả thi thử.
- Thanh bên (a4ba4f1):
  - Khối logo có chuỗi ngày học và XP hôm nay; số thẻ đến hạn ở mục Ôn tập (cả thanh đáy điện thoại); vòng tiến độ thẻ mới ở Hôm nay; nhóm "Hằng ngày" và "Kỹ năng".
  - Tab cấp N5/N4 dạng con dấu dùng chung cho Ngữ pháp, Đọc, Nghe, Nói, Kaiwa; đầu trang ghi "N5 · x/y bài".
- Màn vào trắc nghiệm, màn "chưa đủ thẻ" và Luyện tập ngữ pháp làm lại theo v3; vệt mờ chuyển màu trên tranh thu gọn (b2933a7, 0104cd6, 6a268b7).
- Phiếu điểm thi thử gọn hơn ở điện thoại (026b44e). Gợi ý chế độ Đọc của trắc nghiệm ghi đúng 3 dạng câu (83e82a4).
- Cài đặt lưu tuần tự từng ô; tab cấp có ARIA và phím mũi tên; đếm ngược ngày thi theo ngày lịch; chế độ tập trung ẩn thanh bên; tổng kết trắc nghiệm hiện đủ câu sai.
- Trang đăng nhập được lưu sẵn để mở khi mất mạng; đăng nhập báo lỗi mạng rõ ràng (2d6d7ba).
- Thi thử, kaiwa, ghi âm/shadowing lấy người dùng từ phiên đang giữ trong app, nên vẫn lưu đúng khi mất mạng và token hết hạn (6d08063, d0d0b76).
- XP ôn thẻ tính mỗi thẻ tối đa một lần trong một ngày học: bấm "Quên" rồi gặp lại thẻ trong cùng phiên không được cộng thêm. Tổng XP của tài khoản cũ giảm một lần khi cập nhật. Màn tổng kết phiên đếm XP theo số thẻ (197d05f, migration `20261225000001_xp_per_card_day.sql`).
- Trang bài đọc trên máy tính: nút Dịch và nút loa nằm ngay sau câu thay vì ở mép phải, hàng câu gọn hơn (82d0814).
- Câu "Bạn đã học hết nội dung N4 hiện có" chỉ còn ở màn hết thẻ, không lặp lại mỗi ngày ở màn "Hôm nay ôn" và tổng kết.

### Sửa
- Mất mạng khi token hết hạn: chỉ vào chế độ offline khi còn phiên đang làm mới; đăng xuất offline xóa dữ liệu và cookie phiên (d0d0b76).
- Thẻ đã gỡ khỏi nội dung không còn vào hàng ôn và không tính vào số thẻ đến hạn (de2991f, migration `20261214000001`; đã áp dev và prod).
- Furigana tách đúng cụm, không xuống dòng giữa cụm; âm kanji ひと(つ); thẻ ngữ pháp trong phiên ôn không còn hiện "N1 là N2" mà hiện "A là B" (4a329c4, ac28f48).
- Đường `/audio` không qua proxy, clip có Cache-Control 7 ngày (c82eebc).
- Hộp thoại chỉ đóng khi bấm ra ngoài hộp; ước tính thời gian ôn kẹp 10–60 giây mỗi thẻ (4a329c4).
- Hàng nút chấm điểm dính ở đáy trên điện thoại (d0d0b76).
- Các e2e chập chờn: chờ dấu đăng nhập, chờ font trước khi đo khoảng cách nhãn (1492167, 5479427).
- Trang chính để mở qua ranh giới ngày học (04:00) tự tải lại số liệu ngày mới (f944f05).
- Bấm "Ôn tiếp" khi bộ nhớ trên máy ghi chậm không còn mở lại phiên vừa xong và chấm thẻ cuối lần hai.

### Bảo mật
- Thẻ chưa published bị từ chối ở máy chủ khi gửi lượt ôn (de2991f).
- Đăng ký trên production dùng project Supabase riêng với service role riêng; service role chưa kiểm bằng thao tác xóa tài khoản thật.

---

## [0.10] - 2026-12-08

Đổi tên NiStudy, chuẩn bị beta, rà soát chất lượng và duyệt toàn bộ nội dung N5–N4.

### Thêm
- Bản nháp case study `docs/06-case-study.md` (bb1a442) và ảnh minh họa (b0bd518).
- Tài liệu chuẩn bị public: tag phiên bản, README, ghi nguồn font OFL trên `/nguon-du-lieu` (632c490, 9ba5ad3, e5a3278).
- Bộ chuẩn bị beta `docs/07-beta.md` và ghi chú "Bản thử" trên trang chính, người thử có thể ẩn (e6dccf1). Mẫu issue góp ý tự gắn nhãn `beta` (96dadc3).
- Mẫu email xác nhận và đặt lại mật khẩu `supabase/templates/`, so sánh SMTP ở `docs/08-email.md` (f02c9e7).
- Dependabot và checklist bảo mật GitHub `docs/09-github-security.md` (53f201f).
- Hướng dẫn dựng Supabase production `docs/10-prod-setup.md`.
- CI chạy các SQL test trên Supabase CLI local, workflow `sql-tests.yml` (4c8050b, 0989974).
- Chữ ký đề cho thi thử: tải lại không phát lại nhầm đề cũ (1b8fdb4).
- Nội dung đã duyệt, gom theo nhóm (duyệt theo ủy quyền tác giả 07/12/2026, chưa người bản ngữ soát):
  - Kanji và từ vựng N5, kanji và từ vựng N4 (c755065, 765cf5d, c7dcbd3).
  - Ngữ pháp N5 và N4 (6f2e441, 68b684a).
  - Bài đọc, bài nghe, kịch bản kaiwa (855524a, 17a6184, a455167).
  - `data/build/` nay chứa toàn bộ nội dung, không còn bản nháp.
- Vercel Web Analytics không cookie, chỉ ở production, bỏ query/hash và bỏ các đường dẫn `/dev`, `/api`, `/auth/`. Chính sách riêng tư thêm mục thống kê, hiệu lực 06/12/2026 (2a9e540).
- Báo lỗi Sentry tùy chọn: chỉ bật khi có DSN, nạp SDK muộn sau khi trang tải, làm sạch URL/email/cookie trước khi gửi. Production chưa bật (ad15997).
- Trang lỗi chung, trang lỗi trong app (báo lượt ôn chưa gửi vẫn giữ), trang lỗi toàn cục và trang 404 tiếng Việt (1d6ec9a).
- Mẫu issue "Góp ý dùng thử" và link Góp ý ở Cài đặt, chân trang giới thiệu, trang pháp lý (a8c2d8d).

### Sửa
- Đổi tên hiển thị sang NiStudy, mô tả sản phẩm mới (a8c2d8d).
- Ghi chú "Bản thử" và điều khoản nay nói nội dung chưa được người bản ngữ soát, thay cho "đang soạn".
- Lượt ôn có `reviewed_at` ở tương lai bị kẹp về giờ máy chủ; outbox báo lượt bị từ chối; phiên ôn chờ outbox tối đa 3 giây (1b8fdb4, ab98fde). Chấm điểm, outbox và đăng xuất bền hơn (ab98fde).
- Rà soát giao diện: các chỉnh nhỏ về bố cục, nhãn, nút (3e81bc3, 39f3c75).
- Link trong email mở trang trung gian, chỉ xác nhận khi bấm nút, tránh trình quét link làm mất token (0a4cb22).
- Sửa nội dung trong quá trình duyệt:
  - Ghép nhầm JMdict: はし thành 箸, 明い thành 明るい, 終る thành 終わる, うかがう thành 伺う, もっとも thành 最も, và 9 từ okurigana cũ ở N4.
  - Thay lựa chọn nhiễu cũng đúng trong bài tập ngữ pháp (N5 7 chỗ, N4 32 chỗ).
  - Sửa cách đọc máy phát ở bài nghe n5/18 (何階 なんがい, 何泊 なんぱく); 4 tiêu đề bài nghe lộ đáp án.
  - 6 lựa chọn kaiwa "sai" thực ra chấp nhận được; bỏ 34 nhãn lỗi "(sai …)" trong bản dịch lựa chọn kaiwa vì lộ đáp án khi bật Dịch (197e77a).

### Bảo mật
- Header bảo mật cho production (1b8fdb4).
- Người dùng chỉ đọc được thẻ đã published; import gỡ thẻ bị rút khỏi bản build (d44a08f, migration `20261207000002`).
- Cập nhật `cross-spawn` 7.1.2 (ca07ee6), gộp cập nhật actions (f721026), ghim `zod`, `glob`, `minimatch` bằng `overrides` để đóng 7 cảnh báo Dependabot (ed6c326).

### Hạn chế của mốc
- Migration `20261207000001` (kẹp giờ ôn) và `20261207000002` (ẩn nội dung chưa published) chưa áp lên Supabase dev; tác giả tự áp.
- Chưa người bản ngữ soát nội dung; chưa cấu hình SMTP riêng; chưa có `nihongo-prod`.

---

## [0.9] - 2026-12-05

Công cụ cho người làm, thi thử JLPT, từ vựng N4 và đợt kiểm tra chất lượng giai đoạn 6.

### Thêm
- Nút "Đăng nhập nhanh (dev)": chỉ có khi chạy `pnpm dev`, route trả 404 ngoài môi trường phát triển (86fc57b).
- Trang duyệt nội dung `/dev/duyet`: 6 tab, sửa nghĩa tại chỗ, Ctrl+Enter để duyệt rồi sang mục kế; chỉ có khi `pnpm dev` (bab06db).
- Thi thử JLPT `/thi-thu` (FR-50): đề 40 phút, 4 phần, đề tạo theo seed, hết giờ tự nộp, lịch sử 10 lần lưu trên máy (a90d1d1).
- Từ vựng N4: 629 nghĩa tiếng Việt NHÁP (579c5b5). Sửa ghép nhầm cho 3 từ (真ん中, 嘘, 格好).
- Test tắt JavaScript cho các form đăng nhập/đăng ký và test kiểm cỡ chữ, vùng bấm trên 27 màn (`a11y-size.spec.ts`, fe8ce13).
- Báo cáo độ phủ mã unit: lệnh `test:coverage` (9a518dd).
- `docs/05-test-plan.md`: kế hoạch kiểm thử, ma trận yêu cầu, checklist kiểm trên điện thoại (7f40df6).

### Sửa
- Form xác thực không có `method`, nên gửi trước khi JS chạy sẽ đưa email và mật khẩu lên URL. Nay 6 form dùng `method="post"` (NFR-14, 7b76f43).
- Đăng xuất và xóa tài khoản chưa xóa dấu tiến độ kaiwa trên máy; nay đã xóa (NFR-16). `/chinh-sach-rieng-tu` nêu thêm 4 ý về dữ liệu lưu trên máy (d428d68).
- Đổi tài khoản ở tab khác: tab cũ vẫn hiện dữ liệu người trước nhưng ghi bằng phiên người mới. `AuthGuard` nay tải lại về `/`, `ReviewOutbox` kiểm người dùng trước mỗi lô gửi (f81e6d7).
- AuthGuard không bị đẩy nhầm sang `/dang-nhap` khi phiên hết hạn ở `/` (4b52f89).

### Hiệu năng
- Video nền chỉ còn MP4 H.264, mã hóa lại: media video 35 MB xuống 10,8 MB (2a29b56).
- Font Nhật chuyển khỏi root layout, Supabase client nạp khi cần (c08e5d0). FCP công khai local khoảng 2,2 s xuống khoảng 1,1 s.
- Noto Sans JP bản biến thiên: CSS font Nhật 132 KB xuống 66 KB gzip. Sửa hồi quy `:lang(ja)` hiện font hệ thống (93f9e61).
- AuthGuard dùng dấu `nihongo:onboarded:<userId>` để hiện nội dung sớm; hồ sơ và hàng đợi chạy song song (bb789ff).
- Màn đăng nhập/đăng ký: tiêu đề chỉ trồi bằng transform, không mờ dần từ opacity 0. LCP mobile production `/dang-nhap` 2669 ms xuống 2300 ms, `/dang-ky` 2661 xuống 2436 ms (7af0573).
- Điểm Lighthouse production 04/12/2026: Accessibility 100 mọi trang đã đo; Perf mobile 96–99, desktop 99–100.

### Kiểm thử
- Sửa e2e đăng nhập chập chờn bằng `loginAndWaitHome` (d6f0238) và test cảnh ghim của trang giới thiệu (113a752).
- Sửa lỗi tải khi chạy cả bộ: chặn service worker trong e2e, trừ vài spec cần dùng (f1585a3).
- Kết quả 04/12/2026: 420 unit đạt; e2e cả bộ 329 đạt, 2 bỏ qua, 0 đỏ; CI xanh.
- Đo NFR-03 (chấm thẻ): CPU chậm 4 lần, 176 lần chấm, thẻ kế hiện p50 khoảng 20 ms, tối đa 117 ms. Ngưỡng là 200 ms, chốt trong test plan.
- Rà soát đạt: NFR-07, NFR-08 (0 vi phạm), NFR-14, NFR-16.
- Độ phủ unit: tổng khoảng 25 %; lõi `src/lib/domain` 97 %.

### Tài liệu
- Ghi chú quyết định: dừng tối ưu LCP trong app, vì cần render dữ liệu phía máy chủ (đổi kiến trúc) mới đạt (04/12/2026).

### Hạn chế của mốc
- LCP trong app (`/`, `/on-tap`) vẫn trượt 2,5 s: đo local 3,2–3,9 s. Chưa đo production sau đăng nhập, chưa đo trên điện thoại thật.
- Chưa thử trên máy thật: giọng đọc, ghi âm, cài PWA, offline, Safari, Android, trình đọc màn hình.
- Chưa thử email thật (chưa có SMTP riêng) và chưa xóa thật tài khoản Google.
- Chưa có kiểm tra tốc độ rate limit của Supabase, chưa có `nihongo-prod`, chưa cài Sentry.

---

## [0.8] - 2026-12-01

Hoàn thành kỹ năng nói/kaiwa, làm lại trang giới thiệu, nhận diện kỹ năng và màn đăng nhập.

### Thêm
- Giai đoạn G, nói và kaiwa: shadowing `/noi`, ghi âm trên máy (tối đa 20 giây một bản, 60 bản), kaiwa `/kaiwa` với 30 kịch bản NHÁP (71119d0..2282ece).
- Trang giới thiệu v4 "Một chuyến đi Nhật": 6 cảnh toàn màn hình, mỗi cảnh một câu tiếng Nhật và nút loa; v5 thêm chuyển cảnh ghim (a712cf2).
- Nhận diện kỹ năng, thanh đáy Hôm nay, Ôn tập, Học, Kiểm tra, route `/hoc`, thẻ ôn có nút Quên, Khó nhớ, Nhớ, Dễ (1c83ae3).
- 8 tranh minh họa SVG vẽ bằng code (a231112).
- Màn đăng nhập/đăng ký chia đôi màn hình có tranh; đăng nhập bằng Google (9a0f3c1, 74a673c).
- Trang `/chinh-sach-rieng-tu` và `/dieu-khoan` (45082a7).
- Xóa tài khoản chỉ-Google: gõ XÓA và đăng nhập lại trong 10 phút (e8eb965).

### Sửa
- `motion.spec.ts` cuộn dần cho khớp trang chính dài hơn.

### Kiểm thử
- 361 unit, 284 e2e, CI xanh tại 01/12/2026.

### Hạn chế của mốc
- Chưa thử micro và ghi âm thật; chưa thử Safari iOS (audio/mp4).
- App OAuth Google còn ở chế độ Testing (chỉ tài khoản trong danh sách thử).
- Chưa thử xóa tài khoản Google thật. Ảnh gốc trang giới thiệu hơi mềm ở 1920 px; chưa thử iPhone.

---

## [0.7] - 2026-11-30

Giai đoạn F: nghe hội thoại.

### Thêm
- `/nghe`, `/nghe/[id]`: phát lời thoại nhiều người nói, đổi cao độ theo người, tốc độ 0,75 và 0,95, ẩn hoặc hiện lời thoại (cd5273d, 82afc60, 94cc3d8).
- 40 hội thoại N5, N4 NHÁP; chung bảng `reading_passages`, chung hàm chấm `submit_reading` và XP.
- Giọng đọc lấy cách đọc từ furigana, tránh đọc sai như 二十日.
- SRS v0.6 (FR-41..44), ADR-0011.

### Kiểm thử
- 298 unit, 238 e2e đạt.

### Hạn chế của mốc
- Safari có thể không bắn `onend` nên chuỗi nghe dừng giữa chừng; chưa thử giọng đọc trên máy thật.

---

## [0.6] - 2026-11-30

Giai đoạn E: đọc hiểu.

### Thêm
- `/doc`, `/doc/[id]`: bật tắt furigana và bản dịch, phát âm từng câu hoặc cả bài, câu hỏi chấm ngay, thử lại giữ ngày học (57a45fc, 50e9956, 85f0356).
- 40 bài đọc N5, N4 NHÁP; chấm phía máy chủ (`submit_reading`), XP đọc vào trang chính.
- SRS v0.5 (FR-36..40), ADR-0010.

### Sửa
- Ruby (furigana) không còn giãn chữ gốc.

### Kiểm thử
- 275 unit, 224 e2e đạt; CI xanh.

---

## [0.5] - 2026-11-29

Giai đoạn D: ngữ pháp, cùng CI và trang giới thiệu.

### Thêm
- Ngữ pháp N5: 69 điểm NHÁP, mỗi điểm ít nhất 4 bài điền chỗ trống; màn `/ngu-phap`, thẻ ngữ pháp trong phiên ôn (09b8e67, 43ac94a).
- Ngữ pháp N4: 72 điểm NHÁP, đã rà đáp án.
- Vòng ôn FR-13 thêm ngữ pháp (kana, kanji, từ vựng, từ vựng, ngữ pháp).
- Trang giới thiệu: khung phim có viền, nền đổi màu theo khung (70ee3ae).
- SRS v0.4 (FR-31..35, US-17), ADR-0009.

### Sửa
- CI đỏ do thiếu biến Supabase khi build: thêm giá trị giả (1b36d81). Runner 4 nhân bị coi là máy yếu; sửa, CI xanh.
- Test phát âm chập chờn: chờ hết hiệu ứng lật thẻ.

### Kiểm thử
- 252 unit, 206 e2e đạt.
- Vercel bật Deployment Checks: production chỉ cập nhật khi CI xanh.

---

## [0.4] - 2026-11-23

Giai đoạn C: âm thanh.

### Thêm
- Phát âm bằng `speechSynthesis`: module `src/lib/speech/`, nút phát trên thẻ và bảng kana, tùy chọn tự phát, mục Âm thanh trong Cài đặt (2dc1b49).
- Trắc nghiệm chế độ Đọc và Nghe, lưu qua `submit_quiz` (5f292d8).
- ADR-0008.

### Sửa
- Trạng thái nút phát khi bấm nhanh (33c7c94).

### Kiểm thử
- 231 unit. E2E 188 đạt, 4 đỏ có sẵn trên môi trường cloud (nghi Chromium cũ).

### Hạn chế của mốc
- Phiên cloud chưa chạy thử trên máy thật; giọng Windows, Android, iOS chưa kiểm.

---

## [0.3] - 2026-11-22

Lõi MVP (giai đoạn A, B), triển khai và làm lại giao diện.

### Thêm
- Giao diện máy tính: thanh bên từ 1024 px; thanh đáy trên điện thoại.
- Trang chính có số liệu (RPC `get_dashboard`), dải 35 ô dấu triện; trắc nghiệm (RPC `submit_quiz`).
- Khối chuyển động `src/ui/motion/`: hiện dần, đếm số, reduced-motion, tiết kiệm pin, skip link.
- Hàng chờ offline (outbox) và phiên ôn lưu trong IndexedDB (FR-27, FR-28, FR-30).
- Xóa tài khoản phía máy chủ, xác minh lại mật khẩu (`POST /api/account/delete`).
- `/cai-app` hướng dẫn cài PWA; `/nguon-du-lieu` ghi nguồn JMdict, KANJIDIC2 (CC BY-SA).
- Triển khai Vercel, tự deploy khi push `main`.
- Giao diện v2 sống động: bộ thành phần `src/ui/*`, trang giới thiệu công khai `/gioi-thieu`, màn auth có cảnh vẽ bằng code và video có giấy phép; media ghi nguồn ở `public/media/credits.json` (8a3ebd0).

### Sửa
- Tràn 8 px của khung app; Klee One bị `:lang(ja)` đè.

### Kiểm thử
- 162 unit, 119 e2e (21/11); 203 unit, 183 e2e sau làm lại giao diện (22/11).

### Hạn chế của mốc
- Môi trường dev (`nihongo-dev`) dùng chung cho bản triển khai; chưa có `nihongo-prod`.

---

## [0.2] - 2026-11-19

Sprint 2: kana, ôn tập, kanji, nội dung.

### Thêm
- Bảng kana `/kana`; phiên ôn `/on-tap` với FSRS tính ở thiết bị, hàng chờ gửi lô; trang tổng kết.
- Kanji kèm âm Hán Việt (từ KANJIDIC2): 245 chữ N5, N4; nghĩa tiếng Việt NHÁP.
- Từ vựng N5: 668 từ, nghĩa NHÁP.
- Pipeline dữ liệu `scripts/data/` (build, check, import).
- Migration nội dung và bảng học, RPC `submit_reviews` và `get_today_queue` (idempotent, chống trùng).
- Dữ liệu cấp phép riêng `data/LICENSE.md` (CC BY-SA, tách khỏi MIT).

### Kiểm thử
- 82 unit, 48 e2e; `supabase/tests/learning_rpc.sql` đạt.

### Hạn chế của mốc
- Chỉ có 208 thẻ kana ở trạng thái đã duyệt; còn lại là NHÁP.

---

## [0.1] - 2026-11-18

Khung dự án và sprint 1.

### Thêm
- Khung Next.js, TypeScript, Tailwind, ts-fsrs, Serwist (PWA), CI GitHub Actions (b88b744, ed5a87b).
- Đăng ký, đăng nhập, xác nhận email, quên mật khẩu, màn Khởi đầu (chọn cấp, ngày thi, mục tiêu) và Cài đặt tự lưu.
- Bảng `profiles` với RLS (`supabase/tests/profiles_rls.sql` đạt).

### Tài liệu
- Tầm nhìn, SRS (30 FR, 25 NFR, 16 user story), thiết kế, kiến trúc, ADR 0001–0007.

### Hạn chế của mốc
- E2E dùng phản hồi Supabase giả; chưa thử email thật.

---

## Tự đánh giá (mốc 0.9)

Làm tốt:
- Logic lõi được kiểm kỹ: `src/lib/domain` phủ 97 %, 420 unit và 329 e2e đạt, CI xanh, A11y 100 trên mọi trang đã đo.
- Phát hiện và sửa lỗi thật nhờ rà soát: lộ mật khẩu lên URL, đổi tài khoản giữa tab, dữ liệu kaiwa còn sót khi đăng xuất.
- NFR-03 đạt rõ (p50 khoảng 20 ms so với ngưỡng 200 ms); trang công khai đạt LCP trên mobile.

Chưa tốt:
- LCP trong app trượt (local 3,2–3,9 s so với 2,5 s). Nguyên nhân là kiểm đăng nhập ở trình duyệt và vỏ offline-first; cần render phía máy chủ, đã chọn chấp nhận. `/dang-ky` đạt nhưng sát ngưỡng (2436 ms).
- Nội dung học vẫn là NHÁP; chưa có người bản ngữ soát.
- Nhiều thứ chưa thử trên máy thật (giọng đọc, ghi âm, PWA, offline, Safari); độ phủ unit chung chỉ khoảng 25 %, phần còn lại dựa vào e2e dùng RPC giả.

Bài học: đo trước khi tối ưu (nhiều phương án giảm LCP không có tác dụng); rà soát có mục tiêu tìm ra lỗi mà test cũ không bắt được; e2e với RPC giả phải đi kèm test SQL và kiểm tay trên dev.
