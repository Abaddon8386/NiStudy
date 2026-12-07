# Case study: NiStudy, web học tiếng Nhật cho người Việt

Bản nháp 0.1, 05/12/2026

Trạng thái: chưa có người dùng beta. Mục 8 để trống cho đến khi có phản hồi.

---

## 1. Tóm tắt

NiStudy là web học tiếng Nhật cho người Việt ở trình độ N5–N4. App có thẻ ôn lặp lại ngắt quãng (FSRS) cho kana, kanji và từ vựng, cùng ngữ pháp, đọc, nghe, nói, kaiwa và thi thử JLPT. Giao diện và lời giải thích hoàn toàn bằng tiếng Việt. Một người làm: thiết kế, viết yêu cầu, lập trình, kiểm thử và triển khai. Bản thử chạy tại https://nihongo-one-red.vercel.app. Mã nguồn dưới giấy phép MIT; dữ liệu có giấy phép riêng (xem `data/LICENSE.md`).

Case study này kể lại quá trình từ vấn đề đến kết quả đo được, gồm cả những gì chưa làm hoặc chưa kiểm.

Ảnh trong tài liệu chụp ngày 06/12/2026 từ bản build với dữ liệu mẫu (số thẻ, ngày học, XP là số dựng, không phải tài khoản thật). Ảnh nền trang giới thiệu có giấy phép, ghi nguồn ở `public/media/credits.json`.

![Trang giới thiệu: cảnh đầu với câu はじめまして trên nền đèn lồng giấy](images/case-study/landing-desktop.webp)

## 2. Vấn đề

Người Việt tự học tiếng Nhật gặp ba vấn đề, theo giả định ban đầu của tác giả (`docs/01-vision.md`, mục 2):

- Nhiều app giải thích bằng tiếng Anh, người học phải dịch hai lần.
- Anki mạnh nhưng người mới phải tự tìm bộ thẻ và cấu hình. Không có lộ trình JLPT sẵn.
- Học một mình dễ bỏ giữa chừng.

Tiếng Việt còn một lợi thế: nhiều từ gốc Hán. 学生 đọc là "học sinh". Âm Hán Việt giúp nhớ mặt chữ, nhưng không phải lúc nào nghĩa cũng giữ nguyên (勉強 là "miễn cưỡng" nhưng nghĩa là học tập). Dự án dùng âm Hán Việt như một điểm mạnh, không làm khẩu hiệu. Định vị chính là app học toàn diện, không phải app chỉ học kanji.

Giới hạn: ba ý trên là giả định, chưa qua phỏng vấn hay khảo sát. Persona trong tài liệu tầm nhìn cũng là hư cấu. Chưa có con số nào về mức phổ biến của công cụ Nhật–Việt dạy kanji qua âm Hán Việt.

## 3. Nghiên cứu: dữ liệu từ đâu

Câu hỏi đầu tiên là có đủ dữ liệu hợp pháp để làm app không. Kết quả kiểm chứng ngày 17–18/11/2026 (`docs/01-vision.md`, mục 10):

- **JMdict không có nghĩa tiếng Việt.** Nghĩa tiếng Việt của kanji và từ vựng phải tự biên soạn. Nghĩa tự soạn được duyệt theo ủy quyền của tác giả (07/12/2026) sau nhiều lượt rà soát; chưa có người bản ngữ soát.
- **KANJIDIC2 có âm Hán Việt** (thẻ `r_type="vietnam"`). Trường JLPT của nó theo 4 cấp cũ trước 2010, nên không dùng.
- **Danh sách theo cấp lấy từ tanos.co.uk** (Jonathan Waller, CC BY). Tên miền gốc không truy cập được lúc kiểm, nên dữ liệu lấy qua một repo mirror và ghi rõ ngày tải.

Độ phủ đo trên danh sách tanos: âm Hán Việt có đủ cho N5 (79/79 chữ) và N4 (166/166 chữ), tổng 245 chữ. Có 75 chữ nhiều âm, KANJIDIC2 xếp theo bảng chữ cái nên âm chính phải chọn tay. Tác giả đã duyệt lựa chọn đó.

Giấy phép: dữ liệu dẫn xuất từ JMdict/KANJIDIC2 giữ CC BY-SA, tách khỏi mã MIT. App có trang `/nguon-du-lieu` ghi nguồn. Không dùng đề JLPT thật; nội dung ngữ pháp, bài đọc, bài nghe tự soạn.

## 4. Thiết kế

### Từ v1 sang v2

Bản thiết kế v1 sạch và nhiều chữ giải thích nhỏ. Khi xem, tác giả thấy chán. Ngày 18/11/2026 hướng v2 được chốt (`docs/03-design.md`): khối màu đậm phẳng, số rất to, vệt dạ quang sau từ khóa, lịch ngày học bằng dấu triện đỏ, bỏ chữ giải thích nhỏ, chuyển động có chủ đích (lật thẻ, đóng dấu khi xong phiên). Mọi chuyển động có bản tĩnh cho `prefers-reduced-motion`.

