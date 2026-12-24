# Đặc tả yêu cầu phần mềm (SRS) — Nihongo MVP

Trạng thái: Đã review, chốt quyết định — 17/11/2026; sửa FR-13 và thêm mục 10 (yêu cầu dự kiến) — 19/11/2026; thêm ngữ pháp (FR-31..FR-35, US-17, sửa FR-13) theo ADR-0009 — 28/11/2026; thêm đọc hiểu (FR-36..FR-40, US-18, quyết định 26, sửa NFR-15) theo ADR-0010 — 29/11/2026; thêm nghe hội thoại (FR-41..FR-44, US-19, quyết định 27) theo ADR-0011 — 30/11/2026; thêm nói/kaiwa (FR-45..FR-49, US-20, US-21, quyết định 28, sửa NFR-15) theo ADR-0012 — 30/11/2026; v0.8 (15/12/2026): khớp code: đăng nhập Google (FR-01), máy chủ kẹp `reviewed_at` và từ chối thẻ không xuất bản không hỏng lô, tách lô lỗi, ôn tiếp khi token hết hạn offline (FR-27, FR-28, UC-05), service worker không cache dữ liệu cá nhân (FR-30); v0.9 (25/12/2026): FR-23 XP ôn tính theo thẻ khác nhau mỗi ngày học, không theo lượt

Phiên bản: 0.9

Tài liệu này thuộc giai đoạn 1 (Yêu cầu và SRS) của `docs/00-plan.md`.

## 1. Giới thiệu

### 1.1 Mục đích tài liệu

Tài liệu này mô tả yêu cầu của bản MVP Nihongo. Nó dành cho người thiết kế, lập trình và kiểm thử. Trong dự án này cả ba vai trò do một người đảm nhiệm. Mỗi yêu cầu có mã để truy vết sang thiết kế, code và test.

### 1.2 Phạm vi sản phẩm

Nihongo là web học tiếng Nhật cho người Việt. Sản phẩm dạy kanji qua âm Hán Việt, ôn tập bằng thuật toán FSRS và bám lộ trình JLPT. MVP gồm JLPT N5–N4, giao diện chỉ tiếng Việt, miễn phí. Tóm tắt và lý do xem `docs/01-vision.md`.

### 1.3 Thuật ngữ

> Lưu ý: "SRS" trong tên tài liệu này là Software Requirements Specification (đặc tả yêu cầu phần mềm). Nó khác với "lặp lại ngắt quãng" (spaced repetition), là phương pháp ôn tập mà sản phẩm dùng. Để tránh nhầm, tài liệu này viết "lặp lại ngắt quãng" khi nói về phương pháp ôn.

| Thuật ngữ | Giải nghĩa |
|---|---|
| SRS (tài liệu đặc tả) | Software Requirements Specification: tài liệu này. |
| Lặp lại ngắt quãng (spaced repetition) | Phương pháp ôn một mục theo khoảng cách tăng dần, tính theo mức nhớ của người học. |
| FSRS | Free Spaced Repetition Scheduler: thuật toán lặp lại ngắt quãng. Sản phẩm dùng thư viện `ts-fsrs`. |
| Thẻ (card) | Một mục cần nhớ: một chữ kana, một từ vựng hoặc một kanji. Mỗi thẻ có trạng thái FSRS riêng cho từng người dùng. |
| Lượt ôn (review) | Một lần người học xem một thẻ và chấm mức nhớ. |
| Đến hạn (due) | Thẻ có thời điểm ôn kế tiếp nhỏ hơn hoặc bằng hiện tại. "Đến hạn hôm nay" (hàng đợi, dashboard) là thẻ có thời điểm ôn kế tiếp trước cuối ngày học hiện tại (4:00 sáng hôm sau). |
| Thẻ mới (new card) | Thẻ người học chưa học lần nào. |
| Ngày học | Một ngày tính từ 4:00 sáng đến 3:59 sáng hôm sau, theo giờ thiết bị người dùng. Lưu ở trường `study_date` của mỗi lượt ôn. |
| Phiên ôn (session) | Một lần ôn liên tục từ lúc bắt đầu đến lúc kết thúc hàng đợi hoặc thoát. Mỗi lượt ôn gắn `session_id` của phiên. |
| Dữ liệu cục bộ | Dữ liệu lưu trên thiết bị (phiên ôn đã tải, lượt ôn chưa gửi), luôn gắn `user_id`. |
| Chuỗi ngày (streak) | Số ngày học liên tiếp tính đến hiện tại. |
| XP | Điểm kinh nghiệm. Chỉ để người học thấy tiến bộ, không có bảng xếp hạng. |
| Hán Việt | Âm đọc tiếng Việt của chữ Hán. Ví dụ 学 đọc là "học". |
| on / kun | On'yomi (âm on) là âm đọc gốc Hán. Kun'yomi (âm kun) là âm đọc gốc Nhật. |
| PWA | Progressive Web App: web có thể cài lên thiết bị như một ứng dụng. |
| RLS | Row Level Security: cơ chế Postgres giới hạn dòng dữ liệu mà mỗi người dùng được đọc hoặc ghi. |
| Idempotent | Gửi cùng một yêu cầu nhiều lần cho cùng một kết quả, không tạo bản ghi trùng. |
| MoSCoW | Cách xếp ưu tiên. Tài liệu này dùng "Phải có" (Must) và "Nên có" (Should). |

### 1.4 Tài liệu tham chiếu

- `docs/00-plan.md`: kế hoạch dự án.
- `docs/01-vision.md`: tầm nhìn, persona, phạm vi MVP, quyết định giai đoạn 0.
- IEEE 830-1998: khuyến nghị thực hành đặc tả yêu cầu phần mềm.
- ISO/IEC/IEEE 29148:2018: quy trình kỹ nghệ yêu cầu.
- WCAG 2.1 (W3C): hướng dẫn khả năng truy cập nội dung web.
- `ts-fsrs`: thư viện TypeScript triển khai FSRS.

## 2. Mô tả tổng quan

### 2.1 Bối cảnh sản phẩm

Nihongo là ứng dụng web độc lập, có thể cài như PWA. Phần giao diện viết bằng Next.js. Phần đăng nhập và cơ sở dữ liệu dùng Supabase bản cloud. Sản phẩm không phụ thuộc hệ thống nào khác của người dùng. Thiết kế kỹ thuật chi tiết nằm ở `docs/04-architecture.md`.

### 2.2 Chức năng chính

- Tài khoản: đăng ký có xác nhận email, đăng nhập, quên mật khẩu, xóa tài khoản.
- Khởi đầu: chọn cấp N5 hoặc N4, cho biết đã biết kana chưa, đặt mục tiêu hằng ngày và ngày thi.
- Học và ôn kana (hiragana, katakana).
- Thẻ từ vựng N5–N4.
- Thẻ kanji N5–N4 kèm âm Hán Việt, nghĩa tiếng Việt, on/kun, từ ví dụ.
- Ôn tập theo FSRS với 4 mức chấm, hàng đợi hằng ngày có giới hạn.
- Trắc nghiệm ngắn, không ảnh hưởng lịch ôn.
- Thi thử N5/N4 có giờ, 4 phần, chấm theo phần (không ghi cơ sở dữ liệu).
- Dashboard: số thẻ đến hạn, chuỗi ngày, XP, đếm ngược ngày thi.
- PWA: cài được, báo rõ khi mất mạng, giữ kết quả ôn đang mở.
- Trang nguồn dữ liệu và giấy phép.

### 2.3 Nhóm người dùng

Ba persona nằm ở `docs/01-vision.md` mục 4. Chúng là giả định của tác giả, chưa qua khảo sát.

| Persona | Vai trò với sản phẩm |
|---|---|
| Minh, sinh viên ôn N3 | Chỉ được phục vụ một phần: dùng nội dung N5–N4 để ôn lại nền. Nội dung N3 có sau MVP. |
| Lan, nhân viên văn phòng nhắm N4 | Học phiên ngắn trên điện thoại, mạng đôi khi chập chờn. |
| Hùng, người mới học N5 | Bắt đầu từ kana, cần lộ trình từng bước bằng tiếng Việt. |

Chỉ có một loại tài khoản: người học. MVP không có vai trò quản trị trong giao diện.

### 2.4 Môi trường vận hành

- Chrome trên Android, Safari trên iOS, Chrome và Edge trên máy tính.
- Hỗ trợ 2 phiên bản gần nhất của mỗi trình duyệt.
- Chiều rộng màn hình từ 360px trở lên.
- Cần kết nối Internet để đăng nhập, tải bộ thẻ mới và đồng bộ. Xem mục "PWA và mất mạng" ở phần 3.

### 2.5 Ràng buộc

- Một người làm, 10–15 giờ mỗi tuần. Mốc MVP khoảng 9/3/2027.
- Dữ liệu dẫn xuất từ JMdict/KANJIDIC2 giữ CC BY-SA. Danh sách tanos giữ CC BY theo nguồn thứ cấp (chưa đọc được trang gốc). Câu ví dụ Tatoeba (CC BY) chỉ dùng nếu được đưa vào dữ liệu. Phải ghi nguồn.
- Không cài Docker, không chạy Supabase trên máy làm việc. Dùng Supabase bản cloud.
- Không chép đề JLPT thật. Câu hỏi trắc nghiệm tự soạn hoặc sinh từ dữ liệu thẻ.
- Công nghệ: Next.js, TypeScript, Tailwind, `ts-fsrs`, `pnpm`.

### 2.6 Giả định và phụ thuộc

- Supabase cloud sẵn sàng cho đăng nhập và lưu dữ liệu.
- `ts-fsrs` cho kết quả lên lịch đúng với 4 mức chấm.
- Nguồn dữ liệu đã kiểm chứng ở `docs/01-vision.md` mục 10: KANJIDIC2 có âm Hán Việt (thẻ `vietnam`), danh sách tanos làm danh sách theo cấp (giấy phép CC BY theo nguồn thứ cấp, chưa đọc được trang gốc).
- Nghĩa tiếng Việt của từ vựng và kanji do tác giả tự biên soạn vì JMdict không có.
- Đo ngày 18/11/2026 (KANJIDIC2 database_version 2026-322; danh sách tanos qua mirror Bluskyo/JLPT_Vocabulary commit d29a678): N5 79/79 và N4 166/166 kanji có âm Hán Việt (100%); 75 chữ có từ 2 âm trở lên. KANJIDIC2 xếp các âm theo bảng chữ cái, không theo mức phổ biến (山: San, Sơn; 国: Quốc, Cuốc), và lưu dạng chữ hoa đầu, nhiều âm chưa chuẩn hóa NFC. Âm chính của mỗi kanji do tác giả chọn tay.
- Từ ví dụ của kanji lấy từ danh sách từ vựng N5–N4 của dự án có chứa kanji đó. Kanji không có từ nào thì hiển thị "Chưa có từ ví dụ". Câu ví dụ Tatoeba chỉ dùng nếu được đưa vào dữ liệu.

## 3. Yêu cầu chức năng

Cột "Nguồn" chỉ persona (Minh, Lan, Hùng) hoặc mục trong `docs/01-vision.md` (V1 là mục 1, V6b và V6d là điểm khác biệt (b) và (d) ở mục 6, V7 là mục 7, V8 là mục 8, V10 là mục 10). Mọi yêu cầu dưới đây dùng ngày học như định nghĩa ở mục 1.3.

### 3.1 Tài khoản

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-01 | Đăng ký | Hệ thống phải cho phép đăng ký bằng email và mật khẩu qua Supabase Auth. Mật khẩu tối thiểu 8 ký tự, không bắt buộc ký tự đặc biệt. Hệ thống phải gửi email xác nhận; liên kết xác nhận hết hạn sau 1 giờ. Tài khoản chưa xác nhận email không được vào các màn học. Đăng ký bằng email đã tồn tại phải nhận cùng thông báo như đăng ký mới ("kiểm tra hộp thư") và không tạo tài khoản thứ hai, để không tiết lộ email nào đã đăng ký. Ngoài email và mật khẩu, hệ thống có "Tiếp tục với Google" (OAuth Google qua Supabase Auth, xem FR-05). | Phải có | V7, V10 |
| FR-02 | Đăng nhập | Hệ thống phải cho phép người dùng đã xác nhận email đăng nhập bằng email và mật khẩu. Sai thông tin thì hệ thống phải báo lỗi chung, không tiết lộ email có tồn tại hay không. Đăng nhập bằng tài khoản chưa xác nhận phải nhận cùng lỗi chung đó, kèm liên kết "Chưa nhận email xác nhận?". Gửi lại email xác nhận phải luôn hiện cùng một thông báo dù email có tồn tại hay không. Tần suất các thao tác này bị giới hạn theo NFR-24. | Phải có | V7 |
| FR-03 | Đăng xuất | Hệ thống phải cho phép đăng xuất. Sau khi đăng xuất, hệ thống phải không hiển thị dữ liệu cá nhân trên màn hình và phải xóa dữ liệu cục bộ của tài khoản theo FR-30 (kể cả cảnh báo khi còn lượt ôn chưa gửi). | Phải có | V7 |
| FR-04 | Quên mật khẩu | Hệ thống phải gửi email chứa liên kết đặt lại mật khẩu khi người dùng yêu cầu. Liên kết đặt lại hết hạn sau 1 giờ. Thông báo sau khi yêu cầu phải giống nhau dù email có tồn tại hay không. Hệ thống phải cho phép đặt mật khẩu mới qua liên kết đó. | Phải có | V7 |
| FR-05 | Xóa tài khoản | Hệ thống phải cho phép người dùng xóa tài khoản sau một bước xác nhận rõ ràng, trong đó tài khoản có mật khẩu phải nhập lại mật khẩu; tài khoản chỉ đăng nhập bằng nhà cung cấp OAuth (Google) không có mật khẩu nên phải gõ chữ XÓA và đã đăng nhập trong 10 phút gần nhất (quá hạn thì đăng nhập lại bằng Google). Máy chủ tự xác định loại tài khoản, không tin client. Việc xóa phải chạy phía máy chủ (khóa service role chỉ ở máy chủ, theo NFR-13). Hệ thống phải xóa toàn bộ dữ liệu của người đó: email, trạng thái thẻ, log ôn, cài đặt, XP và chuỗi. Dữ liệu người dùng bị xóa theo ràng buộc khóa ngoại khi xóa bản ghi trong `auth.users`, để không có trạng thái nửa chừng. Hệ thống phải thu hồi mọi phiên đăng nhập trên mọi thiết bị và xóa dữ liệu cục bộ theo FR-30. | Phải có | V7, V10 |

### 3.2 Khởi đầu

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-06 | Chọn cấp và kana | Hệ thống phải cho người dùng mới chọn cấp bắt đầu (N5 hoặc N4) và trả lời "đã biết kana chưa". Hệ thống phải lưu lựa chọn và cho đổi lại trong cài đặt. Đổi cấp chỉ đổi nguồn thẻ mới: chọn N4 thì thẻ mới chỉ lấy từ N4, muốn học thẻ mới của N5 thì đổi cấp trong cài đặt. Thẻ đã học luôn tiếp tục đến hạn dù đang chọn cấp nào. Khi đã hết thẻ mới mọi loại (kana, từ vựng, kanji) của cấp đang chọn, hệ thống phải đề nghị chuyển cấp (N5 sang N4). Không có bài kiểm tra trình độ đầu vào. | Phải có | Hùng, V7, V10 |
| FR-07 | Đặt ngày thi | Hệ thống phải cho người dùng đặt hoặc xóa ngày thi JLPT. Ngày thi là tùy chọn. Hệ thống phải từ chối ngày trong quá khứ khi đặt mới; "quá khứ" tính theo ngày lịch trên thiết bị. | Nên có | Lan, V7 |
| FR-08 | Mục tiêu và giới hạn ôn | Hệ thống phải cho người dùng đặt mục tiêu hằng ngày là số thẻ mới mỗi ngày, từ 5 đến 30, mặc định 10. Hệ thống phải cho đặt giới hạn số lượt ôn mỗi ngày, từ 50 đến 500, mặc định 100. Giá trị ngoài khoảng cho phép phải bị từ chối kèm thông báo. Đổi giữa ngày có hiệu lực ngay; hạ mục tiêu xuống dưới số thẻ mới đã học trong ngày thì hệ thống chỉ ngừng đưa thêm thẻ mới. | Phải có | Minh, Lan |
| FR-09 | Ranh giới ngày học | Hệ thống phải tính ngày học bằng ranh giới 4:00 sáng theo giờ thiết bị người dùng. Mỗi lượt ôn phải lưu `reviewed_at` (UTC) và `study_date` (ngày học tính trên thiết bị lúc chấm). Lượt ôn lúc 02:00 phải được tính vào ngày học hôm trước. Đổi múi giờ hay giờ thiết bị không được tính lại dữ liệu quá khứ. | Phải có | Minh, V7 |

