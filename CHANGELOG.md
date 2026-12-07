# Nhật ký thay đổi — NiStudy

Tài liệu này ghi các mốc phiên bản của NiStudy. Trước 07/12/2026 sản phẩm có tên làm việc là Nihongo. Các bản 0.x là trước ngày ra mắt; bản 1.0 dành cho ra mắt ở giai đoạn 7 của `docs/00-plan.md`. Mỗi mốc ứng với một thẻ (tag) đặt ở commit cuối của mốc.

Lưu ý quan trọng: nội dung học (nghĩa tiếng Việt, ngữ pháp, bài đọc, bài nghe, kịch bản kaiwa) vẫn là bản NHÁP, chờ tác giả duyệt qua `/dev/duyet` và chờ người bản ngữ soát. Chưa có mục nào được duyệt (0/1164 tại 01/12/2026).

Mã trong ngoặc là mã commit ngắn. Nguồn: lịch sử commit và nhật ký làm việc của dự án.

---

## [Chưa phát hành]

### Thêm
- Bản nháp case study `docs/06-case-study.md` (bb1a442) và ảnh minh họa (b0bd518).
- Vercel Web Analytics không cookie, chỉ ở production, bỏ query/hash và bỏ các đường dẫn `/dev`, `/api`, `/auth/`. Chính sách riêng tư thêm mục thống kê, hiệu lực 06/12/2026 (2a9e540).
- Báo lỗi Sentry tùy chọn: chỉ bật khi có DSN, nạp SDK muộn sau khi trang tải, làm sạch URL/email/cookie trước khi gửi. Production chưa bật (ad15997).
- Trang lỗi chung, trang lỗi trong app (báo lượt ôn chưa gửi vẫn giữ), trang lỗi toàn cục và trang 404 tiếng Việt (1d6ec9a).
- Mẫu issue "Góp ý dùng thử" và link Góp ý ở Cài đặt, chân trang giới thiệu, trang pháp lý (a8c2d8d).

### Sửa
- Đổi tên hiển thị sang NiStudy, mô tả sản phẩm mới (a8c2d8d).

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