Các công cụ vẽ giao diện tĩnh không thể hiện được chuyển động, nên v2 được dựng thành prototype HTML bấm thử trước khi viết code thật.

### Ràng buộc giữ nguyên ở mọi bản

- Chữ thân 16px, chữ phụ tối thiểu 14px, vùng bấm tối thiểu 44×44px.
- Hiển thị đúng tiếng Việt và tiếng Nhật (Be Vietnam Pro, Noto Sans JP, Klee One cho kanji).
- Trang công khai và đăng nhập được dùng chuyển động phong phú. Luồng học giữ phản hồi nhanh (NFR-03).

### Trang giới thiệu làm lại hai lần

Trang giới thiệu đầu tiên bị tác giả chê "xấu, quá học thuật". Bản làm lại (v4, 30/11/2026) bỏ đoạn văn, số liệu và thuật ngữ. Thay vào đó là sáu cảnh toàn màn hình, mỗi cảnh một câu tiếng Nhật lớn kèm nút phát âm. Video và ảnh có giấy phép, ghi nguồn ở `public/media/credits.json`; không dùng cảnh anime hay phim có bản quyền. Bản v5 thêm chuyển cảnh ghim.

Sau đó màn học được làm lại với nhận diện riêng cho từng kỹ năng và tám tranh SVG vẽ bằng code.

![Trang chính trên máy tính: số thẻ cần ôn, lịch dấu triện 35 ngày, ô kỹ năng](images/case-study/home-desktop.webp)

| Trang chính trên điện thoại | Thẻ kanji đã lật: âm Hán Việt viết hoa, 4 mức chấm |
|---|---|
| ![Trang chính trên điện thoại](images/case-study/home-mobile.webp) | ![Thẻ kanji 学 trong phiên ôn](images/case-study/review-mobile.webp) |

## 5. Kỹ thuật

### Kiến trúc

Next.js (App Router) + TypeScript + Tailwind, Supabase bản cloud (Auth, Postgres, RLS), triển khai trên Vercel. Không có backend riêng ([ADR-0001](adr/0001-nextjs-supabase-cloud.md)). PWA bằng Serwist. Chi tiết: [`docs/04-architecture.md`](04-architecture.md). Các kỹ năng sau MVP có ADR riêng: ngữ pháp, đọc, nghe, nói ([ADR-0009](adr/0009-ngu-phap.md) đến [ADR-0012](adr/0012-noi-kaiwa.md)).

### Quyết định đáng kể

**1. FSRS tính ở thiết bị** ([ADR-0002](adr/0002-fsrs-tinh-o-client.md)). Lịch ôn tính bằng `ts-fsrs` ngay khi chấm, nên không chờ mạng và chạy được khi offline. Đánh đổi: máy chủ tin trạng thái client gửi lên, nên người dùng sửa được lịch của chính mình. Chấp nhận, vì không có bảng xếp hạng.

**2. Ghi dữ liệu học chỉ qua RPC `SECURITY DEFINER`, idempotent** ([ADR-0003](adr/0003-ghi-du-lieu-hoc-qua-rpc.md)). Client không có quyền ghi trực tiếp vào bảng học. Mỗi lượt ôn chống trùng theo (user, review_id), nên gửi lại bao nhiêu lần cũng an toàn. XP và chuỗi ngày tính khi đọc từ log, không lưu cột riêng nên không lệch. Đánh đổi: phải viết và bảo trì SQL cẩn thận, và mọi kiểm tra quyền nằm trong hàm.

**3. Offline bằng outbox IndexedDB, không dùng Background Sync** ([ADR-0004](adr/0004-offline-outbox-serwist.md)). Lượt ôn ghi vào IndexedDB rồi gửi lô, thử lại với khoảng chờ tăng dần. Service worker không cache dữ liệu cá nhân, nên đăng xuất chỉ cần xóa IndexedDB. Đánh đổi: outbox chỉ gửi khi app mở. Lý do bỏ Background Sync: Safari iOS không hỗ trợ.

**4. Xóa tài khoản ở phía máy chủ** ([ADR-0006](adr/0006-xoa-tai-khoan-route-handler.md)). Khóa service role chỉ nằm ở một Route Handler; CI quét gói build để chắc khóa không lộ ra trình duyệt. Máy chủ xác minh lại mật khẩu bằng client riêng. Tài khoản chỉ đăng nhập Google không có mật khẩu, nên phải gõ "XÓA" và đăng nhập lại trong 10 phút. Đánh đổi: bản sao lưu của nhà cung cấp còn giữ dữ liệu đến khi hết hạn, phải ghi trong chính sách riêng tư.