### 3.3 Kana

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-10 | Học bảng kana | Hệ thống phải hiển thị bảng hiragana và katakana, mỗi bộ gồm: 46 chữ cơ bản, 25 chữ âm đục và bán đục (dakuten, handakuten), 33 âm ghép (yōon). Mỗi chữ hoặc âm ghép là một thẻ. Mỗi chữ có cách đọc bằng chữ La-tinh. Người dùng chọn một chữ thì hệ thống phải hiển thị chữ đó và cách đọc. | Phải có | Hùng, V7 |
| FR-11 | Ôn kana theo FSRS | Hệ thống phải đưa kana vào lịch ôn FSRS như các thẻ khác. Người dùng đã chọn "đã biết kana" thì hệ thống không được tự đưa thẻ kana mới vào hàng đợi. | Phải có | Hùng, V7 |

### 3.4 Từ vựng

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-12 | Thẻ từ vựng | Hệ thống phải hiển thị thẻ từ vựng gồm: từ, cách đọc bằng kana, nghĩa tiếng Việt, và câu ví dụ nếu có dữ liệu (câu Tatoeba chỉ dùng nếu được đưa vào dữ liệu). Thẻ phải thuộc đúng cấp N5 hoặc N4 theo danh sách tanos. | Phải có | Lan, V7, V10 |
| FR-13 | Giới thiệu thẻ mới | Hệ thống phải đưa thẻ mới vào hôm nay theo mục tiêu hằng ngày ở FR-08. Hệ thống không được đưa quá số thẻ mới đã đặt trong một ngày học. Thẻ kana mới tính vào mục tiêu này. Thứ tự (sửa 19/11/2026, xem mục 9 điểm 24): nếu người học chưa biết kana thì giai đoạn đầu chỉ đưa thẻ hiragana cơ bản (46 chữ), chưa đưa kanji hay từ vựng; học hết 46 thẻ này thì sang giai đoạn xen kẽ. Giai đoạn xen kẽ: lặp theo vòng 1 kana : 1 kanji : 2 từ vựng : 1 ngữ pháp (sửa 28/11/2026, ADR-0009), mỗi loại theo thứ tự trong bộ thẻ (kana: các thẻ kana còn lại theo thứ tự bảng; kanji và từ vựng: theo thứ tự danh sách nguồn trong cấp; ngữ pháp: theo `level` của người học và `sort`). Nếu người học đã biết kana (FR-07) thì không có giai đoạn đầu và không có thẻ kana mới; xen kẽ 1 kanji : 2 từ vựng : 1 ngữ pháp. Khi một loại thẻ mới đã hết thì hệ thống lấy các loại còn lại, giữ tỉ lệ tương đối giữa chúng. Học thẻ mới là lượt ôn đầu tiên của thẻ: người học chấm 4 mức như thẻ khác, hệ thống khởi tạo trạng thái FSRS, ghi log và cộng +1 XP. Khi đạt mục tiêu, hệ thống phải thông báo đã xong mục tiêu thẻ mới. Ghi chú: bảng kana có 208 thẻ. Giai đoạn đầu (46 hiragana cơ bản) với mục tiêu 10 mất khoảng 5 ngày; người học có thể nâng mục tiêu lên đến 30. Phần kana còn lại học xen kẽ nên kéo dài hơn so với học liền một mạch. | Phải có | Lan, Minh |

### 3.5 Kanji

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-14 | Thẻ kanji | Hệ thống phải hiển thị thẻ kanji gồm: chữ, âm Hán Việt, nghĩa tiếng Việt, âm on, âm kun và từ ví dụ. Từ ví dụ lấy từ danh sách từ vựng N5–N4 của dự án có chứa kanji đó; không có thì hiển thị "Chưa có từ ví dụ". Kanji có nhiều âm Hán Việt thì hiển thị một âm chính (do tác giả chọn tay khi biên soạn trong số các âm của KANJIDIC2, vì KANJIDIC2 xếp âm theo bảng chữ cái) và các âm còn lại ở dạng phụ. Kanji thiếu âm Hán Việt phải hiển thị chữ "Đang bổ sung" và được đánh dấu để bổ sung, không hiển thị trường trống. | Phải có | Hùng, V6b, V7 |

### 3.6 Ôn tập FSRS

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-15 | Lên lịch FSRS 4 mức | Hệ thống phải lên lịch ôn kế tiếp bằng `ts-fsrs` theo 4 mức chấm: Lại (Again), Khó (Hard), Được (Good), Dễ (Easy). Hệ thống phải lưu trạng thái FSRS mới của thẻ sau mỗi lần chấm. Lịch được tính ở thiết bị bằng `ts-fsrs` ngay khi chấm (đáp ứng NFR-03) và gửi kèm lượt ôn lên máy chủ. | Phải có | V1, V7 |
| FR-16 | Hàng đợi ôn hôm nay | Khi bắt đầu phiên, hệ thống phải tạo hàng đợi gồm các thẻ đến hạn trong ngày học hiện tại (tối đa bằng giới hạn lượt ôn ở FR-08) và thẻ mới theo mục tiêu (FR-13), rồi tải toàn bộ hàng đợi về thiết bị. Khi chọn thẻ đến hạn cho hàng đợi, thẻ quá hạn lâu nhất được chọn trước. Thẻ vượt giới hạn không bị mất và giữ nguyên thời điểm đến hạn (không đổi `due`). Giới hạn chỉ áp cho thẻ đến hạn; thẻ mới tính riêng theo FR-13. Trong một phiên, thẻ đến hạn hiển thị trước, thẻ mới sau. Hệ thống phải cho biết số thẻ còn lại trong hàng đợi. | Phải có | Minh, Lan |
| FR-17 | Ghi log ôn | Hệ thống phải ghi một bản ghi log cho mỗi lượt ôn: mã lượt ôn (`review_id`), thẻ, mức chấm, `reviewed_at` (UTC), `study_date`, `session_id`, trạng thái thẻ trước và sau. `session_id` dùng để đo thời gian một phiên (lượt cuối trừ lượt đầu trong phiên). Ràng buộc duy nhất là (`user_id`, `review_id`). Bản ghi chỉ thuộc về người dùng đó. | Phải có | V8, V10 |
| FR-18 | Màn hình phiên ôn | Hệ thống phải hiển thị mặt trước thẻ, cho người dùng lật xem mặt sau, rồi chọn một trong 4 mức chấm. Sau khi chấm, hệ thống phải chuyển ngay sang thẻ kế tiếp; thẻ chấm "Lại" có thể xuất hiện lại trong cùng phiên. Hết hàng đợi, hệ thống phải hiển thị màn hình tổng kết phiên. | Phải có | Lan |

### 3.7 Trắc nghiệm

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-19 | Trắc nghiệm 4 lựa chọn | Hệ thống phải cho làm trắc nghiệm ngắn, mỗi câu có đúng 4 lựa chọn và đúng 1 đáp án. Dạng câu: từ → nghĩa và nghĩa → từ (thẻ từ vựng); kanji → âm Hán Việt (thẻ kanji). Kana không có trong trắc nghiệm MVP. Mỗi bài 10 câu; câu hỏi lấy từ thẻ đã học (có ít nhất một lượt ôn). Đáp án nhiễu lấy ngẫu nhiên từ toàn bộ bộ thẻ cùng loại, cùng cấp (kể cả thẻ chưa học), loại các lựa chọn có giá trị hiển thị trùng đáp án đúng (đồng âm, đồng nghĩa). Trắc nghiệm chỉ mở khi tạo được ít nhất 10 câu hợp lệ. Sau mỗi câu, hệ thống phải cho biết đúng hay sai và đáp án đúng. Trắc nghiệm cần mạng ở MVP; khi mất mạng, hệ thống báo theo FR-26 và không mở bài mới. | Phải có | V7 |
| FR-20 | Trắc nghiệm không ảnh hưởng FSRS | Hệ thống không được đổi trạng thái FSRS hay ghi log ôn của thẻ khi người dùng trả lời trắc nghiệm. Trắc nghiệm chỉ cộng XP theo FR-23. | Phải có | V7 |

### 3.8 Dashboard và động lực

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-21 | Dashboard | Hệ thống phải hiển thị trên trang chính: số thẻ đến hạn hôm nay, thời gian ôn ước tính (số thẻ trong hàng đợi × trung vị giây mỗi lượt ôn của người học trong 7 ngày, mặc định 20 giây khi chưa đủ dữ liệu, làm tròn lên theo phút), tiến độ thẻ mới so với mục tiêu, chuỗi ngày, tổng số ngày đã học, tổng XP và XP hôm nay, và đếm ngược ngày thi nếu có. Từ trang này người dùng phải vào được phiên ôn trong một thao tác bấm. | Phải có | Lan, V7 |
| FR-22 | Chuỗi ngày | Hệ thống phải tính một ngày học (theo `study_date`) là "có học" khi có ít nhất một lượt ôn; học thẻ mới cũng là một lượt ôn (xem FR-13). Hôm nay chưa học nhưng hôm qua có học thì chuỗi vẫn giữ nguyên. Chuỗi về 0 chỉ khi đã qua trọn một ngày học không có lượt ôn nào. Hệ thống phải hiển thị "tổng số ngày đã học" là con số chính, nổi bật hơn chuỗi, và không được trừ tổng này khi mất chuỗi. Hệ thống không gửi thông báo đẩy. | Phải có | Minh, V6d |
| FR-23 | Tính XP | Hệ thống phải cộng XP: +1 cho mỗi thẻ đã ôn trong một ngày học (nhiều lượt cùng thẻ cùng ngày chỉ tính một lần; gồm lượt đầu khi học thẻ mới), +1 cho mỗi câu trắc nghiệm đúng, +5 khi số thẻ mới đã học trong ngày học (theo `study_date`) đạt hoặc vượt mục tiêu hiện tại. Mốc +5 chỉ cộng tối đa một lần mỗi ngày học; hệ thống phải lưu mốc đã nhận. Hệ thống không có bảng xếp hạng. | Phải có | V6d, V7 |
| FR-24 | Đếm ngược ngày thi | Hệ thống phải hiển thị số ngày còn lại đến ngày thi nếu người dùng đã đặt. Ngày thi là hôm nay thì hệ thống phải hiển thị "Hôm nay thi". Chưa đặt thì hệ thống phải không hiển thị mục này. Quá ngày thi thì hệ thống phải mời đặt ngày mới hoặc xóa. | Nên có | Lan, V7 |

### 3.9 PWA và mất mạng

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-25 | Cài PWA | Hệ thống phải đáp ứng điều kiện cài đặt PWA: manifest hợp lệ, biểu tượng, chạy qua HTTPS, service worker. Người dùng phải cài được lên màn hình chính trên Chrome Android và Chrome/Edge máy tính. Trên Safari iOS, hệ thống phải hướng dẫn cách thêm vào màn hình chính. | Phải có | Lan, V7, V10 |
| FR-26 | Báo trạng thái mất mạng | Hệ thống phải phát hiện mất kết nối và hiển thị thông báo rõ ràng trên mọi màn hình cần mạng. Hệ thống coi là mất mạng khi trình duyệt báo offline hoặc một yêu cầu tới máy chủ không phản hồi trong 10 giây. Khi có mạng lại, hệ thống phải tự ẩn thông báo. | Phải có | Lan, V10 |
| FR-27 | Lưu cục bộ và gửi lại | Khi mất mạng giữa phiên ôn, hệ thống phải giữ phiên đang mở và lưu kết quả các lượt ôn trên thiết bị. Khi có mạng, hệ thống phải tự gửi lại, thử lại với khoảng chờ tăng dần. Mỗi lượt ôn phải có mã định danh duy nhất (`review_id`) do thiết bị tạo. Ràng buộc duy nhất là (`user_id`, `review_id`); gửi lặp cùng mã không được tạo bản ghi log trùng. Máy chủ phải lấy `user_id` từ phiên đăng nhập, không tin `user_id` trong dữ liệu gửi lên. Máy chủ phải kẹp `reviewed_at` ở tương lai về thời điểm máy chủ (`least(reviewed_at, now())`, migration `20261207000001`), không từ chối vì lệch đồng hồ. Máy chủ phải từ chối lượt ôn cho thẻ không tồn tại hoặc thẻ không còn xuất bản (migration `20261214000001`), hoặc có `study_date` lệch quá 2 ngày so với ngày UTC của `reviewed_at`; lượt bị từ chối không làm hỏng cả lô. Khi một lô gửi lỗi, hàng chờ tách và gửi từng lượt, rồi báo cho người dùng những lượt bị từ chối. Khi offline mà access token đã hết hạn, nếu trên máy còn phiên đang chờ làm mới (lỗi mạng) và đúng một người dùng đã vào app trên máy này, app cho ôn tiếp; lượt chấm giữ trong IndexedDB và chỉ gửi khi có phiên thật của đúng người đó. Máy chủ tự xác định lượt nào là lượt đầu của thẻ (thẻ mới), không tin cờ do thiết bị gửi. MVP coi mỗi người dùng ôn trên một thiết bị tại một thời điểm; nếu cùng một thẻ có lượt ôn từ hai thiết bị thì log giữ cả hai, trạng thái thẻ lấy theo lượt có `reviewed_at` mới hơn. Lượt ôn offline gửi muộn vẫn tính theo `study_date` lúc chấm. | Phải có | Lan, V10 |
| FR-28 | Không tải thẻ mới khi offline | Khi mất mạng, hệ thống không được tải thẻ ngoài phiên đã tải. Hệ thống phải báo rõ lý do và cho người dùng tiếp tục ôn các thẻ trong phiên đã tải. Mở lại app khi vẫn offline thì hệ thống tiếp tục phiên đã lưu nếu cùng tài khoản và cùng ngày học. Nếu lúc đó access token đã hết hạn, hệ thống vẫn cho ôn tiếp khi máy còn phiên đang chờ làm mới (lỗi mạng) và đúng một người dùng đã vào app trên máy này (xem FR-27); máy không còn phiên thì chuyển về trang đăng nhập hoặc giới thiệu. | Phải có | V10 |
| FR-30 | Dữ liệu cục bộ theo tài khoản | Hệ thống phải gắn `user_id` vào mọi bản ghi lưu trên thiết bị (phiên ôn, lượt ôn chưa gửi) và chỉ gửi khi `user_id` khớp phiên đăng nhập hiện tại. Đăng xuất khi còn lượt ôn chưa gửi: hệ thống phải cảnh báo; nếu có mạng thì gửi trước khi đăng xuất; nếu người dùng vẫn đăng xuất khi offline thì xóa dữ liệu cục bộ đó (chấp nhận mất lượt chưa gửi, ưu tiên riêng tư trên máy dùng chung). Đăng xuất khi offline vẫn xóa dữ liệu cục bộ của người đó và phiên trên máy; refresh token phía máy chủ còn hiệu lực tới khi hết hạn. Đăng xuất và xóa tài khoản đều phải xóa toàn bộ dữ liệu cục bộ của tài khoản. Service worker không cache dữ liệu cá nhân (ADR-0004), chỉ vỏ app, media và âm thanh. | Phải có | Lan, V10 |

### 3.10 Nguồn dữ liệu

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-29 | Trang nguồn dữ liệu | Hệ thống phải có trang "Nguồn dữ liệu và giấy phép", mở được từ menu mà không cần đăng nhập. Trang chỉ liệt kê nguồn thực sự dùng: JMdict và KANJIDIC2 (EDRDG, CC BY-SA), danh sách từ vựng của Jonathan Waller tại tanos.co.uk (CC BY theo nguồn thứ cấp, chưa đọc được trang gốc), câu ví dụ Tatoeba (CC BY, chỉ khi được đưa vào dữ liệu), nghĩa tiếng Việt do dự án tự biên soạn, kèm ngày tải dữ liệu. Trang phải nêu rõ dữ liệu dẫn xuất từ JMdict/KANJIDIC2 theo CC BY-SA, tách khỏi giấy phép MIT của mã nguồn. | Phải có | V7, V10 |

### 3.11 Ngữ pháp

