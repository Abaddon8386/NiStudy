# ADR-0012: Nói và kaiwa: shadowing dùng lại bài nghe, ghi âm chỉ lưu cục bộ, kaiwa theo kịch bản, không AI

Trạng thái: Đã chấp nhận, 30/11/2026

## Bối cảnh

Giai đoạn G (`docs/00-plan.md`) thêm luyện nói bản miễn phí cho N5 và N4: nói theo mẫu (shadowing) và hội thoại theo kịch bản (kaiwa). Yêu cầu nằm ở FR-45..FR-49, US-20, US-21 trong `docs/02-srs.md`.

Ràng buộc:
- ADR-0008: âm thanh bằng `speechSynthesis`, ghi âm bằng `MediaRecorder` chỉ lưu cục bộ, không tải lên, chỉ xin micro khi người học bấm ghi, không dùng AI.
- Dữ liệu người dùng tối thiểu (NFR-15); xóa sạch dữ liệu khi đăng xuất và xóa tài khoản (FR-03, FR-30, NFR-17).
- Nội dung tự soạn, không chép đề JLPT hay giáo trình có bản quyền; bản nháp chỉ hiện trên dev (ADR-0005, ADR-0009..0011).
- Không có kinh phí cho dịch vụ trả phí.

Không có cách kiểm chứng người học nói đúng hay sai nếu không có nhận dạng giọng. Vì vậy giai đoạn này không chấm điểm nói.

## Quyết định

**Shadowing dùng lại bài nghe.** `/noi` và `/noi/[id]` dùng 40 bài nghe hội thoại có sẵn (`reading_passages`, `kind = 'listening'`, ADR-0011). Không thêm bảng, cột hay RPC cho shadowing. Mỗi câu thoại: nghe mẫu bằng `speechSynthesis` (cách đọc lấy từ ruby, cao độ theo người nói, tốc độ 0.75 hoặc 0.95 dùng chung khóa `localStorage` với `/nghe`), bấm "Ghi", nói, bấm "Dừng", nghe lại bản của mình, nghe so sánh "mẫu rồi bản của tôi". Không chấm điểm, không XP, không gửi gì lên máy chủ. Dấu "đã luyện" của từng câu lưu cục bộ.

**Ghi âm chỉ lưu cục bộ, trong IndexedDB.** Module `src/lib/recording/`:
- `canRecord()` kiểm tra có `navigator.mediaDevices.getUserMedia` và `MediaRecorder`.
- `startRecording()` chỉ xin micro khi người học bấm "Ghi", chọn `mimeType` được hỗ trợ (`audio/webm;codecs=opus`, `audio/mp4`, hoặc mặc định của trình duyệt), tự dừng sau 20 giây, trả về `Blob`. Dừng mọi track micro ngay khi ghi xong.
- Lưu vào object store mới `recordings` của DB `nihongo` (nâng `DB_VERSION` từ 1 lên 2 trong `src/lib/offline/db.ts`; bước nâng cấp giữ nguyên `outbox` và `session`). Khóa `${userId}|${source}|${itemId}|${lineIndex}` với `source` là `noi` hoặc `kaiwa`; giá trị `{blob, mimeType, createdAt, durationMs}`. Mỗi khóa giữ bản mới nhất. Tổng tối đa 60 bản; vượt thì xóa bản cũ nhất.
- Xóa: nút xóa từng bản; Cài đặt có "Xóa mọi bản ghi âm trên máy này" kèm số bản. Đăng xuất và xóa tài khoản đã gọi `clearLocalData()` (`src/lib/offline/clear-local-data.ts`), hàm này xóa hẳn DB `nihongo` nên bản ghi bị xóa theo mà không cần thêm đường xóa riêng.
- Từ chối quyền hoặc thiết bị không hỗ trợ: báo rõ lý do; nghe mẫu vẫn dùng được. Cạnh nút Ghi luôn có dòng "Bản ghi chỉ lưu trên máy này, không tải lên".

**Kaiwa có bảng riêng `kaiwa_scripts`, chỉ đọc.** Migration `20261201000001_kaiwa.sql`: `id` text PK, `level` (N5 hoặc N4), `sort`, `title`, `title_ja`, `title_ruby`, `scene_vi`, `role_vi`, `speakers` jsonb, `turns` jsonb, `published` bool default false. RLS: `SELECT` cho `anon` và `authenticated` với điều kiện `published`; `revoke all` rồi cấp `select` và toàn quyền cho `service_role`. Không RPC, không bảng người dùng. Nguồn là `data/vi/kaiwa/<level>/<NN>-<slug>.json`, CC BY-SA 4.0, tự soạn; pipeline `scripts/data/lib/kaiwa.mjs` kiểm luật rồi ghi `data/build/kaiwa_scripts.json`.

