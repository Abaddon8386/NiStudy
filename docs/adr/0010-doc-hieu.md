# ADR-0010: Đọc hiểu: bài đọc tự soạn trong repo, lưu CSDL, chấm ở máy chủ, không vào FSRS

Trạng thái: Đã chấp nhận, 29/11/2026

## Bối cảnh

Giai đoạn E (`docs/00-plan.md`) thêm bài đọc ngắn N5 và N4: đoạn văn có furigana, bản dịch, phát âm, từ vựng của bài và câu hỏi hiểu bài (FR-36..FR-40 trong `docs/02-srs.md`). Điểm mở số 12 của `docs/04-architecture.md` mục 17 còn để ngỏ lược đồ bài đọc.

Ràng buộc:
- Nội dung do tác giả tự soạn, không chép đề JLPT thật hay giáo trình có bản quyền.
- Bản nháp hiện trên dev, không lên prod, như từ vựng, kanji và ngữ pháp (ADR-0005, ADR-0009).
- XP và dữ liệu học ghi qua RPC Postgres, người dùng không ghi trực tiếp vào bảng (ADR-0003).
- Phát âm dùng `speechSynthesis` (ADR-0008).

## Quyết định

**Bài đọc không phải thẻ FSRS.** Đơn vị là một bài, và người học phải hiểu cả đoạn. Không có dòng `cards` cho bài đọc và không có trạng thái FSRS. Việc ôn lại diễn ra gián tiếp qua từ vựng và ngữ pháp đã có trong lịch ôn.

**Nguồn nội dung.** Mỗi bài là một file JSON tại `data/vi/reading/<level>/<NN>-<slug>.json` (`level` là `n5` hoặc `n4`). Giấy phép CC BY-SA 4.0 như phần `data/` khác. Trường `trang_thai` là `nhap` hoặc `duyet`. Mỗi bài có 1–4 đoạn, mỗi câu có `ja`, `ruby` (cú pháp `漢字[かな]`) và `vi`; có `glossary` 3–10 mục và đúng 3 câu hỏi (một ý chính, một chi tiết, một suy luận hoặc lý do), mỗi câu 4 lựa chọn, đúng 1 đáp án. Đặc tả đầy đủ ở `C:/Users/hai/.local/share/nihongo-data/specs/reading-spec.md` (ngoài repo); luật nằm trong validator.

**Kiểm kanji theo cấp trong validator.** Trong `ja`, `title_ja`, `prompt_ja` và `glossary.word`: bài N5 chỉ dùng kanji cấp N5; bài N4 dùng kanji N5 và N4 (danh sách lấy từ `data/vi/kanji.csv`). Chữ ngoài danh sách phải viết bằng kana. Lựa chọn đáp án (`choices`) không chứa kanji để khỏi cần furigana. Validator cũng kiểm `ruby` khớp với `ja` sau khi bỏ phần `[...]`, và mỗi cụm kanji có `[かな]` ngay sau. Lỗi thì `scripts/data/check.mjs` đỏ.

**Lưu trữ lúc chạy.** Hai bảng mới:

| Bảng | Nội dung |
|---|---|
| `reading_passages` | Nội dung bài (`id` text PK, `level`, `sort`, `title`, `title_ja`, `title_ruby`, `topic`, `paragraphs`, `glossary`, `questions` jsonb, `published`). RLS: `SELECT` cho `anon` và `authenticated` khi `published`; `service_role` ghi. |
| `reading_attempts` | Kết quả của người dùng. PK (`user_id`, `passage_id`, `study_date`). Có `answers` smallint[], `correct`, `total`, `finished_at`. RLS: chỉ đọc dòng của mình; không ghi trực tiếp. |

**Chấm ở máy chủ, một lượt tính điểm mỗi bài mỗi ngày.** RPC `submit_reading(p_passage_id, p_study_date, p_answers)` chấm từ `questions[i].answer`, insert `on conflict do nothing` và trả `{status, correct, total}`. Làm lại bài trong cùng ngày học thì trả `duplicate` kèm điểm đã lưu và không cộng XP thêm. Ngày khác thì được tính lượt mới. Vì vậy mỗi bài cho XP tối đa một lần mỗi ngày, người học không cày XP bằng cách bấm lại.

**Phản hồi tức thì.** Client chấm ngay ở máy để hiện đúng/sai và lời giải trong 160ms (NFR-03), rồi gửi RPC nền. Điểm lưu là điểm do máy chủ tính.

**XP và chuỗi ngày.** `get_dashboard` cộng thêm tổng `correct` của `reading_attempts` vào XP tổng và XP hôm nay, giống trắc nghiệm. Bài đọc KHÔNG tính vào ngày học và chuỗi ngày (FR-22 chỉ tính lượt ôn), giống trắc nghiệm.

**Cần mạng ở bản này.** Nội dung đọc từ CSDL lúc chạy và kết quả gửi qua RPC; không dùng outbox (ADR-0004). Mất mạng khi nộp bài: vẫn hiện kết quả ở máy, báo "Chưa lưu được kết quả, cần mạng" và có nút thử lại.

**Giao diện.** `/doc` liệt kê bài theo cấp; `/doc/[id]` là trình đọc: bật/tắt furigana (mặc định bật) và bản dịch (mặc định tắt), nhớ bằng `localStorage`; phát âm từng câu và "Nghe cả bài" qua `src/lib/speech/`; từ vựng của bài; câu hỏi cuối bài.

## Hệ quả

- Thêm 2 bảng, 1 RPC, sửa `get_dashboard` (chỉ đổi hai biểu thức XP), thêm migration `20261129000001_reading.sql` và pipeline `scripts/data/lib/reading.mjs`.
- Bài đọc không tăng khối lượng ôn FSRS.
- Khi `reading_attempts` bị xóa theo `auth.users` (cascade), dữ liệu người dùng vẫn được xóa hết theo FR-05. NFR-15 phải kể thêm số câu đúng của mỗi bài đọc.
- Máy chủ chấm nên số câu đúng lưu và XP không bị client giả mạo. Giới hạn: đáp án đúng nằm trong `questions` mà client đọc được (cần để chấm ngay ở máy), nên người dùng cố ý vẫn có thể tìm ra đáp án trước khi nộp. Chấp nhận ở bản này vì không có bảng xếp hạng (FR-23) và XP chỉ có giá trị với chính người học.
- Nội dung là khối soạn lớn thứ hai sau ngữ pháp và chờ tác giả duyệt; prod chỉ hiện bài `duyet`.
- Cần mạng ở bản này; offline sẽ xét sau cùng với bài nghe (giai đoạn F).

## Phương án đã cân nhắc

- Lưu file tĩnh, không dùng CSDL: không có cột `published` để dev hiện nháp mà prod không hiện nếu không build riêng, và `reading_attempts` không có khóa ngoại tới bài để RPC kiểm bài tồn tại và đã duyệt. CSDL cũng nhất quán với ADR-0009.
- Mỗi câu hỏi là một thẻ FSRS: câu hỏi gắn với đoạn văn, tách ra khỏi ngữ cảnh thì mất nghĩa; khối lượng ôn phình ra; người học dễ nhớ đáp án thay vì hiểu bài.
- Chấm ở client rồi gửi điểm: người dùng có thể gửi điểm tùy ý để lấy XP. Chấm ở máy chủ từ đáp án đã lưu thì điểm đáng tin hơn.
- Cho tính XP mỗi lần làm lại: người học cày XP bằng cách làm đi làm lại một bài. Giới hạn một lượt mỗi bài mỗi ngày giữ XP gắn với việc học.