Thêm 28/11/2026 theo ADR-0009 (`docs/adr/0009-ngu-phap.md`). Chuyển từ mã tạm FR-D1..D5 (mục 10).

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-31 | Bài học ngữ pháp | (Mã tạm cũ FR-D1, FR-D2.) Hệ thống phải có trang `/ngu-phap` liệt kê điểm ngữ pháp theo cấp (N5 trước; N4 ở đợt sau), kèm trạng thái đã học/chưa học theo `card_states` của người dùng, và trang `/ngu-phap/[id]` cho từng điểm gồm: giải thích bằng tiếng Việt, mẫu câu, nghĩa, ghi chú, ví dụ có furigana (cú pháp `漢字[かな]` trong dữ liệu) và nút phát âm (giai đoạn C). Ví dụ do tác giả tự soạn, chỉ dùng từ vựng trong danh sách N5 ở đợt này. Nội dung đọc từ CSDL lúc chạy nên cần mạng; khi mất mạng hệ thống báo theo FR-26. | Phải có | Lan, `docs/00-plan.md` GĐ D |
| FR-32 | Luyện tập chọn đáp án | (Mã tạm cũ FR-D3.) Trang bài học phải có phần luyện tập điền chỗ trống: câu có "＿＿", 4 lựa chọn, đúng 1 đáp án; sau mỗi câu cho biết đúng hay sai, đáp án đúng và nghĩa tiếng Việt của câu. Phần luyện tập này không đổi trạng thái FSRS, không ghi log ôn và không cộng XP (ở lượt này). | Phải có | `docs/00-plan.md` GĐ D |
| FR-33 | Thẻ ngữ pháp trong lịch ôn | (Mã tạm cũ FR-D4.) Mỗi điểm ngữ pháp là MỘT thẻ FSRS (loại `grammar`, `card_id = grammar:<id>`), không phải mỗi câu bài tập. Mỗi lần ôn hiển thị một câu điền chỗ trống chọn ngẫu nhiên từ kho bài tập của điểm đó; người học tự chấm 4 mức như thẻ khác (FR-15, FR-18), không gõ đáp án. Thẻ mới lần đầu hiện bài học ngắn (mẫu câu, nghĩa, một ví dụ) trước câu bài tập. Thẻ ngữ pháp được đưa vào thẻ mới theo thứ tự ở FR-13 và tuân theo FR-16, FR-17, FR-23 như mọi thẻ. | Phải có | `docs/00-plan.md` GĐ D |
| FR-34 | Trạng thái nháp/đã duyệt | (Mã tạm cũ FR-D5.) Mỗi điểm ngữ pháp có trạng thái `nhap` hoặc `duyet`. Môi trường dev hiển thị cả hai; môi trường prod chỉ hiển thị và chỉ đưa vào hàng đợi thẻ mới các điểm `duyet`. | Phải có | `docs/00-plan.md` GĐ D |
| FR-35 | Nguồn và bản quyền nội dung ngữ pháp | Nội dung ngữ pháp tự soạn, giấy phép CC BY-SA 4.0 như phần `data/` khác; không chép giáo trình có bản quyền (ví dụ Minna no Nihongo) hay đề JLPT thật. Trang FR-29 phải nêu nguồn nội dung ngữ pháp là do dự án tự biên soạn. | Phải có | NFR-23, `docs/01-vision.md` |

### 3.12 Đọc hiểu

Thêm 29/11/2026 theo ADR-0010 (`docs/adr/0010-doc-hieu.md`). Chuyển từ mã tạm FR-E1..E4 (mục 10).

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-36 | Danh sách bài đọc | (Mã tạm cũ FR-E1.) Hệ thống phải có trang `/doc` liệt kê bài đọc theo cấp N5 và N4, mặc định theo cấp trong hồ sơ. Mỗi thẻ bài hiển thị tiêu đề tiếng Nhật (có furigana), tiêu đề tiếng Việt, chủ đề, số câu hỏi và trạng thái của người dùng ("Đã làm 2/3" theo lượt tính điểm tốt nhất, hoặc chưa làm). Nội dung đọc từ CSDL lúc chạy nên cần mạng; khi mất mạng hệ thống báo theo FR-26. | Phải có | `docs/00-plan.md` GĐ E |
| FR-37 | Trình đọc | (Mã tạm cũ FR-E2.) Trang `/doc/[id]` phải hiển thị bài theo đoạn và câu, với: nút bật/tắt furigana (mặc định bật) và nút bật/tắt bản dịch tiếng Việt (mặc định tắt), cả hai lưu trên thiết bị; chạm một câu để hiện hoặc ẩn bản dịch riêng câu đó; nút phát âm từng câu và "Nghe cả bài" (giai đoạn C; ẩn khi thiết bị không có giọng `ja-JP`); danh sách từ vựng của bài (từ, cách đọc, nghĩa tiếng Việt). | Phải có | `docs/00-plan.md` GĐ E, ADR-0008 |
| FR-38 | Câu hỏi hiểu bài | (Mã tạm cũ FR-E3.) Cuối mỗi bài có đúng 3 câu hỏi, mỗi câu 4 lựa chọn và đúng 1 đáp án. Câu hỏi tiếng Nhật có furigana theo nút furigana, bản tiếng Việt theo nút bản dịch. Khi người học nộp bài, hệ thống phải chấm ngay trên thiết bị (phản hồi theo NFR-03), cho biết từng câu đúng hay sai, đáp án đúng và lời giải thích bằng tiếng Việt. Người học làm lại được. Bài đọc không đổi trạng thái FSRS và không ghi log ôn. | Phải có | `docs/00-plan.md` GĐ E |
| FR-39 | Lưu kết quả và XP | Sau khi nộp, hệ thống phải gửi đáp án qua RPC `submit_reading`; máy chủ chấm lại từ đáp án đã lưu và ghi một lượt tính điểm cho mỗi (người dùng, bài, `study_date`). Làm lại trong cùng ngày học không ghi thêm và không cộng thêm XP; hệ thống trả điểm đã lưu. XP cộng +1 cho mỗi câu đúng của lượt tính điểm (FR-23). Bài đọc không tính vào ngày học và chuỗi ngày (FR-22). Khi mất mạng hoặc gửi lỗi, hệ thống vẫn hiện kết quả chấm ở máy, báo rõ "Chưa lưu được kết quả, cần mạng" và có nút thử lại; hệ thống không lưu hàng đợi gửi lại (khác FR-27). Máy chủ lấy `user_id` từ phiên đăng nhập, từ chối bài không tồn tại hoặc chưa duyệt, số đáp án không khớp số câu hỏi, và `study_date` lệch quá 2 ngày so với ngày UTC hiện tại. | Phải có | FR-23, ADR-0003, ADR-0010 |
| FR-40 | Nội dung bài đọc: nguồn, nháp/duyệt, kanji theo cấp | Bài đọc do tác giả tự soạn, giấy phép CC BY-SA 4.0 như phần `data/` khác; không chép đề JLPT thật hay giáo trình có bản quyền. Trang FR-29 phải nêu nguồn nội dung bài đọc là do dự án tự biên soạn. Mỗi bài có trạng thái `nhap` hoặc `duyet`: dev hiển thị cả hai, prod chỉ hiển thị bài `duyet`. Bài N5 chỉ dùng kanji cấp N5, bài N4 dùng kanji N5 và N4; chữ ngoài danh sách viết bằng kana; công cụ kiểm tra dữ liệu phải báo lỗi khi vi phạm. | Phải có | NFR-23, `docs/01-vision.md`, ADR-0010 |

### 3.13 Nghe hội thoại

Thêm 30/11/2026 theo ADR-0011 (`docs/adr/0011-nghe-hoi-thoai.md`). Chuyển từ mã tạm FR-F1..F3 (mục 10). Bài nghe dùng chung bảng `reading_passages` (cột `kind = 'listening'`), `reading_attempts` và RPC `submit_reading` với bài đọc (mục 3.12).

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-41 | Danh sách bài nghe | Hệ thống phải có trang `/nghe` liệt kê bài nghe theo cấp N5 và N4, mặc định theo cấp trong hồ sơ. Mỗi thẻ bài hiển thị tiêu đề tiếng Nhật (có furigana), tiêu đề tiếng Việt, chủ đề, số người nói và trạng thái của người dùng ("Đã làm 2/3" theo lượt tính điểm tốt nhất, hoặc chưa làm). `/doc` chỉ liệt kê bài đọc; mở bài sai loại thì chuyển sang route đúng. Nội dung đọc từ CSDL lúc chạy nên cần mạng; khi mất mạng hệ thống báo theo FR-26. | Phải có | `docs/00-plan.md` GĐ F, ADR-0011 |
| FR-42 | Trình phát hội thoại | (Mã tạm cũ FR-F1.) Trang `/nghe/[id]` phải hiển thị tiêu đề, bối cảnh một câu tiếng Việt và danh sách người nói (tên và vai). Nút "Phát hội thoại" / "Dừng" đọc lần lượt từng câu bằng `speechSynthesis` giọng `ja-JP`; mỗi người nói một cao độ khác nhau (người 1: 1.0, người 2: 1.3, người 3: 0.8). Người học chọn tốc độ "Chậm" (0.75) hoặc "Thường" (0.95), lưu trên thiết bị. Khi đang phát, trang hiện "Đang nói: <tên>" mà không lộ chữ. Lời thoại ẩn mặc định; nút "Hiện lời thoại" (lưu trên thiết bị) hiện lời thoại dạng bong bóng theo người nói, furigana và bản dịch theo nút chung với FR-37, câu đang phát được tô nền, mỗi câu có nút phát riêng. Danh sách từ vựng của bài như FR-37. Hệ thống không thu âm và không gửi văn bản phát ra máy chủ của dự án. | Phải có | `docs/00-plan.md` GĐ F, ADR-0008, ADR-0011 |
| FR-43 | Câu hỏi nghe | (Mã tạm cũ FR-F2, F3.) Mỗi bài nghe có đúng 3 câu hỏi, mỗi câu 4 lựa chọn, đúng 1 đáp án, trả lời được bằng tai. Hệ thống chấm ngay trên thiết bị (NFR-03), cho biết từng câu đúng hay sai, đáp án đúng và lời giải thích tiếng Việt; người học làm lại được. Sau khi nộp, lời thoại tự mở. Kết quả lưu qua RPC `submit_reading` với cùng quy tắc FR-39: một lượt tính điểm mỗi (người dùng, bài, `study_date`), +1 XP mỗi câu đúng, không tính ngày học và chuỗi ngày, không đổi trạng thái FSRS, mất mạng thì báo "Chưa lưu được kết quả, cần mạng" và có nút thử lại. | Phải có | FR-23, FR-39, ADR-0011 |
| FR-44 | Thiết bị không có giọng tiếng Nhật | (Mã tạm cũ FR-C2 áp dụng cho bài nghe.) Khi thiết bị không có giọng `ja-JP`, trang `/nghe/[id]` phải báo rõ "Thiết bị chưa có giọng tiếng Nhật" kèm hướng dẫn cài giọng ngắn (như mục Âm thanh trong Cài đặt), ẩn các nút phát và hiện sẵn lời thoại để người học vẫn đọc được. Câu hỏi vẫn làm được. | Phải có | FR-42, ADR-0008, ADR-0011 |

Nội dung bài nghe: do tác giả tự soạn trong `data/vi/listening/`, CC BY-SA 4.0, mỗi bài 2–3 người nói, cùng trạng thái `nhap`/`duyet` và quy tắc kanji theo cấp như FR-40; trang FR-29 nêu nguồn là do dự án tự biên soạn. Các quy tắc này được áp dụng theo FR-40 và validator, không đánh mã riêng.

### 3.14 Nói và kaiwa

Thêm 30/11/2026 theo ADR-0012 (`docs/adr/0012-noi-kaiwa.md`). Chuyển từ mã tạm FR-G1..G5 (mục 10). Shadowing dùng lại bài nghe (mục 3.13). Giai đoạn này không chấm điểm nói, không XP, không gửi âm thanh lên máy chủ.

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-45 | Trang Nói | Hệ thống phải có trang `/noi` gồm hai khối: "Nói theo" (danh sách bài nghe theo tab N5 và N4, mặc định theo cấp trong hồ sơ, mỗi bài hiển thị số câu đã luyện trên tổng số câu) và "Kaiwa" (liên kết tới `/kaiwa`). Thanh bên có mục "Nói" sau "Nghe"; thanh đáy giữ 4 mục; trang chính có ô "Luyện nói". Nội dung đọc từ CSDL lúc chạy nên cần mạng; khi mất mạng hệ thống báo theo FR-26. | Phải có | `docs/00-plan.md` GĐ G, ADR-0012 |
| FR-46 | Nói theo (shadowing) | (Mã tạm cũ FR-G1.) Trang `/noi/[id]` hiển thị từng câu thoại của một bài nghe, một câu mỗi thẻ: người nói, câu tiếng Nhật có furigana và bản dịch theo hai nút bật/tắt chung với FR-37. Mỗi câu có: "Nghe mẫu" (`speechSynthesis` giọng `ja-JP`, cách đọc lấy từ ruby, cao độ theo người nói như FR-42, tốc độ Chậm 0.75 hoặc Thường 0.95 dùng chung với `/nghe`), "Ghi" và "Dừng" (hiện đếm giây, chỉ báo đang ghi không chỉ dựa vào màu), "Nghe lại", "So sánh" (phát mẫu rồi bản của người học), "Câu trước" và "Câu sau", và dấu "đã luyện" lưu cục bộ. Dùng được bằng bàn phím. Không chấm điểm, không XP, không gửi gì lên máy chủ. Khi thiết bị không có giọng `ja-JP`, xử lý như FR-44: báo rõ và hiện chữ; nút Nghe mẫu và So sánh ẩn. | Phải có | `docs/00-plan.md` GĐ G, FR-42, FR-44, ADR-0008, ADR-0012 |
| FR-47 | Ghi âm cục bộ, quyền micro và xóa bản ghi | (Mã tạm cũ FR-G2, G3, G5.) Hệ thống chỉ xin quyền micro khi người học bấm "Ghi", dừng mọi track micro sau khi ghi, và tự dừng ở 20 giây mỗi bản. Bản ghi chỉ lưu trong IndexedDB của thiết bị, khóa theo người dùng, nguồn (`noi` hoặc `kaiwa`), mã bài và số câu; mỗi khóa giữ bản mới nhất; tổng tối đa 60 bản, vượt thì xóa bản cũ nhất. Hệ thống không tải bản ghi lên máy chủ, không gửi tới dịch vụ ngoài. Cạnh nút Ghi có dòng "Bản ghi chỉ lưu trên máy này, không tải lên". Khi bị từ chối quyền hoặc thiết bị không hỗ trợ ghi âm (`MediaRecorder`, `getUserMedia`), hệ thống báo rõ lý do và hướng dẫn ngắn; phần nghe mẫu vẫn dùng được. Người học xóa từng bản bằng nút xóa, hoặc dùng "Xóa mọi bản ghi âm trên máy này" trong Cài đặt (hiện số bản). Đăng xuất và xóa tài khoản xóa mọi bản ghi (FR-03, FR-30, FR-05). | Phải có | `docs/00-plan.md` GĐ G, ADR-0008, ADR-0012, NFR-15, NFR-17 |
| FR-48 | Kaiwa theo kịch bản | (Mã tạm cũ FR-G4.) Trang `/kaiwa` liệt kê kịch bản theo cấp N5 và N4; trang `/kaiwa/[id]` hiển thị bối cảnh, vai của người học và khung chat. Lượt của người kia tự đọc bằng `speechSynthesis` khi tới, có nút đọc lại. Đến lượt người học, hệ thống hiện đúng 3 lựa chọn dạng nút (furigana và bản dịch theo nút chung). Chọn sai thì đánh dấu, hiện giải thích bằng tiếng Việt và cho chọn lại đến khi đúng; chọn đúng thì câu vào khung chat, được đọc mẫu, có nút "Ghi lại câu này" (tùy chọn, theo FR-47) và nút "Tiếp". Hết kịch bản, hệ thống hiện số lượt chọn đúng ngay lần đầu và nút "Luyện lại". Kaiwa không cộng XP, không tính ngày học hay chuỗi ngày, không đổi FSRS; trạng thái "đã hoàn thành" chỉ lưu cục bộ theo người dùng. Phản hồi sau khi chọn trong ≤160ms (NFR-03). Khi thiết bị không có giọng `ja-JP`, xử lý như FR-44 (báo rõ, hiện chữ). | Phải có | `docs/00-plan.md` GĐ G, FR-44, FR-47, ADR-0012 |
| FR-49 | Nội dung kaiwa: nguồn, nháp/duyệt, luật | Kịch bản kaiwa do tác giả tự soạn trong `data/vi/kaiwa/<level>/<NN>-<slug>.json`, giấy phép CC BY-SA 4.0, lưu bảng `kaiwa_scripts` chỉ đọc; trang FR-29 nêu nguồn là do dự án tự biên soạn. Mỗi kịch bản có trạng thái `nhap` hoặc `duyet`: dev hiển thị cả hai, prod chỉ hiển thị kịch bản `duyet`. Công cụ kiểm tra dữ liệu phải báo lỗi khi vi phạm: kịch bản có 6–16 lượt; đúng 2 người nói (`p` và `u`, tên không có kanji); 3–6 lượt của người học, không có hai lượt liền nhau; mỗi lượt của người học có đúng 3 phương án khác nhau, đúng 1 phương án đúng, mỗi phương án có ruby, bản dịch và giải thích; ruby khớp chữ gốc, kanji theo cấp như FR-40, chuẩn hóa NFC. Phương án sai phải là lỗi người Việt hay mắc (sai trợ từ, sai kính ngữ, trả lời lạc đề, chia sai thì) và câu đúng phụ thuộc lượt ngay trước. | Phải có | NFR-23, FR-40, ADR-0012 |

