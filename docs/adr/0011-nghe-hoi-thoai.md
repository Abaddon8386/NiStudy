# ADR-0011: Nghe hội thoại: dùng chung bảng và RPC đọc hiểu, đọc bằng TTS, không thu âm, không AI

Trạng thái: Đã chấp nhận, 30/11/2026

## Bối cảnh

Giai đoạn F (`docs/00-plan.md`) thêm bài nghe hội thoại N5 và N4: hội thoại ngắn giữa 2–3 người, người học nghe rồi trả lời câu hỏi (FR-41..FR-44 trong `docs/02-srs.md`). Điểm mở "kịch bản nghe" ở `docs/04-architecture.md` mục 17 còn để ngỏ.

Ràng buộc:
- Nội dung do tác giả tự soạn, không chép đề JLPT thật hay giáo trình có bản quyền.
- Bản nháp hiện trên dev, không lên prod (ADR-0005, ADR-0009, ADR-0010).
- XP và dữ liệu học ghi qua RPC Postgres, người dùng không ghi trực tiếp vào bảng (ADR-0003).
- Âm thanh dùng `speechSynthesis` của thiết bị (ADR-0008). Không có kinh phí cho dịch vụ trả phí.

Bài nghe có cùng hình dạng với bài đọc: một bài, vài đoạn câu, từ vựng, đúng 3 câu hỏi 4 lựa chọn, chấm ra số câu đúng. Khác ở chỗ có nhiều người nói và nội dung chính là âm thanh, không phải chữ.

## Quyết định

**Dùng chung bảng và RPC với đọc hiểu.** Bài nghe là một dòng trong `reading_passages` với cột mới `kind` (`'reading'` hoặc `'listening'`, mặc định `'reading'`). Bài nghe dùng chung `reading_attempts`, RPC `submit_reading` và công thức XP của ADR-0010: chấm ở máy chủ, một lượt tính điểm mỗi bài mỗi ngày học, +1 XP mỗi câu đúng, không tính ngày học và chuỗi ngày, cần mạng, không vào FSRS. Không thêm RPC. `submit_reading` chấm theo `id` nên chạy cho cả hai loại.

**Cột mới trong `reading_passages`** (migration `20261130000001_listening.sql`):

| Cột | Nội dung |
|---|---|
| `kind` | `text not null default 'reading'`, `check (kind in ('reading','listening'))`. |
| `scene_vi` | `text`, bối cảnh một câu bằng tiếng Việt, không lộ đáp án. Bài đọc để null. |
| `speakers` | `jsonb not null default '[]'`, mảng `{id, name, name_vi}`. Bài đọc để mảng rỗng. |

Thêm chỉ mục `(kind, level, sort)`. Không đổi policy, grant hay RPC. Trong `paragraphs`, mỗi câu của bài nghe có thêm `speaker` (một `id` trong `speakers`). `/doc` chỉ liệt kê `kind = 'reading'`, `/nghe` chỉ liệt kê `kind = 'listening'`; mở sai loại thì chuyển hướng sang route đúng.

**Nguồn nội dung.** File JSON tại `data/vi/listening/<level>/<NN>-<slug>.json`, `id` dạng `nghe-n5-konbini`, duy nhất trên cả bài đọc và bài nghe. Giấy phép CC BY-SA 4.0. Mỗi bài có 2–3 người nói (tên viết bằng kana), N5 6–14 câu, N4 8–18 câu, `glossary` 3–10 mục, đúng 3 câu hỏi trả lời được bằng tai (không hỏi cách viết kanji). Validator dùng lại luật của bài đọc (ruby khớp, kanji theo cấp, `choices` không kanji, NFC). Đặc tả đầy đủ ở `C:/Users/hai/.local/share/nihongo-data/specs/listening-spec.md` (ngoài repo); luật nằm trong validator. `data/build/reading_passages.json` chứa cả hai loại.