**5. Âm thanh bằng `speechSynthesis` và ghi âm cục bộ** ([ADR-0008](adr/0008-am-thanh-va-giong-noi.md)). Miễn phí, bản ghi không rời máy. Đánh đổi: giọng đọc phụ thuộc thiết bị, và một số trình duyệt dùng giọng mạng nên văn bản phát có thể tới nhà cung cấp trình duyệt. Nhận dạng giọng nói và hội thoại AI để sau, cần quyết định riêng về chi phí và quyền riêng tư.

**6. Hai project Supabase (dev, prod)** ([ADR-0007](adr/0007-hai-project-supabase.md)). Quyết định đã chấp nhận, nhưng project prod chưa tạo; bản thử đang nối project dev.

### Pipeline nội dung

Script `scripts/data/` build dữ liệu từ JMdict, KANJIDIC2 và danh sách tanos, rồi kiểm và import ([ADR-0005](adr/0005-pipeline-du-lieu-giay-phep.md)). Bản build chỉ đưa lên production những mục đã duyệt (`trang_thai=duyet`); từ 08/12/2026 mọi nội dung N5–N4 đều đã duyệt.

## 6. Kết quả

### Phạm vi đã có (đến 05/12/2026, bản 0.9)

- Kana, kanji (245 chữ N5–N4, kèm âm Hán Việt), từ vựng (668 từ N5 + 629 từ N4).
- Ôn FSRS 4 mức, trắc nghiệm, chuỗi ngày, XP, đếm ngược ngày thi.
- Ngữ pháp: 69 điểm N5 + 72 điểm N4.
- Đọc hiểu: 40 bài. Nghe hội thoại: 40 bài. Nói (shadowing, ghi âm) và kaiwa: 30 kịch bản.
- Thi thử JLPT 40 phút, 4 phần, không ghi vào cơ sở dữ liệu.
- Phát âm, PWA, offline cho lượt ôn, đăng nhập email và Google, xóa tài khoản.
- Đặc tả: 50 yêu cầu chức năng (FR-01..50), 25 phi chức năng (NFR-01..25), 22 user story.

![Bài đọc N5 có furigana, phát âm từng câu](images/case-study/reading-desktop.webp)

### Số đo

| Hạng mục | Kết quả | Điều kiện |
|---|---|---|
| Unit test | 420 đạt | 04/12/2026 |
| E2E | 329 đạt, 2 bỏ qua, 0 đỏ | 04/12/2026, Chromium, phản hồi Supabase giả |
| Độ phủ unit | khoảng 25 % tổng; `src/lib/domain` 97 % | 04/12/2026 |
| Accessibility (Lighthouse) | 100 trên mọi trang công khai đã đo; axe 0 lỗi | production, 02 và 04/12/2026 |
| Cỡ chữ, vùng bấm (NFR-07, NFR-08) | 0 vi phạm | 27 màn, 375 và 1280px |
| Performance, trang công khai | mobile 96–99, desktop 99–100 | Lighthouse 12.8.2, 04/12/2026 |
| LCP mobile, trang công khai (NFR-01, ngưỡng 2,5 s) | 2132–2436 ms | production, 04/12/2026 |
| LCP `/dang-ky` | 2436 ms, sát ngưỡng | trung vị 5 lần, dải 2287–2442 ms |
| Phản hồi chấm thẻ (NFR-03, ngưỡng 200 ms) | p50 khoảng 20 ms, tối đa 117 ms | 176 lần chấm, CPU chậm 4 lần |
| Cookie và theo dõi (NFR-16) | khách: 0 cookie, 0 localStorage, request chỉ tới app | production, 7 trang |

### Chưa làm hoặc chưa kiểm

- **Nội dung đã duyệt theo ủy quyền, chưa người bản ngữ soát.** Từ 07–08/12/2026 toàn bộ nội dung N5–N4 đã được duyệt sau nhiều lượt rà soát độc lập rồi soát lại và sửa; quá trình đó bắt được lỗi như ghép nhầm JMdict, lựa chọn nhiễu cũng đúng, tiêu đề bài nghe lộ đáp án. Chưa có người bản ngữ soát nên nội dung vẫn có thể sai.
- **Chưa thử trên máy thật:** giọng đọc, ghi âm (Safari iOS), cài PWA, mở app offline với phiên thật, trình đọc màn hình, Safari, Firefox, Android. Mục 6.2 của [`05-test-plan.md`](05-test-plan.md) liệt kê 16 việc kiểm tay trên máy thật; chỉ việc 3 (đăng nhập Google trên máy tính) và một phần việc 13 đã làm.
- **Chưa thử email thật** (chưa có SMTP riêng) và chưa xóa thật một tài khoản Google.
- **E2E dùng RPC giả.** Giao ước với Supabase thật được kiểm bằng 9 file SQL; từ 07/12/2026 chúng chạy trong CI trên Supabase local (workflow `sql-tests.yml`).
- **Chưa có project prod, chưa cài Sentry**, chưa kiểm cấu hình rate limit của Supabase.
- **LCP trong app trượt 2,5 s.** Đo local (CPU chậm 4 lần, RTT 150 ms): trang chính 3164–3468 ms, phiên ôn 3712–3740 ms. Chưa đo production sau đăng nhập, chưa đo điện thoại thật. Lý do ở mục 7.
- NFR-03 đo trên CPU giả lập và dữ liệu giả, chưa đo điện thoại thật.