### 3.15 Thi thử

Thêm 01/12/2026. Mô phỏng cấu trúc phần thi JLPT bằng nội dung đã có trong ứng dụng; không dùng đề thật, không gọi là đề chính thức, không quy đổi thang điểm JLPT. Bản này không ghi cơ sở dữ liệu và không cộng XP.

| Mã | Tên | Mô tả | Ưu tiên | Nguồn |
|---|---|---|---|---|
| FR-50 | Thi thử N5/N4 | Hệ thống phải có trang `/thi-thu` (cần đăng nhập) và một thẻ lối vào ở đầu trang `/trac-nghiem`. Màn bắt đầu cho chọn cấp N5 hoặc N4 (mặc định theo cấp trong hồ sơ), nêu cấu trúc và thời gian 40 phút, hiện 5 lần thi gần nhất. Đề gồm 4 phần, lấy từ nội dung đã published của đúng cấp, không lặp câu, chọn ngẫu nhiên theo seed của lần thi (cùng seed thì cùng đề): (1) Chữ và từ vựng 12 câu, gồm 6 câu cách đọc của từ có kanji và 6 câu nghĩa của từ; (2) Ngữ pháp 8 câu điền chỗ trống từ các điểm khác nhau; (3) Đọc hiểu 2 bài với đủ câu hỏi; (4) Nghe 2 bài, mỗi bài phát tối đa 2 lần, không hiện lời thoại khi đang làm. Lựa chọn được trộn thứ tự. Thiếu nội dung ở một phần thì phần đó ít câu hơn và màn bắt đầu báo rõ, không lỗi. Khi làm bài: mỗi phần một màn, quay lại phần trước được, không hiện đúng/sai, đồng hồ đếm ngược 40 phút luôn hiện (trình đọc màn hình chỉ được báo ở mốc 5 phút và 1 phút), hết giờ tự nộp, nộp bài có hộp xác nhận nêu số câu chưa làm, cảnh báo khi rời trang, tiến độ (đáp án, seed, giờ bắt đầu, số lần đã nghe) lưu trong localStorage gắn người dùng để tải lại không mất bài; mở lại khi đã quá giờ thì nộp luôn. Kết quả cho điểm từng phần và tổng (đúng/tổng, %), phần có tỷ lệ thấp nhất kèm liên kết tới trang học tương ứng, và xem lại từng câu (đáp án đã chọn, đáp án đúng đánh dấu bằng chữ, giải thích, lời thoại bài nghe). Lịch sử tối đa 10 lần lưu trong localStorage gắn người dùng, bị xóa khi đăng xuất và xóa tài khoản (FR-03, FR-30). | Phải có | FR-19, FR-23, FR-31, FR-36, FR-41, NFR-03, NFR-15 |

Tổng cộng 50 yêu cầu chức năng (30 của MVP, 5 của giai đoạn D, 5 của giai đoạn E, 4 của giai đoạn F, 5 của giai đoạn G, 1 của thi thử).

## 4. Yêu cầu phi chức năng

Mỗi yêu cầu có tiêu chí đo được và cách kiểm.

### 4.1 Hiệu năng

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-01 | Trang chính và màn hình phiên ôn tải nhanh. | LCP ≤ 2,5 giây trên 4G mô phỏng (Lighthouse). | Phải có |
| NFR-02 | Điểm hiệu năng tổng thể. | Lighthouse hiệu năng ≥ 90 trên các trang chính. | Phải có |
| NFR-03 | Chấm thẻ phản hồi tức thì. | Từ lúc bấm mức chấm đến lúc hiện thẻ kế tiếp ≤ 200 ms trên thiết bị thử (Chrome DevTools giả lập CPU chậm 4 lần), không chờ mạng. | Phải có |

### 4.2 Khả năng truy cập

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-04 | Tuân thủ WCAG 2.1 mức AA. | Không có lỗi mức AA khi kiểm bằng công cụ tự động và duyệt tay các trang: đăng ký, đăng nhập, khởi đầu, dashboard, phiên ôn, trắc nghiệm, cài đặt, nguồn dữ liệu. | Phải có |
| NFR-05 | Điểm khả năng truy cập. | Lighthouse khả năng truy cập ≥ 95. | Phải có |
| NFR-06 | Dùng được bằng bàn phím. | Mọi chức năng ở phần 3 thực hiện được chỉ bằng bàn phím. Thứ tự focus hợp lý, focus luôn nhìn thấy. Phiên ôn có phím tắt: phím cách (Space) lật thẻ; phím 1, 2, 3, 4 chọn Lại, Khó, Được, Dễ. | Phải có |
| NFR-07 | Cỡ chữ. | Chữ thân 16px. Chữ phụ tối thiểu 14px. | Phải có |
| NFR-08 | Vùng bấm. | Mọi phần tử bấm được có kích thước tối thiểu 44×44px. | Phải có |
| NFR-09 | Tương phản màu. | Chữ thường tỉ lệ tương phản ≥ 4,5:1; chữ lớn và thành phần giao diện ≥ 3:1. | Phải có |

### 4.3 Hiển thị tiếng Việt và tiếng Nhật

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-10 | Font hiển thị đúng. | Chữ tiếng Việt có dấu và kana, kanji hiển thị đúng, không ra ô vuông, trên cả bốn trình duyệt ở mục 2.4. Font phải hỗ trợ cả hai bộ chữ hoặc có font dự phòng. | Phải có |
| NFR-11 | Đánh dấu ngôn ngữ. | Đoạn tiếng Nhật có `lang="ja"`; trang có `lang="vi"`. Kiểm bằng kiểm tra HTML tự động. | Phải có |

### 4.4 Bảo mật

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-12 | RLS cho dữ liệu người dùng. | Mọi bảng dữ liệu người dùng bật RLS theo `user_id = auth.uid()`. Bảng người dùng được ghi trực tiếp (cài đặt) có chính sách cả `USING` và `WITH CHECK`, để không ghi được `user_id` của người khác. Bảng dữ liệu học (trạng thái thẻ, log ôn, kết quả trắc nghiệm, mốc XP) chỉ cho đọc; mọi ghi đi qua hàm máy chủ lấy `user_id` từ phiên đăng nhập. Test: người dùng A đọc hoặc ghi dữ liệu của người dùng B đều bị từ chối. Bảng từ điển chỉ đọc cho mọi người, không ai ghi được từ trình duyệt. | Phải có |
| NFR-13 | Không khóa bí mật ở trình duyệt. | Mã nguồn và gói gửi về trình duyệt không chứa khóa service role hay khóa bí mật khác. Kiểm bằng quét repo và gói build. | Phải có |
| NFR-14 | Quản lý mật khẩu. | Mật khẩu do Supabase Auth quản lý. Ứng dụng không lưu hay ghi log mật khẩu. | Phải có |
| NFR-24 | Giới hạn tần suất (rate limit). | Đăng ký, đăng nhập, gửi lại email xác nhận và quên mật khẩu đều có giới hạn tần suất, dùng giới hạn của Supabase Auth. Test: gửi liên tiếp vượt ngưỡng thì bị từ chối tạm thời kèm thông báo. | Phải có |

### 4.5 Quyền riêng tư

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-15 | Dữ liệu tối thiểu. | Dữ liệu người dùng chỉ gồm: email, trạng thái thẻ FSRS, log ôn (gồm mã lượt ôn, `study_date`, `session_id`), cài đặt (cấp, kana, ngày thi, mục tiêu, giới hạn ôn, thời điểm hoàn tất khởi đầu), số câu đúng của mỗi bài trắc nghiệm, đáp án đã chọn và số câu đúng của mỗi bài đọc (mỗi bài mỗi ngày học), và mốc +5 XP đã nhận. XP, chuỗi và tổng ngày học được tính từ các dữ liệu trên. Bản ghi âm luyện nói (FR-47) và tiến độ shadowing, kaiwa chỉ nằm trên thiết bị (IndexedDB, `localStorage`), không phải dữ liệu máy chủ và không được gửi đi; đăng xuất và xóa tài khoản xóa chúng. Log ôn có thể lưu kèm trạng thái thẻ trước/sau và thời điểm máy chủ nhận. Kiểm bằng rà soát lược đồ CSDL. | Phải có |
| NFR-16 | Thống kê truy cập. | Chỉ dùng cookie và lưu trữ cần thiết cho đăng nhập; không cookie theo dõi và không có dịch vụ quảng cáo. Kiểm bằng xem cookie, lưu trữ cục bộ và yêu cầu mạng của trang. | Phải có |
| NFR-17 | Xóa hết dữ liệu. | Sau khi xóa tài khoản, bản ghi trong `auth.users` và mọi bảng dữ liệu theo người dùng đó trả về 0 dòng, và dữ liệu cục bộ trên thiết bị đã bị xóa. Giới hạn: bản sao lưu của Supabase còn giữ dữ liệu đến khi bản sao lưu hết hạn theo chu kỳ của nhà cung cấp. | Phải có |
| NFR-25 | Giám sát lỗi không lộ dữ liệu cá nhân. | Sentry chỉ dùng để ghi lỗi; không gửi email, nội dung thẻ hay dữ liệu ôn; tắt ghi lại phiên (session replay). Kiểm bằng cấu hình Sentry và xem nội dung gửi đi. | Phải có |

### 4.6 Độ tin cậy

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-18 | Không mất kết quả ôn khi mất mạng. | Test E2E: tắt mạng giữa phiên, chấm N thẻ, bật mạng lại; cả N lượt ôn xuất hiện trong log trên máy chủ. | Phải có |
| NFR-19 | Gửi lại idempotent. | Ràng buộc duy nhất là (`user_id`, `review_id`); máy chủ lấy `user_id` từ phiên đăng nhập, không tin `user_id` trong dữ liệu gửi lên. Test: gửi cùng một lượt ôn hai lần trở lên thì máy chủ chỉ có một bản ghi log; gửi lượt ôn mang `user_id` của người khác thì không ghi được vào dữ liệu của người đó. | Phải có |

### 4.7 Tương thích

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-20 | Chạy trên môi trường ở mục 2.4. | Các luồng chính chạy đúng trên Chrome Android, Safari iOS, Chrome và Edge máy tính (2 phiên bản gần nhất), màn hình từ 360px, không cuộn ngang. | Phải có |

### 4.8 Khả năng bảo trì

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-21 | Unit test logic lõi. | Có test Vitest cho: lịch FSRS (4 mức), tính chuỗi ngày, tính XP, ranh giới 4:00. Test chạy trong CI cho mỗi lần push, mọi nhánh. | Phải có |
| NFR-22 | E2E luồng chính. | Có test Playwright (Chromium) cho: đăng ký/đăng nhập, chọn cấp, phiên ôn, trắc nghiệm, mất mạng rồi gửi lại, xóa tài khoản. | Phải có |

### 4.9 Giấy phép

| Mã | Yêu cầu | Tiêu chí đo | Ưu tiên |
|---|---|---|---|
| NFR-23 | Ghi nguồn dữ liệu. | Mỗi nguồn dữ liệu có giấy phép và mức kiểm chứng được ghi lại, và xuất hiện trên trang FR-29 với tên tác giả, giấy phép và ngày tải. Danh sách tanos ghi "CC BY theo nguồn thứ cấp, chưa đọc được trang gốc" (xem `docs/01-vision.md` mục 10). Không có dữ liệu không rõ giấy phép trong repo. | Phải có |

Tổng cộng 25 yêu cầu phi chức năng.

## 5. Use case

Tác nhân chung là "Người học". Mọi use case, trừ UC-01 và phần đăng nhập, giả định người học đã đăng nhập.

### UC-01 Bắt đầu sử dụng

- Tác nhân: Người học mới (ví dụ Hùng).
- Tiền điều kiện: có email dùng được; chưa có tài khoản.
- Luồng chính:
  1. Người học mở trang đăng ký, nhập email và mật khẩu.
  2. Hệ thống gửi email xác nhận.
  3. Người học bấm liên kết xác nhận trong email.
  4. Hệ thống đưa người học đến màn chọn cấp bắt đầu (N5 hoặc N4).
  5. Người học chọn cấp và trả lời "đã biết kana chưa".
  6. Người học xem hoặc giữ mặc định mục tiêu hằng ngày (10 thẻ mới) và giới hạn ôn (100), có thể đặt ngày thi.
  7. Hệ thống mở bài đầu tiên: bảng kana nếu chưa biết kana, ngược lại là thẻ từ vựng mới đầu tiên.
- Luồng thay thế và ngoại lệ:
  - 2a. Email đã đăng ký: hệ thống hiển thị cùng thông báo "kiểm tra hộp thư" như bước 2, không tạo tài khoản mới (FR-01).
  - 3a. Người học chưa xác nhận mà thử đăng nhập: hệ thống báo cùng lỗi chung như sai thông tin, kèm liên kết "Chưa nhận email xác nhận?" để gửi lại email. Thông báo sau khi gửi lại luôn giống nhau dù email có tồn tại hay không (FR-02).
  - 3b. Liên kết xác nhận hết hạn: hệ thống cho gửi lại.
  - 6a. Mục tiêu ngoài 5–30 hoặc giới hạn ôn ngoài 50–500: hệ thống báo lỗi và giữ giá trị cũ.
- Hậu điều kiện: tài khoản được xác nhận; cài đặt ban đầu đã lưu; người học đang ở bài đầu tiên.
- FR liên quan: FR-01, FR-02, FR-06, FR-07, FR-08, FR-10, FR-11, FR-12, FR-13.

### UC-02 Phiên ôn hằng ngày

- Tác nhân: Người học (ví dụ Lan).
- Tiền điều kiện: đã đăng nhập, đã hoàn tất UC-01.
- Luồng chính:
  1. Người học mở dashboard và thấy số thẻ đến hạn.
  2. Người học bấm bắt đầu ôn.
  3. Hệ thống tạo hàng đợi: thẻ đến hạn (tối đa theo giới hạn ôn) và thẻ mới theo mục tiêu, rồi tải toàn bộ hàng đợi về thiết bị.
  4. Hệ thống hiển thị mặt trước thẻ.
  5. Người học lật thẻ xem mặt sau.
  6. Người học chọn Lại, Khó, Được hoặc Dễ.
  7. Hệ thống lên lịch FSRS ngay trên thiết bị, lưu trạng thái thẻ, ghi log ôn (kèm `reviewed_at`, `study_date`, `session_id`), cộng XP.
  8. Hệ thống chuyển sang thẻ kế tiếp. Lặp bước 4–8 đến hết hàng đợi.
  9. Hệ thống cập nhật chuỗi ngày và hiển thị tổng kết phiên.
- Luồng thay thế và ngoại lệ:
  - 3a. Không có thẻ đến hạn và đã đạt mục tiêu thẻ mới: hệ thống báo hôm nay đã xong.
  - 3b. Thẻ đến hạn vượt giới hạn: phần vượt không bị mất và giữ nguyên thời điểm đến hạn; thẻ quá hạn lâu nhất được chọn trước.
  - 8a. Người học thoát giữa chừng: các lượt đã chấm vẫn được giữ; thẻ chưa chấm vẫn ở hàng đợi.
  - 8b. Mất mạng: chuyển sang UC-05.
  - 8c. Thẻ chấm "Lại": thẻ có thể xuất hiện lại trong cùng phiên.
  - 9a. Phiên kéo qua mốc 4:00: các lượt ôn tính theo `study_date` lúc chấm, kể cả lượt offline gửi muộn. Đổi múi giờ hay giờ thiết bị không tính lại dữ liệu quá khứ.
- Hậu điều kiện: log ôn, trạng thái thẻ, XP và chuỗi ngày được cập nhật.
- FR liên quan: FR-09, FR-12, FR-13, FR-15, FR-16, FR-17, FR-18, FR-21, FR-22, FR-23.

### UC-03 Học kanji mới