**Âm thanh bằng `speechSynthesis`, phân biệt người nói bằng cao độ.** Module `src/lib/speech/` thêm tùy chọn `pitch` và `rate` cho `speak`, và hàm `speakSequence(items, voice, {onItem, onEnd})` phát nối tiếp từng câu, dừng được bằng `stopSpeaking()`. Người nói thứ nhất pitch 1.0, thứ hai 1.3, thứ ba 0.8. Tốc độ chọn "Chậm" (0.75) hoặc "Thường" (0.95), nhớ trên thiết bị. Vì chỉ có một giọng `ja-JP` trên nhiều máy, cao độ và nhãn tên là cách phân biệt người nói, không phải giọng nam/nữ thật.

**Lời thoại ẩn mặc định.** Chữ che đi để luyện nghe thật; người học bấm "Hiện lời thoại" khi cần, và lời thoại tự mở sau khi nộp bài. Khi đang phát, trang chỉ hiện "Đang nói: <tên>", không lộ chữ.

**Không có giọng `ja-JP` thì bài nghe không làm được.** Trang báo "Thiết bị chưa có giọng tiếng Nhật" kèm hướng dẫn ngắn, hiện sẵn lời thoại để người học vẫn đọc được. Không dùng giọng thay thế nước khác.

**Không thu âm, không AI.** Giai đoạn này không dùng micro, không nhận dạng giọng, không gửi văn bản ra dịch vụ ngoài. Việc đó thuộc giai đoạn G.

## Hệ quả

- Thêm một migration (3 cột và 1 chỉ mục), một module validator (`scripts/data/lib/listening.mjs`, tái dùng hàm của `reading.mjs`), hai route (`/nghe`, `/nghe/[id]`) và `speakSequence`. Không thêm bảng, RPC hay grant.
- XP, chuỗi ngày, xóa tài khoản (FR-05) và NFR-15 không đổi: dữ liệu bài nghe nằm sẵn trong `reading_attempts`.
- Bài nghe kế thừa giới hạn của ADR-0010: đáp án đúng nằm trong `questions` mà client đọc được; cần mạng, không có outbox.
- Chất lượng giọng TTS phụ thuộc thiết bị. Giọng có thể máy móc, đọc sai ngắt nhịp hoặc sai trường âm; cao độ có thể bị bỏ qua trên vài trình duyệt (ví dụ giọng không cục bộ hoặc iOS), khi đó mọi người nói nghe giống nhau. Cần thử bằng máy thật trên Windows, Android và iOS (Safari) trước khi coi giai đoạn F là xong; e2e chỉ dùng `speechSynthesis` giả. Tên người nói và `scene_vi` giúp người học theo dõi dù giọng giống nhau.
- Nội dung là khối soạn lớn thứ ba sau ngữ pháp và đọc; chờ tác giả duyệt, tốt nhất có người bản ngữ soát. Prod chỉ hiện bài `duyet`.
- Offline và thu âm để sau (giai đoạn G).

## Phương án đã cân nhắc

- Bảng và RPC riêng cho bài nghe (`listening_passages`, `submit_listening`): lặp lại gần như nguyên lược đồ, chính sách RLS, RPC và test của bài đọc, hai nơi phải sửa cùng lúc, mà dữ liệu và cách chấm giống nhau. Một cột `kind` rẻ hơn và `get_dashboard` không phải đổi.
- File audio thu sẵn: cần người nói tiếng Nhật thu hoặc nguồn có giấy phép phù hợp (bản quyền), tăng dung lượng repo và hosting (repo đã có ~35MB media), công sức thu và biên tập mỗi bài; nghe tự nhiên hơn TTS nhưng không khả thi cho một người làm cá nhân ở bản này. Có thể xét lại khi có nguồn đã cấp phép.
- TTS đám mây (Google, Azure, Amazon Polly...): giọng tốt và chọn được nhiều giọng, nhưng tốn chi phí theo ký tự, cần khóa API giữ ở máy chủ và route proxy, thêm rủi ro lộ khóa hoặc bị lạm dụng, và văn bản phát đi ra dịch vụ ngoài. Có thể xét sau nếu TTS của thiết bị không đủ.