**Cách chạy một kịch bản.** Người học đóng vai `u`. Lượt của người kia (`p`) tự đọc bằng TTS. Đến lượt `u` có đúng 3 lựa chọn, chỉ 1 câu đúng; chọn sai thì đánh dấu và hiện giải thích, chọn lại đến khi đúng; chọn đúng thì câu vào khung chat, được đọc mẫu, người học có thể ghi âm nói lại câu đó (tùy chọn, dùng cùng module ghi âm), rồi sang lượt tiếp. Cuối kịch bản hiện số lượt chọn đúng ngay lần đầu.

**Kaiwa không XP, không lưu tiến độ máy chủ.** Trạng thái "đã hoàn thành" chỉ lưu `localStorage` theo `userId`. Lý do: hệ thống không kiểm chứng được người học có nói thật hay không, nên cộng XP sẽ không có nghĩa; và giữ dữ liệu tối thiểu (NFR-15), không thêm bảng người dùng, không đổi xóa tài khoản.

**Giao diện.** Thanh bên thêm "Nói" sau "Nghe"; `/noi` là trang chung gồm "Nói theo" và "Kaiwa". Thanh đáy giữ 4 mục. Luồng học giữ phản hồi ≤160ms (NFR-03).

**Thiết bị không có giọng `ja-JP`** xử lý như `/nghe` (FR-44): báo rõ, hiện chữ để đọc; phần ghi âm vẫn dùng được nhưng không có mẫu để so sánh.

## Hệ quả

- Thêm một migration (một bảng chỉ đọc), một validator, bốn route (`/noi`, `/noi/[id]`, `/kaiwa`, `/kaiwa/[id]`), module `src/lib/recording/` và bước nâng IndexedDB lên phiên bản 2. Không thêm RPC.
- NFR-15 chỉ cần sửa chữ: bản ghi âm là dữ liệu trên thiết bị, không phải dữ liệu máy chủ. Máy chủ không nhận âm thanh.
- Bản ghi âm là dữ liệu riêng tư trên máy dùng chung: đăng xuất xóa hết, nút xóa và dòng ghi chú quyền riêng tư giảm rủi ro. Đổi trình duyệt hay máy thì mất bản ghi (chấp nhận).
- Dung lượng: 20 giây mỗi bản, tối đa 60 bản, nhỏ so với hạn mức IndexedDB. Trình duyệt vẫn có thể xóa dữ liệu khi thiếu chỗ; app không hứa giữ bản ghi lâu dài.
- Hỗ trợ `MediaRecorder` và định dạng khác nhau giữa trình duyệt (Safari iOS dùng `audio/mp4`). Cần thử bằng máy thật trên Windows, Android và iOS; e2e chỉ dùng `MediaRecorder` và `speechSynthesis` giả. Phát lại có thể lệch nhau giữa các trình duyệt.
- Không chấm phát âm, nên người học tự nghe và tự so. Phải nói rõ trên giao diện để không gây hiểu lầm.
- Nội dung kaiwa là khối soạn mới; chờ tác giả duyệt, tốt nhất có người bản ngữ soát (đặc biệt phương án sai phải là lỗi người Việt hay mắc). Prod chỉ hiện kịch bản `duyet`.
- Đáp án đúng của kaiwa nằm trong `turns`, client đọc được; chấp nhận vì không có XP.

## Phương án đã cân nhắc

- Chấm phát âm bằng nhận dạng giọng nói (Web Speech Recognition): không ổn định, không có trên nhiều trình duyệt (Firefox, nhiều bản Safari), và trên Chrome âm thanh được gửi tới nhà cung cấp trình duyệt, trái với nguyên tắc không gửi âm thanh ra ngoài (ADR-0008). Có thể xét lại bằng một ADR riêng.
- Hội thoại với AI: tốn chi phí theo lượt, cần khóa API giữ ở máy chủ và route proxy, văn bản người học gõ hoặc nói đi ra dịch vụ ngoài, và ADR-0008 đã loại ở bản này.
- Lưu ghi âm lên Supabase Storage: tăng rủi ro quyền riêng tư (giọng nói là dữ liệu cá nhân), tốn dung lượng và băng thông gói miễn phí, phải xử lý xóa theo tài khoản và chính sách truy cập; không cần thiết khi người học chỉ tự nghe lại.
- Đặt kaiwa trong `reading_passages`: lược đồ khác hẳn (lượt có lựa chọn và phản hồi thay vì đoạn và 3 câu hỏi, không có chấm ở máy chủ), phải nhồi thêm cột hoặc dùng jsonb tùy ý, và `submit_reading` sẽ chạy trên dữ liệu không phù hợp. Bảng riêng chỉ đọc đơn giản hơn và không ảnh hưởng đọc hiểu, nghe.