- Tác nhân: Người học (ví dụ Hùng).
- Tiền điều kiện: đã đăng nhập, còn thẻ kanji mới trong cấp đã chọn, chưa đạt mục tiêu thẻ mới hôm nay, đang có mạng; người chưa biết kana đã học hết 46 hiragana cơ bản (FR-13).
- Luồng chính:
  1. Người học bắt đầu từ dashboard hoặc từ phiên ôn.
  2. Hệ thống giới thiệu một thẻ kanji mới: chữ, âm Hán Việt, nghĩa tiếng Việt, on/kun, từ ví dụ.
  3. Người học đọc, rồi chấm 4 mức như thẻ khác; đây là lượt ôn đầu tiên của thẻ.
  4. Hệ thống khởi tạo trạng thái FSRS cho thẻ, ghi log, tính vào mục tiêu thẻ mới và cộng +1 XP.
  5. Khi số thẻ mới đã học trong ngày đạt mục tiêu hiện tại, hệ thống cộng +5 XP tối đa một lần mỗi ngày học và báo đã xong mục tiêu.
- Luồng thay thế và ngoại lệ:
  - 2a. Kanji thiếu âm Hán Việt: hệ thống hiển thị "Đang bổ sung" và đánh dấu thiếu dữ liệu theo FR-14. Kanji không có từ ví dụ: hiển thị "Chưa có từ ví dụ".
  - 2b. Mất mạng: hệ thống không tải thẻ mới và báo rõ (FR-28).
  - 1a. Thẻ mới được đưa theo thứ tự FR-13: người chưa biết kana học 46 hiragana cơ bản trước (chưa có kanji); sau đó vòng 1 kana : 1 kanji : 2 từ vựng : 1 ngữ pháp; người đã biết kana thì 1 kanji : 2 từ vựng : 1 ngữ pháp. Thẻ kanji mới xuất hiện đúng lượt của nó trong vòng này.
  - 5a. Đã hết thẻ kanji mới trong cấp: hệ thống lấy các loại thẻ mới còn lại (FR-13). Hết thẻ mới mọi loại: hệ thống báo đã học hết nội dung hiện có và đề nghị chuyển cấp (FR-06).
- Hậu điều kiện: thẻ kanji mới có lịch ôn; tiến độ thẻ mới tăng.
- FR liên quan: FR-06, FR-13, FR-14, FR-15, FR-17, FR-18, FR-23, FR-28.

### UC-04 Làm trắc nghiệm

- Tác nhân: Người học.
- Tiền điều kiện: đã đăng nhập, tạo được ít nhất 10 câu hợp lệ từ các thẻ đã học.
- Luồng chính:
  1. Người học chọn làm trắc nghiệm.
  2. Hệ thống đưa câu hỏi dạng từ → nghĩa, nghĩa → từ (thẻ từ vựng) hoặc kanji → âm Hán Việt (thẻ kanji), kèm 4 lựa chọn; đáp án nhiễu lấy từ toàn bộ bộ thẻ cùng loại, cùng cấp và không trùng giá trị hiển thị với đáp án đúng.
  3. Người học chọn một đáp án.
  4. Hệ thống báo đúng hay sai và hiển thị đáp án đúng.
  5. Trả lời đúng thì hệ thống cộng +1 XP.
  6. Lặp bước 2–5 đến hết bài, rồi hiển thị kết quả.
- Luồng thay thế và ngoại lệ:
  - 1a. Tạo được ít hơn 10 câu hợp lệ: hệ thống báo và mời học thêm thẻ.
  - 3a. Người học thoát giữa chừng: các câu đã trả lời vẫn được tính XP.
- Hậu điều kiện: XP cập nhật. Trạng thái FSRS và log ôn không đổi.
- FR liên quan: FR-19, FR-20, FR-23.

### UC-05 Ôn khi mất mạng

- Tác nhân: Người học (ví dụ Lan trên xe buýt).
- Tiền điều kiện: đang ở giữa một phiên ôn (UC-02) và các thẻ của phiên đã tải về thiết bị.
- Luồng chính:
  1. Kết nối mạng mất.
  2. Hệ thống hiển thị thông báo mất mạng.
  3. Người học tiếp tục chấm các thẻ còn lại trong phiên đang mở.
  4. Hệ thống lưu từng lượt ôn trên thiết bị, mỗi lượt có mã định danh duy nhất.
  5. Mạng trở lại.
  6. Hệ thống tự gửi các lượt ôn đã lưu lên máy chủ và ẩn thông báo.
  7. Hệ thống xác nhận đã đồng bộ.
- Luồng thay thế và ngoại lệ:
  - 3a. Người học muốn học thẻ mới: hệ thống không tải thẻ mới và báo rõ lý do.
  - 6a. Gửi lại bị gián đoạn: hệ thống giữ dữ liệu cục bộ và thử lại khi có mạng. Gửi lặp không tạo bản ghi trùng.
  - 3b. Người học đóng ứng dụng khi chưa có mạng: dữ liệu cục bộ vẫn còn và được gửi ở lần mở sau khi có mạng.
  - 3c. Người học mở lại app khi vẫn offline: hệ thống tiếp tục phiên đã lưu nếu cùng tài khoản và cùng ngày học (FR-28).
  - 3d. Người học đăng xuất khi còn lượt chưa gửi và đang offline: hệ thống cảnh báo; nếu vẫn đăng xuất thì xóa dữ liệu cục bộ đó (FR-30).
  - 3e. Access token hết hạn khi offline: hệ thống không đá về đăng nhập mà cho ôn tiếp nếu máy còn phiên đang chờ làm mới và đúng một người dùng đã vào app trên máy này; lượt chấm giữ trong IndexedDB, chỉ gửi khi có phiên thật của đúng người (FR-27, FR-28). Máy không còn phiên thì về trang đăng nhập/giới thiệu.
  - 6b. Phiên đăng nhập hết hạn: hệ thống yêu cầu đăng nhập lại và giữ dữ liệu cục bộ gắn `user_id`; chỉ gửi sau khi đăng nhập lại đúng tài khoản đó (FR-30).
- Hậu điều kiện: mọi lượt ôn đã chấm xuất hiện đúng một lần trong log trên máy chủ (trừ lượt bị xóa theo 3d).
- FR liên quan: FR-26, FR-27, FR-28, FR-17, FR-30.

### UC-06 Xóa tài khoản

- Tác nhân: Người học.
- Tiền điều kiện: đã đăng nhập.
- Luồng chính:
  1. Người học mở cài đặt và chọn xóa tài khoản.
  2. Hệ thống nêu rõ dữ liệu sẽ bị xóa và việc này không hoàn tác được.
  3. Người học nhập lại mật khẩu và xác nhận.
  4. Hệ thống kiểm tra mật khẩu, rồi xóa phía máy chủ bản ghi `auth.users` (dữ liệu người dùng bị xóa theo khóa ngoại), thu hồi mọi phiên đăng nhập trên mọi thiết bị, xóa dữ liệu cục bộ (FR-30) và đăng xuất.
  5. Hệ thống hiển thị thông báo đã xóa.
- Luồng thay thế và ngoại lệ:
  - 3a. Người học hủy: không có gì bị xóa.
  - 3b. Mật khẩu nhập sai: hệ thống báo lỗi và không xóa gì.
  - 4a. Xóa lỗi giữa chừng: hệ thống báo lỗi, không báo "đã xóa", và cho thử lại.
- Hậu điều kiện: không còn dòng dữ liệu nào của người dùng trong CSDL; không đăng nhập lại được bằng tài khoản đó.
- FR liên quan: FR-05, FR-03, FR-30.

## 6. User story

Persona là giả định của tác giả (xem `docs/01-vision.md` mục 4). Ưu tiên theo MoSCoW.

### US-01 Đăng ký tài khoản

Là Hùng, người mới học N5, tôi muốn đăng ký bằng email và mật khẩu, để lưu tiến độ học của mình.

Tiêu chí chấp nhận:
- Given tôi chưa có tài khoản, When tôi nhập email hợp lệ và mật khẩu hợp lệ rồi gửi, Then hệ thống gửi email xác nhận và báo tôi kiểm tra hộp thư.
- Given tôi chưa bấm liên kết xác nhận, When tôi thử đăng nhập, Then hệ thống báo cùng lỗi chung như sai thông tin và hiện liên kết "Chưa nhận email xác nhận?"; khi tôi bấm gửi lại, hệ thống luôn hiện cùng một thông báo dù email có tồn tại hay không.
- Given email đã được đăng ký, When tôi đăng ký lại với email đó, Then hệ thống hiển thị cùng thông báo "kiểm tra hộp thư" như đăng ký mới và không tạo tài khoản thứ hai.
- Given tôi nhập mật khẩu 7 ký tự, When tôi gửi, Then hệ thống từ chối và báo mật khẩu cần tối thiểu 8 ký tự.

FR liên quan: FR-01, FR-02. Ưu tiên: Phải có.

### US-02 Đăng nhập, đăng xuất và lấy lại mật khẩu

Là người học, tôi muốn đăng nhập, đăng xuất và đặt lại mật khẩu khi quên, để vào lại tài khoản mà không mất dữ liệu.

Tiêu chí chấp nhận:
- Given tôi đã xác nhận email, When tôi nhập đúng email và mật khẩu, Then tôi vào dashboard.
- Given tôi nhập sai mật khẩu, When tôi gửi, Then hệ thống báo lỗi chung, không nói rõ email có tồn tại hay không.
- Given tôi quên mật khẩu, When tôi yêu cầu đặt lại và bấm liên kết trong email còn hạn, Then tôi đặt được mật khẩu mới và đăng nhập được bằng mật khẩu đó.
- Given tôi đang đăng nhập, When tôi chọn đăng xuất, Then tôi quay về trang đăng nhập và không còn xem được dữ liệu cá nhân.
- Given tôi gửi liên tiếp yêu cầu đăng ký, đăng nhập, gửi lại email hoặc quên mật khẩu vượt ngưỡng, When tôi gửi tiếp, Then hệ thống từ chối tạm thời kèm thông báo (NFR-24).

FR liên quan: FR-02, FR-03, FR-04. Ưu tiên: Phải có.

### US-03 Chọn cấp bắt đầu

Là Hùng, tôi muốn chọn cấp bắt đầu và cho biết đã biết kana chưa, để được xếp vào đúng chỗ mà không phải làm bài kiểm tra.

Tiêu chí chấp nhận:
- Given tôi vừa xác nhận email, When tôi chọn N5 và "chưa biết kana", Then bài đầu tiên là bảng kana.
- Given tôi chọn N4 và "đã biết kana", When tôi bắt đầu, Then hệ thống không đưa thẻ kana vào hàng đợi.
- Given tôi đã chọn cấp, When tôi vào cài đặt đổi cấp, Then lựa chọn mới được lưu và hiện lại sau khi tải lại trang.

FR liên quan: FR-06, FR-11. Ưu tiên: Phải có.

### US-04 Học bảng kana

Là Hùng, tôi muốn xem bảng hiragana và katakana rồi ôn từng chữ theo lịch, để đọc được kana trước khi học từ vựng.

Tiêu chí chấp nhận:
- Given tôi mở bảng kana, When tôi chọn một chữ, Then hệ thống hiển thị chữ đó và cách đọc.
- Given tôi chưa biết kana, When tôi học chữ kana mới và chấm mức nhớ, Then thẻ kana đó có lịch ôn FSRS và xuất hiện lại khi đến hạn.

FR liên quan: FR-10, FR-11, FR-15. Ưu tiên: Phải có.

### US-05 Đặt mục tiêu hằng ngày

Là Lan, người chỉ có 15 phút mỗi ngày, tôi muốn đặt số thẻ mới mỗi ngày và giới hạn số lượt ôn, để mỗi ngày học vừa sức.

Tiêu chí chấp nhận:
- Given tôi mở cài đặt, When tôi đặt mục tiêu thẻ mới là 8, Then trong một ngày học hệ thống đưa tối đa 8 thẻ mới.
- Given tôi nhập mục tiêu 3 hoặc 40, When tôi lưu, Then hệ thống từ chối và báo khoảng cho phép là 5–30.
- Given tôi nhập giới hạn ôn 40 hoặc 600, When tôi lưu, Then hệ thống từ chối và báo khoảng cho phép là 50–500.
- Given tôi chưa đổi cài đặt, When tôi xem cài đặt, Then mục tiêu là 10 thẻ mới và giới hạn ôn là 100 lượt.
- Given hôm nay tôi đã học 8 thẻ mới, When tôi đổi mục tiêu từ 10 xuống 5 giữa ngày, Then thay đổi có hiệu lực ngay, hệ thống không đưa thêm thẻ mới và không xóa thẻ đã học.
- Given mục tiêu là 10, When số thẻ mới đã học trong ngày học đạt 10, Then tôi nhận +5 XP đúng một lần cho ngày học đó.

FR liên quan: FR-08, FR-13. Ưu tiên: Phải có.

### US-06 Phiên ôn ngắn

Là Lan, tôi muốn mở app là ôn được ngay các thẻ đến hạn và chấm bằng 4 mức, để xong trong giờ nghỉ trưa.

Tiêu chí chấp nhận:
- Given hôm nay có thẻ đến hạn, When tôi bấm bắt đầu ôn từ dashboard, Then thẻ đầu tiên hiện ra sau một thao tác bấm.
- Given tôi đang xem mặt sau một thẻ, When tôi chọn "Được", Then hệ thống ghi một log ôn, lưu lịch FSRS mới và hiện thẻ kế tiếp trong ≤ 200 ms.
- Given tôi chấm hết hàng đợi, When thẻ cuối được chấm, Then hệ thống hiển thị tổng kết phiên gồm số thẻ đã ôn.
- Given tôi dùng bàn phím, When tôi lật thẻ và chọn mức chấm bằng phím tắt, Then kết quả giống bấm chuột.

FR liên quan: FR-12, FR-15, FR-17, FR-18. Ưu tiên: Phải có.

### US-07 Quay lại sau khi nghỉ

Là Minh, người hay nghỉ vài ngày, tôi muốn thẻ dồn lại không đổ hết lên một ngày, để không nản khi quay lại.

Tiêu chí chấp nhận:
- Given giới hạn ôn là 100 và tôi có 250 thẻ đến hạn, When tôi mở phiên ôn, Then hàng đợi hôm nay có tối đa 100 thẻ.
- Given 150 thẻ vượt giới hạn, When ngày học kế tiếp bắt đầu, Then các thẻ đó vẫn đến hạn và có trong hàng đợi, không bị xóa.
- Given tôi nghỉ nhiều ngày, When tôi quay lại, Then hệ thống không hiển thị thông báo phạt hay trách móc.

FR liên quan: FR-16, FR-22. Ưu tiên: Phải có.

### US-08 Học kanji qua âm Hán Việt

Là Hùng, tôi muốn thấy âm Hán Việt, nghĩa tiếng Việt, on/kun và từ ví dụ của mỗi kanji, để nhớ mặt chữ qua từ tiếng Việt đã quen.

Tiêu chí chấp nhận:
- Given tôi mở thẻ kanji 学, When thẻ hiển thị, Then tôi thấy chữ, âm Hán Việt, nghĩa tiếng Việt, âm on, âm kun và từ ví dụ lấy từ danh sách từ vựng N5–N4 có chứa kanji đó.
- Given một kanji không có từ vựng N5–N4 nào chứa nó, When thẻ hiển thị, Then tôi thấy "Chưa có từ ví dụ".
- Given một kanji chưa có âm Hán Việt trong dữ liệu, When thẻ hiển thị, Then tôi thấy chữ "Đang bổ sung" thay vì trường trống.
- Given tôi chọn N5, When tôi học kanji mới, Then chỉ có kanji thuộc cấp N5 theo danh sách tanos.
- Given tôi đã học thẻ N5 rồi đổi sang N4, When đến hạn ôn, Then thẻ N5 đã học vẫn xuất hiện; chỉ thẻ mới lấy từ N4.

FR liên quan: FR-14, FR-13, FR-06. Ưu tiên: Phải có.

### US-09 Làm trắc nghiệm ngắn

Là Minh, tôi muốn làm trắc nghiệm 4 lựa chọn về nghĩa và âm Hán Việt, để kiểm tra nhanh mà không làm rối lịch ôn.

Tiêu chí chấp nhận:
- Given tôi đã học ít nhất 10 thẻ nhưng hệ thống tạo được dưới 10 câu hợp lệ, When tôi mở trắc nghiệm, Then hệ thống không mở bài và mời học thêm thẻ.
- Given tôi bắt đầu trắc nghiệm, When câu hỏi hiện ra, Then có đúng 4 lựa chọn, đúng 1 đáp án và không có hai lựa chọn trùng giá trị hiển thị.
- Given tôi trả lời đúng, When tôi chọn đáp án, Then hệ thống báo đúng và cộng 1 XP.
- Given tôi trả lời sai, When tôi chọn đáp án, Then hệ thống báo sai, hiển thị đáp án đúng và không cộng XP.
- Given tôi vừa làm xong một bài trắc nghiệm, When tôi kiểm tra lịch ôn của các thẻ liên quan, Then số bản ghi log ôn và trạng thái FSRS của các thẻ trước và sau bài trắc nghiệm giống hệt nhau.