## 7. Bài học

**1. E2E chập chờn: nguyên nhân không phải chờ ngắn.** Bước đầu là tăng thời gian chờ đăng nhập (5 s lên 15 s). Cách đó giảm lỗi nhưng không dứt. Xem trace mới thấy service worker ở mỗi context Playwright precache mọi trang và video, làm server `next start` nghẽn khi chạy song song. Chặn service worker trong test (chỉ mở lại cho vài spec cần) đưa kết quả lặp 5 lần từ 191/210 lên 210/210, thời gian từ 7,8 phút xuống 2,2 phút.

**2. LCP do animation opacity.** Ở màn đăng nhập, phần tử LCP là một dòng chữ phụ. Chrome chỉ tính nó khi animation mờ dần bắt đầu, nên LCP trễ 100–150 ms sau FCP. Đổi sang chỉ trồi bằng transform làm khoảng trễ về 0 ms (15/15 lần đo) và LCP `/dang-nhap` giảm từ 2669 xuống 2300 ms. Trang đối chứng không đổi code chỉ lệch 6 ms giữa hai đợt đo, nên mức giảm này không phải nhiễu.

**3. Dừng tối ưu khi chạm giới hạn kiến trúc.** Ba phương án giảm LCP trong app (hiện khung ngay, tắt prefetch, và gộp cả hai) đều không giảm LCP so với bản gốc; có phương án còn làm tăng. Nguyên nhân: request dữ liệu chỉ bắt đầu sau khi khoảng 265 KB JS (gzip) tải và hydrate, vì kiểm đăng nhập chạy ở trình duyệt để hỗ trợ offline. Muốn đạt 2,5 s cần render dữ liệu phía máy chủ, tức là đổi kiến trúc. Quyết định: ghi nhận và dừng, xem lại khi có số đo trên điện thoại thật.

**4. Test không bắt hết, rà soát có mục tiêu mới bắt.** Hai lỗi thật nằm sau bộ test đang xanh. Form đăng nhập không có `method`, nên gửi trước khi JS chạy thì email và mật khẩu lên URL. Tab cũ vẫn hiện dữ liệu của người trước nhưng ghi bằng phiên của người mới sau khi đổi tài khoản ở tab khác. Cả hai được sửa kèm test đỏ với code cũ.

**5. Sửa một chỗ có thể làm hỏng chỗ khác.** Chuyển font Nhật ra khỏi layout gốc làm FCP công khai giảm từ khoảng 2,2 s xuống 1,1 s, nhưng làm câu tiếng Nhật trong app hiện font hệ thống (lỗi do `var()` tính ở `:root`) và TBT trang giới thiệu tăng từ 30 lên 421 ms. Cả hai được phát hiện nhờ đo lại và so ảnh. Số đo trước/sau cho mỗi thay đổi hiệu năng giúp nhận ra hồi quy.

**6. Ghi con số kèm điều kiện đo.** Số LCP local chậm hơn production nhiều (4,7–6,0 s so với khoảng 2–3 s), và hai đợt đo khác ngày dùng mạng khác nhau. Tài liệu kiểm thử ghi rõ điều kiện từng bảng số, để không so nhầm.

<!-- Tác giả quyết định: có nêu cách làm việc với công cụ hỗ trợ hay không -->

## 8. Beta

Chưa thực hiện — sẽ cập nhật sau 10–20 người dùng beta.

## Tài liệu liên quan

- [`01-vision.md`](01-vision.md): tầm nhìn, quyết định giai đoạn 0
- [`02-srs.md`](02-srs.md): yêu cầu, tiêu chí chấp nhận
- [`03-design.md`](03-design.md): thiết kế
- [`04-architecture.md`](04-architecture.md) và [`adr/`](adr/README.md): kiến trúc và quyết định
- [`05-test-plan.md`](05-test-plan.md): kế hoạch kiểm thử và số đo
- [`../CHANGELOG.md`](../CHANGELOG.md): mốc phiên bản 0.1–0.9