FR liên quan: FR-19, FR-20, FR-23. Ưu tiên: Phải có.

### US-10 Xem dashboard

Là Lan, tôi muốn thấy ngay hôm nay cần ôn bao nhiêu thẻ và đã học được bao nhiêu, để biết còn việc gì.

Tiêu chí chấp nhận:
- Given tôi đăng nhập, When dashboard tải xong, Then tôi thấy số thẻ đến hạn, tiến độ thẻ mới so với mục tiêu, chuỗi ngày, tổng số ngày đã học và XP.
- Given tôi vừa chấm một thẻ, When tôi quay về dashboard, Then các số liệu phản ánh lượt ôn đó mà không cần tải lại tay.
- Given tôi đã đạt mục tiêu thẻ mới hôm nay, When tôi xem XP, Then tôi thấy đã nhận +5 XP một lần cho ngày đó.

FR liên quan: FR-21, FR-23. Ưu tiên: Phải có.

### US-11 Chuỗi ngày không gây áp lực

Là Minh, tôi muốn xem chuỗi ngày kèm tổng số ngày đã học, để không thấy mất hết khi lỡ một ngày.

Tiêu chí chấp nhận:
- Given tôi có chuỗi 5 ngày, When tôi hoàn thành ít nhất một lượt ôn (học thẻ mới cũng là một lượt ôn) trong ngày học hôm nay, Then hôm nay tính là ngày có học và chuỗi tăng lên.
- Given tôi có chuỗi 5 ngày, hôm qua có học và hôm nay chưa học, When tôi mở app, Then chuỗi vẫn là 5.
- Given tôi đã qua trọn một ngày học không có lượt ôn nào, When tôi mở app, Then chuỗi về 0 và tổng số ngày đã học không giảm.
- Given tôi xem dashboard, When số liệu hiển thị, Then "tổng số ngày đã học" là con số chính, nổi bật hơn chuỗi.
- Given tôi ôn lúc 02:00 sáng theo giờ thiết bị, When hệ thống tính ngày, Then lượt ôn đó tính cho ngày học hôm trước (`study_date`).
- Given tôi đổi múi giờ thiết bị, When hệ thống tính chuỗi, Then các lượt ôn quá khứ giữ nguyên `study_date` đã lưu.
- Given tôi không học, When ngày học trôi qua, Then hệ thống không gửi thông báo đẩy.

FR liên quan: FR-09, FR-22. Ưu tiên: Phải có.

### US-12 Đếm ngược ngày thi

Là Lan, tôi muốn đặt ngày thi và thấy số ngày còn lại, để biết mình còn bao nhiêu thời gian.

Tiêu chí chấp nhận:
- Given tôi đặt ngày thi là 30 ngày sau, When tôi mở dashboard, Then tôi thấy "còn 30 ngày".
- Given tôi chưa đặt ngày thi, When tôi mở dashboard, Then mục đếm ngược không hiển thị.
- Given ngày thi là hôm nay, When tôi mở dashboard, Then tôi thấy "Hôm nay thi".
- Given đã qua ngày thi, When tôi mở dashboard, Then hệ thống mời tôi đặt ngày mới hoặc xóa ngày thi.
- Given tôi nhập ngày trong quá khứ (theo ngày lịch trên thiết bị) khi đặt mới, When tôi lưu, Then hệ thống từ chối và báo lỗi.

FR liên quan: FR-07, FR-24. Ưu tiên: Nên có.

### US-13 Cài app lên điện thoại

Là Lan, tôi muốn cài Nihongo lên màn hình chính, để mở học nhanh như một app.

Tiêu chí chấp nhận:
- Given tôi dùng Chrome trên Android, When tôi truy cập trang qua HTTPS, Then trình duyệt cho phép cài đặt và app mở ở chế độ độc lập sau khi cài.
- Given tôi dùng Safari trên iOS, When tôi mở hướng dẫn cài, Then tôi thấy các bước thêm vào màn hình chính.
- Given Lighthouse chạy kiểm tra PWA trên trang chính, When báo cáo xong, Then mục cài được (installable) đạt.

FR liên quan: FR-25. Ưu tiên: Phải có.

### US-14 Ôn khi mạng chập chờn

Là Lan, tôi muốn ôn tiếp khi mạng đứt giữa chừng và kết quả không bị mất, để học trên xe buýt không lo.

Tiêu chí chấp nhận:
- Given tôi đang ôn và mạng mất, When mất kết nối, Then hệ thống hiển thị thông báo mất mạng và tôi vẫn chấm được các thẻ còn lại của phiên.
- Given tôi đã chấm 5 thẻ khi không có mạng, When mạng trở lại, Then cả 5 lượt ôn được gửi lên và xuất hiện trong log đúng 5 bản ghi.
- Given gửi lại bị lặp do mạng chập chờn, When cùng một lượt ôn được gửi hai lần, Then chỉ có một bản ghi log.
- Given tôi đang offline, When tôi muốn học thẻ mới, Then hệ thống báo cần mạng và không tải thẻ ngoài phiên đã tải.
- Given tôi đóng app khi còn lượt chưa gửi rồi mở lại khi vẫn offline, When tôi đăng nhập cùng tài khoản trong cùng ngày học, Then tôi tiếp tục được phiên đã lưu.
- Given còn lượt chưa gửi của tài khoản A, When tôi đăng nhập tài khoản B, Then lượt của A không bị gửi vào tài khoản B.
- Given tôi đang offline và còn lượt chưa gửi, When tôi chọn đăng xuất, Then hệ thống cảnh báo sẽ mất các lượt đó; nếu tôi vẫn đăng xuất thì dữ liệu cục bộ của tài khoản bị xóa.

FR liên quan: FR-26, FR-27, FR-28, FR-30. Ưu tiên: Phải có.

### US-15 Xóa tài khoản và dữ liệu

Là người học, tôi muốn xóa tài khoản cùng toàn bộ dữ liệu, để làm chủ dữ liệu của mình.

Tiêu chí chấp nhận:
- Given tôi đang đăng nhập, When tôi chọn xóa tài khoản, Then hệ thống nêu rõ dữ liệu sẽ mất và yêu cầu tôi nhập lại mật khẩu để xác nhận trước khi xóa.
- Given tôi nhập sai mật khẩu ở bước xác nhận, When tôi gửi, Then hệ thống báo lỗi và không xóa gì.
- Given tôi xác nhận xóa, When quá trình hoàn tất, Then không còn dòng dữ liệu nào của tôi trong `auth.users` và các bảng người dùng, dữ liệu cục bộ trên thiết bị bị xóa, mọi phiên đăng nhập trên thiết bị khác bị thu hồi và tôi không đăng nhập lại được.
- Given tôi hủy ở bước xác nhận, When tôi quay lại, Then dữ liệu của tôi còn nguyên.

FR liên quan: FR-05, FR-03, FR-30. Ưu tiên: Phải có.

### US-16 Xem nguồn dữ liệu

Là người học quan tâm đến bản quyền, tôi muốn xem dữ liệu từ đâu ra và theo giấy phép nào, để tin tưởng nội dung.

Tiêu chí chấp nhận:
- Given tôi chưa đăng nhập, When tôi mở trang "Nguồn dữ liệu và giấy phép" từ menu, Then trang hiển thị được.
- Given tôi đọc trang, When tôi xem danh sách nguồn, Then tôi thấy các nguồn thực sự được dùng (JMdict, KANJIDIC2, danh sách của Jonathan Waller tại tanos.co.uk, và Tatoeba nếu có đưa vào dữ liệu), kèm giấy phép và ngày tải.
- Given tôi đọc dòng của danh sách tanos, When tôi xem giấy phép, Then tôi thấy "CC BY theo nguồn thứ cấp, chưa đọc được trang gốc".
- Given tôi đọc trang, When tôi xem phần giấy phép, Then tôi thấy dữ liệu dẫn xuất từ JMdict/KANJIDIC2 theo CC BY-SA, tách khỏi giấy phép MIT của mã nguồn.

FR liên quan: FR-29. Ưu tiên: Phải có.

### US-17 Học ngữ pháp N5

Là Hùng, tôi muốn đọc bài giải thích ngắn bằng tiếng Việt cho từng điểm ngữ pháp N5, luyện tập ngay và được ôn lại theo lịch, để nói và viết được câu đúng mẫu.

Tiêu chí chấp nhận:
- Given tôi đã đăng nhập và có mạng, When tôi mở `/ngu-phap`, Then tôi thấy danh sách điểm ngữ pháp N5 theo thứ tự, mỗi điểm có nhãn đã học hoặc chưa học theo dữ liệu của tôi.
- Given tôi ở danh sách, When tôi mở một điểm, Then tôi thấy giải thích tiếng Việt, mẫu câu, nghĩa, ví dụ có furigana và nút phát âm (khi thiết bị có giọng `ja-JP`).
- Given tôi ở trang bài học, When tôi trả lời một câu điền chỗ trống trong phần luyện tập, Then hệ thống cho biết đúng hay sai, đáp án đúng và nghĩa câu; trạng thái FSRS, log ôn và XP của tôi không đổi.
- Given tôi học thẻ mới theo hàng đợi và đến lượt một thẻ ngữ pháp mới, When thẻ hiện ra, Then tôi thấy bài học ngắn (mẫu câu, nghĩa, một ví dụ) rồi một câu điền chỗ trống, và tự chấm 4 mức như thẻ khác.
- Given tôi đã chấm một thẻ ngữ pháp, When đến ngày đến hạn, Then thẻ xuất hiện trong hàng đợi ôn với một câu điền chỗ trống chọn ngẫu nhiên từ kho bài tập của điểm đó.
- Given nội dung một điểm có trạng thái `nhap`, When tôi dùng bản prod, Then điểm đó không xuất hiện ở danh sách, trang bài học hay hàng đợi; trên dev thì xuất hiện.
- Given tôi mất mạng, When tôi mở `/ngu-phap`, Then hệ thống báo cần mạng theo FR-26.

FR liên quan: FR-31, FR-32, FR-33, FR-34, FR-35, FR-13. Ưu tiên: Phải có.

### US-18 Đọc đoạn ngắn và trả lời câu hỏi

Là Hùng, tôi muốn đọc đoạn văn ngắn đúng cấp N5 hoặc N4, bật furigana và bản dịch khi cần, rồi trả lời câu hỏi hiểu bài, để luyện đọc hiểu cả đoạn thay vì chỉ từng từ.

Tiêu chí chấp nhận:
- Given tôi đã đăng nhập và có mạng, When tôi mở `/doc`, Then tôi thấy danh sách bài theo tab N5 và N4 (mặc định theo cấp hồ sơ), mỗi bài có tiêu đề, chủ đề, số câu hỏi và trạng thái làm bài của tôi.
- Given tôi mở một bài, When trang hiện ra, Then furigana đang bật, bản dịch đang tắt, và tôi thấy từ vựng của bài.
- Given tôi tắt furigana hoặc bật bản dịch rồi mở lại bài khác trên cùng thiết bị, When trang hiện ra, Then hai lựa chọn đó được giữ nguyên.
- Given bản dịch đang tắt, When tôi chạm một câu, Then bản dịch của riêng câu đó hiện ra; chạm lần nữa thì ẩn.
- Given thiết bị có giọng `ja-JP`, When tôi bấm nút phát của một câu hoặc "Nghe cả bài", Then hệ thống đọc câu hoặc cả bài; không có giọng thì các nút phát không hiện.
- Given tôi đã chọn đáp án cho cả 3 câu, When tôi bấm "Nộp bài", Then hệ thống hiện ngay từng câu đúng hay sai, đáp án đúng và lời giải thích, và tôi làm lại được.
- Given đây là lần nộp đầu của bài trong ngày học, When có mạng, Then kết quả được lưu, XP của tôi tăng bằng số câu đúng, và "Đã làm x/3" cập nhật ở danh sách.
- Given tôi nộp lại cùng bài trong cùng ngày học, When có mạng, Then XP không tăng thêm và điểm đã lưu của lượt đầu được giữ.
- Given tôi vừa nộp bài đọc, When tôi kiểm tra lịch ôn, chuỗi ngày và tổng ngày học, Then số bản ghi log ôn, trạng thái FSRS, chuỗi ngày và tổng ngày học không đổi.
- Given tôi mất mạng lúc nộp bài, When tôi bấm "Nộp bài", Then hệ thống vẫn hiện kết quả chấm, báo "Chưa lưu được kết quả, cần mạng" và có nút thử lại; có mạng lại bấm thử lại thì kết quả được lưu.
- Given một bài có trạng thái `nhap`, When tôi dùng bản prod, Then bài đó không xuất hiện ở danh sách và không mở được; trên dev thì xuất hiện.

FR liên quan: FR-36, FR-37, FR-38, FR-39, FR-40, FR-23. Ưu tiên: Phải có.

### US-19 Nghe hội thoại và trả lời câu hỏi

Là Hùng, tôi muốn nghe hội thoại ngắn đúng cấp N5 hoặc N4 giữa vài người nói, chỉ xem lời thoại khi cần, rồi trả lời câu hỏi nghe hiểu, để luyện nghe thay vì chỉ đọc chữ.

Tiêu chí chấp nhận:
- Given tôi đã đăng nhập và có mạng, When tôi mở `/nghe`, Then tôi thấy danh sách bài nghe theo tab N5 và N4 (mặc định theo cấp hồ sơ), mỗi bài có tiêu đề, chủ đề, số người nói và trạng thái làm bài của tôi; bài đọc không nằm trong danh sách này.
- Given tôi mở một bài nghe, When trang hiện ra, Then tôi thấy bối cảnh, tên và vai từng người nói, nút "Phát hội thoại", lựa chọn tốc độ, và lời thoại đang ẩn.
- Given thiết bị có giọng `ja-JP`, When tôi bấm "Phát hội thoại", Then hệ thống đọc lần lượt các câu, mỗi người nói một cao độ riêng, và trang hiện "Đang nói: <tên>" mà không hiện chữ lời thoại.
- Given hội thoại đang phát, When tôi bấm "Dừng", Then việc phát dừng ngay.
- Given tôi chọn tốc độ "Chậm" rồi mở bài nghe khác trên cùng thiết bị, When tôi phát, Then tốc độ "Chậm" vẫn được giữ.
- Given lời thoại đang ẩn, When tôi bấm "Hiện lời thoại", Then tôi thấy bong bóng theo người nói, furigana và bản dịch theo hai nút bật/tắt, câu đang phát được tô nền, và mỗi câu có nút phát riêng.
- Given tôi đã chọn đáp án cho cả 3 câu, When tôi bấm "Nộp bài", Then hệ thống hiện ngay từng câu đúng hay sai, đáp án đúng và lời giải thích, lời thoại tự mở, và tôi làm lại được.
- Given đây là lần nộp đầu của bài trong ngày học, When có mạng, Then kết quả được lưu, XP của tôi tăng bằng số câu đúng, và "Đã làm x/3" cập nhật ở danh sách; nộp lại cùng bài trong cùng ngày học thì XP không tăng thêm.
- Given tôi vừa nộp bài nghe, When tôi kiểm tra lịch ôn, chuỗi ngày và tổng ngày học, Then số bản ghi log ôn, trạng thái FSRS, chuỗi ngày và tổng ngày học không đổi.
- Given tôi mất mạng lúc nộp bài, When tôi bấm "Nộp bài", Then hệ thống vẫn hiện kết quả chấm, báo "Chưa lưu được kết quả, cần mạng" và có nút thử lại.
- Given thiết bị không có giọng `ja-JP`, When tôi mở một bài nghe, Then tôi thấy thông báo "Thiết bị chưa có giọng tiếng Nhật" kèm hướng dẫn, các nút phát không hiện, lời thoại hiện sẵn và tôi vẫn làm được câu hỏi.
- Given một bài có trạng thái `nhap`, When tôi dùng bản prod, Then bài đó không xuất hiện ở danh sách và không mở được; trên dev thì xuất hiện.

FR liên quan: FR-41, FR-42, FR-43, FR-44, FR-40, FR-23. Ưu tiên: Phải có.

### US-20 Nói theo mẫu và nghe lại giọng mình

Là Hùng, tôi muốn nghe câu mẫu rồi tự ghi âm nói theo và nghe lại, để luyện phát âm mà không phải gửi giọng mình cho ai.

Tiêu chí chấp nhận:
- Given tôi đã đăng nhập và có mạng, When tôi mở `/noi`, Then tôi thấy khối "Nói theo" liệt kê bài nghe theo tab N5 và N4 (mặc định theo cấp hồ sơ) với số câu đã luyện, và khối "Kaiwa" có liên kết tới `/kaiwa`.
- Given tôi mở một bài ở `/noi/[id]` và thiết bị có giọng `ja-JP`, When tôi bấm "Nghe mẫu", Then hệ thống đọc câu đó với cao độ của người nói và tốc độ tôi đã chọn.
- Given tôi chưa bấm "Ghi", When tôi xem trang, Then trình duyệt chưa hỏi quyền micro; khi tôi bấm "Ghi" lần đầu thì mới hỏi.
- Given tôi đang ghi, When trang hiện ra, Then tôi thấy chỉ báo đang ghi có chữ và đếm giây (không chỉ đổi màu), và việc ghi tự dừng ở 20 giây.
- Given tôi vừa dừng ghi, When tôi bấm "Nghe lại" rồi "So sánh", Then hệ thống phát bản của tôi, rồi phát mẫu và bản của tôi nối tiếp nhau.
- Given tôi ghi lại cùng một câu lần nữa, When tôi nghe lại, Then chỉ còn bản mới nhất của câu đó.
- Given tôi đã có 60 bản ghi và ghi thêm một bản, When lưu xong, Then bản cũ nhất bị xóa và tổng vẫn là 60.
- Given tôi bấm xóa một bản ghi, When xác nhận, Then bản đó biến mất và nút "Nghe lại" của câu đó bị vô hiệu.
- Given tôi mở Cài đặt, When tôi bấm "Xóa mọi bản ghi âm trên máy này", Then số bản ghi hiện trước khi xóa và về 0 sau khi xóa.
- Given tôi từ chối quyền micro hoặc trình duyệt không hỗ trợ ghi âm, When tôi bấm "Ghi", Then hệ thống báo rõ lý do kèm hướng dẫn ngắn và tôi vẫn nghe mẫu được.
- Given tôi đã ghi âm rồi đăng xuất hoặc xóa tài khoản, When tôi đăng nhập lại bằng tài khoản khác hoặc kiểm tra IndexedDB, Then không còn bản ghi nào.
- Given tôi nói theo một câu, When tôi kiểm tra yêu cầu mạng và XP, Then không có yêu cầu nào chứa âm thanh, và XP, chuỗi ngày, FSRS không đổi.
- Given thiết bị không có giọng `ja-JP`, When tôi mở một bài ở `/noi/[id]`, Then tôi thấy thông báo "Thiết bị chưa có giọng tiếng Nhật", chữ hiện sẵn, nút Nghe mẫu và So sánh ẩn.

FR liên quan: FR-45, FR-46, FR-47, FR-44, FR-42. Ưu tiên: Phải có.

### US-21 Luyện hội thoại theo kịch bản

Là Hùng, tôi muốn đóng một vai trong tình huống thực tế (mua đồ, hỏi đường...) và chọn câu trả lời hợp ngữ cảnh, để quen cách nói tự nhiên mà không cần người đối thoại.

Tiêu chí chấp nhận:
- Given tôi đã đăng nhập và có mạng, When tôi mở `/kaiwa`, Then tôi thấy kịch bản theo tab N5 và N4, mỗi kịch bản có tiêu đề, bối cảnh và dấu "đã hoàn thành" nếu có.
- Given tôi mở một kịch bản, When trang hiện ra, Then tôi thấy bối cảnh và vai của tôi, và lượt của người kia tự được đọc (có nút đọc lại) khi thiết bị có giọng `ja-JP`.
- Given tới lượt tôi, When trang hiện ra, Then tôi thấy đúng 3 lựa chọn dạng nút, furigana và bản dịch theo hai nút bật/tắt chung.
- Given tôi chọn một phương án sai, When tôi bấm, Then phương án đó được đánh dấu sai (có chữ, không chỉ màu), tôi thấy giải thích bằng tiếng Việt trong ≤160ms và chọn lại được.
- Given tôi chọn phương án đúng, When tôi bấm, Then câu vào khung chat, được đọc mẫu, tôi thấy nút "Ghi lại câu này" và nút "Tiếp".
- Given tôi bấm "Ghi lại câu này", When tôi ghi và dừng, Then bản ghi lưu cục bộ theo FR-47 và nghe lại được; tôi bỏ qua bước này vẫn bấm "Tiếp" được.
- Given tôi đã qua lượt cuối, When kịch bản kết thúc, Then tôi thấy số lượt chọn đúng ngay lần đầu trên tổng số lượt của tôi và nút "Luyện lại"; bấm "Luyện lại" thì đếm lại từ đầu.
- Given tôi hoàn thành một kịch bản, When tôi quay lại `/kaiwa` trên cùng thiết bị và tài khoản, Then kịch bản đó có dấu "đã hoàn thành"; XP, chuỗi ngày, FSRS không đổi và không có yêu cầu nào lưu tiến độ lên máy chủ.
- Given thiết bị không có giọng `ja-JP`, When tôi mở một kịch bản, Then tôi thấy "Thiết bị chưa có giọng tiếng Nhật", chữ hiện sẵn và tôi vẫn chọn câu trả lời được.
- Given một kịch bản có trạng thái `nhap`, When tôi dùng bản prod, Then kịch bản đó không xuất hiện ở danh sách và không mở được; trên dev thì xuất hiện.

FR liên quan: FR-48, FR-49, FR-47, FR-44. Ưu tiên: Phải có.

### US-22 Thi thử có giờ

Là Hùng, tôi muốn làm một bài thi thử 40 phút gồm từ vựng, ngữ pháp, đọc và nghe theo cấu trúc giống bài thi JLPT, rồi xem phần nào còn yếu, để làm quen áp lực thời gian trước ngày thi.

Tiêu chí chấp nhận:
- Given tôi đã đăng nhập, When tôi mở `/trac-nghiem`, Then tôi thấy thẻ "Thi thử N5 / N4" dẫn tới `/thi-thu`.
- Given tôi mở `/thi-thu`, When trang hiện ra, Then tôi thấy cấp mặc định theo hồ sơ, cấu trúc 4 phần với số câu/bài thật có trong nội dung, thời gian 40 phút và nút "Bắt đầu"; nếu cấp đó thiếu nội dung thì tôi thấy phần nào ít hơn bao nhiêu.
- Given tôi bấm "Bắt đầu", When bài mở ra, Then tôi thấy đồng hồ 40:00 đếm ngược, thanh các phần, và mọi câu chưa có đáp án; khi tôi chọn đáp án thì không có dấu đúng/sai.
- Given tôi đang làm phần Nghe, When tôi bấm phát, Then hội thoại được đọc bằng giọng `ja-JP`, lời thoại không hiện, mỗi bài phát được tối đa 2 lần; thiết bị không có giọng thì tôi thấy thông báo thay thế.
- Given tôi chọn vài đáp án rồi tải lại trang, When trang mở lại, Then đề, đáp án đã chọn, phần đang xem, số lần đã nghe và đồng hồ (tính từ giờ bắt đầu) được giữ; trình duyệt cảnh báo khi tôi rời trang đang làm.
- Given còn 5 phút hoặc 1 phút, When đồng hồ tới mốc, Then trình đọc màn hình được báo một lần; hết 40 phút bài tự nộp.
- Given tôi bấm "Nộp bài", When hộp xác nhận hiện ra, Then tôi thấy số câu chưa làm; tôi chọn "Làm tiếp" để quay lại hoặc "Nộp bài" để chấm.
- Given bài đã nộp, When kết quả hiện ra, Then tôi thấy đúng/tổng và % của từng phần và của cả bài, phần thấp nhất kèm liên kết học tương ứng, và xem lại từng câu với đáp án đúng đánh dấu bằng chữ, giải thích và lời thoại bài nghe; không có điểm quy đổi JLPT.
- Given tôi thi xong, When tôi quay lại màn bắt đầu, Then tôi thấy tối đa 5 lần gần nhất và mở lại được từng lần; XP, chuỗi ngày và lịch FSRS không đổi và không có yêu cầu ghi nào gửi lên máy chủ.
- Given tôi đăng xuất hoặc xóa tài khoản, When thiết bị được dọn, Then bài đang làm và lịch sử thi thử của tôi bị xóa.

FR liên quan: FR-50. Ưu tiên: Phải có.

Tổng cộng 22 user story (16 của MVP, US-17 của giai đoạn D, US-18 của giai đoạn E, US-19 của giai đoạn F, US-20 và US-21 của giai đoạn G, US-22 của thi thử).

## 7. Ma trận truy vết

Bảng này nối mỗi yêu cầu chức năng với user story và use case. Dấu "—" nghĩa là chưa có.

| FR | US | UC |
|---|---|---|
| FR-01 | US-01 | UC-01 |
| FR-02 | US-01, US-02 | UC-01 |
| FR-03 | US-02, US-15 | UC-06 |
| FR-04 | US-02 | — |
| FR-05 | US-15 | UC-06 |
| FR-06 | US-03, US-08 | UC-01, UC-03 |
| FR-07 | US-12 | UC-01 |
| FR-08 | US-05 | UC-01 |
| FR-09 | US-11 | UC-02 |
| FR-10 | US-04 | UC-01 |
| FR-11 | US-03, US-04 | UC-01 |
| FR-12 | US-06 | UC-01, UC-02 |
| FR-13 | US-04, US-05, US-08, US-17 | UC-01, UC-02, UC-03 |
| FR-14 | US-08 | UC-03 |
| FR-15 | US-04, US-06 | UC-02, UC-03 |
| FR-16 | US-06, US-07 | UC-02 |
| FR-17 | US-06 | UC-02, UC-03, UC-05 |
| FR-18 | US-06 | UC-02, UC-03 |
| FR-19 | US-09 | UC-04 |
| FR-20 | US-09 | UC-04 |
| FR-21 | US-10 | UC-02 |
| FR-22 | US-07, US-11 | UC-02 |
| FR-23 | US-09, US-10, US-18, US-19 | UC-02, UC-03, UC-04 |
| FR-24 | US-12 | — |
| FR-25 | US-13 | — |
| FR-26 | US-14 | UC-05 |
| FR-27 | US-14 | UC-05 |
| FR-28 | US-14 | UC-03, UC-05 |
| FR-29 | US-16 | — |
| FR-30 | US-14, US-15 | UC-05, UC-06 |
| FR-31 | US-17 | — |
| FR-32 | US-17 | — |
| FR-33 | US-17 | UC-02, UC-03 |
| FR-34 | US-17 | — |
| FR-35 | US-17 | — |
| FR-36 | US-18 | — |
| FR-37 | US-18 | — |
| FR-38 | US-18 | — |
| FR-39 | US-18 | — |
| FR-40 | US-18, US-19 | — |
| FR-41 | US-19 | — |
| FR-42 | US-19 | — |
| FR-43 | US-19 | — |
| FR-44 | US-19, US-20, US-21 | — |
| FR-45 | US-20 | — |
| FR-46 | US-20 | — |
| FR-47 | US-20, US-21 | — |
| FR-48 | US-21 | — |
| FR-49 | US-21 | — |
| FR-50 | US-22 | — |

Ghi chú: FR-04, FR-24, FR-25 và FR-29 chưa có use case riêng vì luồng đủ đơn giản, được bao bởi user story và tiêu chí chấp nhận. FR-04 có thể thêm thành luồng thay thế của UC-01 khi thiết kế chi tiết.

## 8. Ngoài phạm vi MVP

Lấy từ `docs/01-vision.md` mục 7, phần "Để sau". Cập nhật 19/11/2026: ngữ pháp, nghe, đọc, nói đã có lộ trình sau MVP (mục 10, chưa chốt); âm thanh phát bằng TTS (giai đoạn C) có thể vào MVP nếu kịp.

- Ngữ pháp.
- Luyện nghe.
- Luyện đọc, nói/kaiwa.
- Đề thi thử tự soạn.
- Bộ thẻ cộng đồng.
- Giao diện đa ngôn ngữ.
- App native (PWA đủ cho MVP).
- Tính năng xã hội, bảng xếp hạng.
- Tính năng AI.
- Từ vựng và kanji N3.
- Bài kiểm tra trình độ đầu vào.
- Ôn offline hoàn toàn (đồng bộ trạng thái FSRS, xử lý xung đột).
- Thu phí, quảng cáo.

Ngoài ra, theo quyết định ở mục 2 của tài liệu này: không thông báo đẩy trong MVP. (Đăng nhập Google đã được thêm sau, xem FR-01 và FR-05.)

## 9. Quyết định chi tiết (17/11/2026)

Các điểm mở khi viết bản nháp đã được chốt và đưa vào yêu cầu tương ứng:

1. **Chọn N4:** thẻ mới chỉ lấy từ N4, không lên lịch N5. Học hết N5 thì đề nghị chuyển N4 (FR-06).
2. **Thứ tự thẻ mới:** kana trước nếu chưa biết; sau đó xen kẽ 1 kanji : 2 từ vựng theo thứ tự danh sách nguồn (FR-13). *Đã thay bởi điểm 24.*
3. **Giới hạn và thứ tự trong phiên:** giới hạn 100 chỉ áp cho thẻ đến hạn; thẻ kana mới tính vào mục tiêu thẻ mới; thẻ đến hạn hiển thị trước thẻ mới (FR-13, FR-16).
4. **Bảng kana:** mỗi bộ gồm 46 chữ cơ bản, 25 âm đục và bán đục, 33 âm ghép; mỗi mục là một thẻ (FR-10).
5. **Nhiều âm Hán Việt:** một âm chính do tác giả chọn tay (KANJIDIC2 xếp âm theo bảng chữ cái nên không lấy âm đầu), các âm khác hiển thị phụ (FR-14).
6. **Trắc nghiệm:** 10 câu mỗi bài, từ thẻ đã học, đáp án nhiễu cùng loại cùng cấp; mở khi tạo được ít nhất 10 câu hợp lệ (FR-19).
7. **Mật khẩu và liên kết:** mật khẩu tối thiểu 8 ký tự; liên kết xác nhận và đặt lại hết hạn sau 1 giờ; thông báo không tiết lộ email đã đăng ký (FR-01, FR-04).

8. **Dữ liệu cục bộ theo tài khoản:** mọi bản ghi trên thiết bị gắn `user_id`, chỉ gửi khi khớp phiên hiện tại. Đăng xuất khi còn lượt chưa gửi thì cảnh báo, có mạng thì gửi trước, offline mà vẫn đăng xuất thì xóa (chấp nhận mất, ưu tiên riêng tư máy dùng chung). Đăng xuất và xóa tài khoản xóa hết dữ liệu cục bộ (service worker không cache dữ liệu cá nhân) (FR-30, FR-03, FR-05).
9. **Chống trùng an toàn:** ràng buộc duy nhất (`user_id`, `review_id`); máy chủ lấy `user_id` từ phiên đăng nhập; kẹp `reviewed_at` tương lai về giờ máy chủ, từ chối thẻ không tồn tại hoặc không còn xuất bản (FR-27, FR-17, NFR-19).
10. **Thời gian và ngày học:** mỗi lượt ôn lưu `reviewed_at` (UTC) và `study_date` (tính trên thiết bị lúc chấm, mốc 4:00). Chuỗi ngày, số thẻ mới trong ngày và mốc +5 XP theo `study_date`; đổi múi giờ không tính lại quá khứ; lượt offline gửi muộn vẫn theo `study_date` lúc chấm (FR-09, FR-17, FR-22, FR-23).
11. **Chuỗi ngày:** hôm qua có học thì chuỗi giữ nguyên dù hôm nay chưa học; về 0 chỉ khi qua trọn một ngày học không có lượt ôn. Tổng số ngày đã học là con số chính, nổi bật hơn chuỗi. Điều kiện "có học" là có ít nhất một lượt ôn (FR-22, US-11).
12. **Đổi cấp:** thẻ đã học luôn đến hạn dù chọn cấp nào; đổi cấp chỉ đổi nguồn thẻ mới. Hết một loại thẻ mới thì lấy loại còn lại. Đề nghị chuyển cấp khi hết thẻ mới mọi loại (FR-06, FR-13).
13. **Mục tiêu và giới hạn:** thẻ mới 5–30 (mặc định 10), giới hạn ôn 50–500 (mặc định 100). Đổi giữa ngày có hiệu lực ngay; hạ mục tiêu dưới số đã học chỉ ngừng đưa thêm thẻ mới. +5 XP khi số thẻ mới trong ngày ≥ mục tiêu hiện tại, tối đa một lần mỗi ngày học, lưu mốc đã nhận. Bảng kana 208 thẻ; "khoảng 21 ngày ở mục tiêu 10" không còn đúng sau điểm 24 (FR-08, FR-13, US-05).
14. **Trắc nghiệm:** từ → nghĩa, nghĩa → từ (từ vựng); kanji → âm Hán Việt (kanji); không có kana. Câu hỏi từ thẻ đã học; đáp án nhiễu từ toàn bộ bộ thẻ cùng loại, cùng cấp (kể cả chưa học), loại giá trị hiển thị trùng. Mở khi tạo được ít nhất 10 câu hợp lệ. Trắc nghiệm không đổi số log ôn và trạng thái FSRS (FR-19, US-09, UC-04).
15. **Phiên ôn và mất mạng:** đầu phiên tải toàn bộ hàng đợi về thiết bị; lịch FSRS tính ở thiết bị bằng `ts-fsrs` khi chấm; thẻ "Lại" có thể quay lại trong phiên. MVP coi một người ôn trên một thiết bị tại một thời điểm; nếu có hai thiết bị thì log giữ cả hai, trạng thái thẻ theo `reviewed_at` mới hơn. Mở lại offline thì tiếp tục phiên đã lưu nếu cùng tài khoản và cùng ngày học. Thẻ vượt giới hạn giữ nguyên `due`, thẻ quá hạn lâu nhất chọn trước (FR-15, FR-16, FR-18, FR-27, FR-28, UC-05).
16. **Email và đăng nhập:** tài khoản chưa xác nhận nhận cùng lỗi chung như sai thông tin, kèm liên kết "Chưa nhận email xác nhận?"; gửi lại luôn cùng một thông báo. Có giới hạn tần suất cho đăng ký, đăng nhập, gửi lại email, quên mật khẩu theo Supabase Auth (FR-02, NFR-24).
17. **Xóa tài khoản:** nhập lại mật khẩu để xác nhận (tài khoản chỉ OAuth: gõ XÓA + đăng nhập trong 10 phút, ADR-0006); xóa chạy phía máy chủ (service role chỉ ở máy chủ); dữ liệu xóa theo khóa ngoại khi xóa `auth.users`; thu hồi mọi phiên. Giới hạn: bản sao lưu của Supabase còn giữ dữ liệu đến khi hết hạn theo chu kỳ của nhà cung cấp (FR-05, UC-06, NFR-17).
18. **Phát hiện mất mạng:** mất mạng khi trình duyệt báo offline hoặc một yêu cầu không phản hồi trong 10 giây; gửi lại tự động với khoảng chờ tăng dần (FR-26, FR-27).
19. **Giám sát và chỉ số:** mỗi lượt ôn gắn `session_id` để đo thời gian phiên (lượt cuối trừ lượt đầu). Sentry chỉ ghi lỗi, không gửi email, nội dung thẻ, dữ liệu ôn; tắt session replay. Chỉ dùng cookie và lưu trữ cần cho đăng nhập (FR-17, NFR-15, NFR-16, NFR-25).
20. **Thẻ mới:** học thẻ mới là lượt ôn đầu tiên: chấm 4 mức, khởi tạo trạng thái FSRS, ghi log, +1 XP (FR-13, FR-15, FR-23, UC-03).
21. **Dữ liệu nội dung:** từ ví dụ của kanji lấy từ danh sách từ vựng N5–N4 của dự án; không có thì hiển thị "Chưa có từ ví dụ". Câu Tatoeba chỉ dùng nếu đưa vào dữ liệu; FR-29 chỉ liệt kê nguồn thực sự dùng và nêu dữ liệu JMdict/KANJIDIC2 theo CC BY-SA, tách khỏi MIT của mã nguồn. Danh sách tanos ghi "CC BY theo nguồn thứ cấp, chưa đọc được trang gốc" (FR-12, FR-14, FR-29, NFR-23, mục 2.6).
22. **Chi tiết khác:** ngày thi là hôm nay hiển thị "Hôm nay thi", "quá khứ" tính theo ngày lịch trên thiết bị (FR-07, FR-24, US-12); kanji thiếu âm Hán Việt hiển thị "Đang bổ sung" (FR-14); "thiết bị thử" của NFR-03 là Chrome DevTools giả lập CPU chậm 4 lần; phím tắt phiên ôn là Space và 1, 2, 3, 4 (NFR-06); danh sách trang duyệt tay cho WCAG (NFR-04); RLS có `USING` và `WITH CHECK` cho bảng ghi trực tiếp (NFR-12); test chạy trong CI cho mỗi lần push mọi nhánh (NFR-21).

23. **Đối chiếu kiến trúc (18/11/2026):** "đến hạn hôm nay" tính đến cuối ngày học (mục 1.3); RLS bảng dữ liệu học chỉ đọc, ghi qua hàm máy chủ (NFR-12); máy chủ kiểm `study_date` và tự suy thẻ mới (FR-27); trắc nghiệm cần mạng ở MVP (FR-19); NFR-15 kể rõ dữ liệu trắc nghiệm. Xem `docs/04-architecture.md`.

24. **Thứ tự thẻ mới mới (19/11/2026):** thay điểm 2. Chưa biết kana: giai đoạn đầu chỉ 46 hiragana cơ bản; sau đó vòng 1 kana : 1 kanji : 2 từ vựng. Đã biết kana: 1 kanji : 2 từ vựng. Loại nào hết thì lấy các loại còn lại (FR-13, FR-06, UC-03). Xem `docs/01-vision.md` mục 10, quyết định 14.

25. **Ngữ pháp (28/11/2026, ADR-0009):** nội dung tự soạn trong `data/vi/grammar/`, lưu bảng `grammar_details`; một thẻ FSRS cho mỗi điểm; luyện tập trong trang bài học không vào FSRS và không cộng XP; vòng thẻ mới thêm 1 ngữ pháp (FR-13, FR-31..FR-35, US-17).

26. **Bài đọc (29/11/2026, ADR-0010):** nội dung tự soạn trong `data/vi/reading/`, lưu bảng `reading_passages`; bài đọc không phải thẻ FSRS (đơn vị là bài, ôn lại qua từ vựng và ngữ pháp đã có); chấm lại ở máy chủ bằng RPC `submit_reading`; mỗi bài một lượt tính điểm mỗi ngày học để không cày XP; XP cộng +1 mỗi câu đúng nhưng bài đọc không tính ngày học và chuỗi ngày (như trắc nghiệm); cần mạng ở bản này, không dùng outbox; validator kiểm kanji theo cấp (FR-36..FR-40, US-18).

27. **Nghe hội thoại (30/11/2026, ADR-0011):** nội dung tự soạn trong `data/vi/listening/`; bài nghe là một dòng của `reading_passages` với `kind = 'listening'` (thêm `scene_vi`, `speakers`), dùng chung `reading_attempts`, RPC `submit_reading` và quy tắc XP của quyết định 26, không thêm RPC; âm thanh bằng `speechSynthesis`, phân biệt người nói bằng cao độ (1.0, 1.3, 0.8), tốc độ Chậm 0.75 hoặc Thường 0.95; lời thoại ẩn mặc định và tự mở sau khi nộp; không có giọng `ja-JP` thì báo và hiện lời thoại; không thu âm, không AI, không file audio; chất lượng giọng tùy thiết bị, cần thử Windows, Android, iOS (FR-41..FR-44, US-19).

28. **Nói và kaiwa (30/11/2026, ADR-0012):** shadowing dùng lại bài nghe (`/noi`, `/noi/[id]`), không thêm bảng hay RPC; ghi âm bằng `MediaRecorder`, chỉ xin micro khi bấm "Ghi", tối đa 20 giây mỗi bản và 60 bản, lưu IndexedDB `nihongo` (store `recordings`, DB version 2) và không tải lên; đăng xuất và xóa tài khoản xóa hết (hàm xóa dữ liệu cục bộ xóa cả DB); kaiwa là bảng riêng `kaiwa_scripts` chỉ đọc, nội dung tự soạn trong `data/vi/kaiwa/`; kaiwa và shadowing không XP, không lưu tiến độ máy chủ (không kiểm chứng được nói, giữ dữ liệu tối thiểu), tiến độ "đã luyện/hoàn thành" ở `localStorage` theo `userId`; không chấm phát âm bằng nhận dạng giọng, không AI hội thoại (FR-45..FR-49, US-20, US-21).

Không còn điểm CẦN QUYẾT cho phạm vi MVP. Các yêu cầu dự kiến sau MVP nằm ở mục 10, chưa chốt.

## 10. Yêu cầu dự kiến (chưa chốt)

Thêm 19/11/2026 theo `docs/00-plan.md` mục "Mở rộng phạm vi" và `docs/01-vision.md` mục 10 (quyết định 12–16). Mã `FR-C1`, `FR-D1`… là mã tạm theo giai đoạn. Chưa có tiêu chí chấp nhận, chưa vào ma trận truy vết (mục 7), chưa tính vào 30 FR của MVP. Khi chốt sẽ đánh mã `FR-xx` chính thức. Giai đoạn D đã chốt 28/11/2026 và chuyển thành FR-31..FR-35 (mục 3.11, US-17); bảng FR-D dưới đây giữ để đối chiếu mã cũ. Giai đoạn E đã chốt 29/11/2026 và chuyển thành FR-36..FR-40 (mục 3.12, US-18); bảng FR-E giữ để đối chiếu. Giai đoạn F đã chốt 30/11/2026 và chuyển thành FR-41..FR-44 (mục 3.13, US-19); bảng FR-F giữ để đối chiếu. Giai đoạn G đã chốt 30/11/2026 và chuyển thành FR-45..FR-49 (mục 3.14, US-20, US-21); bảng FR-G giữ để đối chiếu.

### Giai đoạn C: âm thanh

| Mã tạm | Yêu cầu dự kiến |
|---|---|
| FR-C1 | Mỗi thẻ và câu ví dụ có nút phát âm tiếng Nhật bằng `speechSynthesis` (giọng `ja-JP`). |
| FR-C2 | Nếu thiết bị không có giọng `ja-JP`, hệ thống ẩn nút phát âm và báo rõ cho người học. |
| FR-C3 | Dạng thẻ "nghe → chọn nghĩa": phát âm, người học chọn nghĩa đúng. |
| FR-C4 | Hệ thống không gửi nội dung âm thanh hay văn bản phát âm ra máy chủ của dự án. |

Đã chốt 19/11/2026 (`docs/01-vision.md` mục 10, quyết định 17): FR-C3 là dạng luyện tập như trắc nghiệm (FR-19, FR-20), không vào FSRS. Chỉ cộng XP theo số câu đúng; không đổi `card_states`, không ghi `review_logs`; không tính vào chuỗi ngày (FR-22 chỉ tính lượt ôn).

Trạng thái triển khai 23/11/2026 (nhánh `feature/am-thanh`): FR-C1..C4 đã code. Chưa thử trên máy thật (Windows, Android, iOS); e2e dùng `speechSynthesis` giả. Mã vẫn là mã tạm, chưa đánh mã FR chính thức. Hành vi đã chốt:

- FR-C1: nút phát có ở mặt sau thẻ kana, cách đọc từ vựng, câu ví dụ, từng từ ví dụ của kanji và bảng kana. Văn bản phát ưu tiên kana/cách đọc để TTS không đọc sai kanji. Câu ví dụ phát nguyên văn, có kanji, vì chưa có cách đọc riêng cho câu. Từ ví dụ của kanji phát theo cách đọc; kanji đơn không có nút phát. Phát lượt mới thì hủy lượt trước; tốc độ 0,9.
- FR-C1, tùy chọn thiết bị "Tự phát âm khi lật thẻ": mặc định tắt, lưu ở localStorage `nihongo:auto-speak`, không lưu máy chủ. Khi lật thẻ lúc trạng thái giọng còn "đang kiểm tra" (tối đa 1,5 giây đầu) thì không tự phát.
- FR-C2: nút phát ẩn khi không có giọng `ja`. Mục Âm thanh trong Cài đặt hiện tên giọng, nút Nghe thử, và hướng dẫn cài giọng cho Windows, Android, iPhone khi chưa có giọng. Chọn giọng ưu tiên giọng cục bộ (`localService`), rồi giọng mặc định; chờ `voiceschanged` tối đa 1,5 giây.
- FR-C3: màn chọn chế độ Đọc/Nghe trong trắc nghiệm; chế độ nhớ ở localStorage `nihongo:quiz-mode`. Chế độ Nghe phát cách đọc, ẩn chữ đến khi trả lời, nghe lại bằng nút hoặc phím R, loại đáp án nhiễu trùng cách đọc, và khóa khi không có giọng (kèm liên kết tới Cài đặt). Lưu qua `submit_quiz` như trắc nghiệm thường (XP); không đổi `card_states`, không ghi `review_logs`, không tính chuỗi ngày. Không có migration.
- FR-C4: không gửi gì tới máy chủ của dự án. Lưu ý: nếu giọng `ja` duy nhất là giọng không cục bộ (ví dụ "Google 日本語" trên Chrome) thì vẫn được dùng, và văn bản phát (từ điển công khai, không phải dữ liệu người học) có thể tới nhà cung cấp trình duyệt. Xem `docs/adr/0008-am-thanh-va-giong-noi.md`, mục "Cập nhật 23/11/2026".

### Giai đoạn D: ngữ pháp

| Mã tạm | Yêu cầu dự kiến |
|---|---|
| FR-D1 | Đã chốt 28/11/2026, thành FR-31 (mục 3.11). |
| FR-D2 | Đã chốt 28/11/2026, thành FR-31 (ví dụ tự soạn; không dùng Tatoeba ở đợt này). |
| FR-D3 | Đã chốt 28/11/2026, thành FR-32 (luyện tập chọn đáp án, không vào FSRS). |
| FR-D4 | Đã chốt 28/11/2026, thành FR-33 (một thẻ FSRS cho mỗi điểm, không phải mỗi câu). |
| FR-D5 | Đã chốt 28/11/2026, thành FR-34. |

FR-35 (nguồn và bản quyền nội dung) là yêu cầu mới, không có mã tạm. Chi tiết: `docs/adr/0009-ngu-phap.md`.

### Giai đoạn E: đọc

| Mã tạm | Yêu cầu dự kiến |
|---|---|
| FR-E1 | Đã chốt 29/11/2026, thành FR-36 (mục 3.12). |
| FR-E2 | Đã chốt 29/11/2026, thành FR-37 (furigana, bản dịch, phát âm). |
| FR-E3 | Đã chốt 29/11/2026, thành FR-38 (câu hỏi chấm ngay) và FR-39 (lưu kết quả, XP). |
| FR-E4 | Đã chốt 29/11/2026, thành FR-40. |

Chi tiết: `docs/adr/0010-doc-hieu.md`.

### Giai đoạn F: nghe hội thoại

| Mã tạm | Yêu cầu dự kiến |
|---|---|
| FR-F1 | Đã chốt 30/11/2026, thành FR-42 (trình phát, TTS theo người nói). |
| FR-F2 | Đã chốt 30/11/2026, thành FR-43 (câu hỏi nghe, chấm ngay, lưu qua `submit_reading`). |
| FR-F3 | Đã chốt 30/11/2026, thành FR-42 (lời thoại ẩn/hiện) và FR-43 (tự mở sau khi nộp). |

FR-41 (danh sách bài nghe) và FR-44 (không có giọng `ja-JP`) là yêu cầu mới. Chi tiết: `docs/adr/0011-nghe-hoi-thoai.md`.

### Giai đoạn G: nói/kaiwa bản miễn phí

| Mã tạm | Yêu cầu dự kiến |
|---|---|
| FR-G1 | Đã chốt 30/11/2026, thành FR-46 (shadowing). |
| FR-G2 | Đã chốt 30/11/2026, thành FR-47 (ghi âm cục bộ, không tải lên). |
| FR-G3 | Đã chốt 30/11/2026, thành FR-47 (xin quyền micro khi bấm, báo khi bị từ chối). |
| FR-G4 | Đã chốt 30/11/2026, thành FR-48 (kaiwa theo kịch bản). |
| FR-G5 | Đã chốt 30/11/2026, thành FR-47 (xóa từng bản, xóa khi đăng xuất và xóa tài khoản). |

FR-45 (trang Nói) và FR-49 (nội dung kaiwa) là yêu cầu mới. Chi tiết: `docs/adr/0012-noi-kaiwa.md`.

### Ngoài phạm vi hiện tại (phương án tương lai)

Nhận dạng giọng nói (Chrome gửi âm thanh lên Google) và hội thoại với AI (API trả phí, khóa phía máy chủ) chưa làm. Cần quyết định riêng về chi phí và quyền riêng tư. Xem `docs/adr/0008-am-thanh-va-giong-noi.md`.
