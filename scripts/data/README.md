# Pipeline dữ liệu nội dung

Nguồn thô (ngoài repo) + `data/vi/` -> `data/build/*.json`. Lệnh: `data:build`, `data:check`, `data:import`, `data:ruby-audit`, `data:cloze-candidates` (xem `package.json`; `data:build` cần `--raw <thư mục raw>` hoặc biến `NIHONGO_RAW`).

## Bộ từ nhiễu cho câu điền từ (`data/vi/vocab-cloze`)

Câu điền từ vào câu ví dụ (trắc nghiệm chế độ Đọc, thi thử phần từ vựng "ngữ cảnh") mặc định chọn 3 từ nhiễu ngẫu nhiên cùng dạng đuôi, nên đôi khi một từ nhiễu cũng hợp câu (hai đáp án đúng). Thẻ nào có bộ nhiễu soạn sẵn đã được rà là chỉ một đáp án đúng thì dùng đúng bộ đó; thẻ chưa có giữ cách ngẫu nhiên.

1. `pnpm data:cloze-candidates` ghi ra ngoài repo (`~/.local/share/nihongo-data/out/cloze-candidates-<n5|n4>.csv`) mỗi từ có câu điền từ dùng được: câu có ruby, câu đã đục lỗ, bản dịch, từ đúng, nghĩa và 25 ứng viên nhiễu xếp cùng từ loại (JMdict, cột `pos_tu_dung`, `so_cung_pos`; mỗi ứng viên ghi `[nhóm POS]`, loại đại từ/thán từ/liên từ/trợ từ/cụm cố định/tiền hậu tố trừ khi từ đúng cùng nhóm; cần `--raw` hoặc mặc định `~/.local/share/nihongo-data/raw`) (cùng cấp, cùng dạng đuôi, khác cách đọc, chưa nằm trong câu, không kanji ngoài cấp) kèm nghĩa tiếng Việt.
2. Người soạn chọn 3 từ (trong danh sách hoặc từ vựng khác cùng cấp hoặc thấp hơn) và ghi vào `data/vi/vocab-cloze/<n5|n4>.csv`, cột `card_id, word, d1, d2, d3, bo, trang_thai, nguoi_bien_soan, ghi_chu`. Câu không phân biệt được đáp án (danh từ nào cũng hợp, số nào cũng hợp) thì đặt `bo` = `1`, để trống `d1..d3` và ghi lý do ở `ghi_chu`: thẻ đó không được dùng làm câu điền từ. `word` là chữ của thẻ (đúng như `findClozeSlot` điền vào); `trang_thai` là `nhap` hoặc `duyet`. Bộ nhiễu phải chắc chắn không có từ nào khác hợp chỗ trống: ghi lý do loại ở `ghi_chu` nếu có từ gần đúng.
3. `data:build` kiểm định (lỗi thì dừng) rồi sinh `data/build/cloze-distractors.json` và bản cho trình duyệt `public/data/cloze-distractors.json` (`{ "<card_id>": [d1, d2, d3] }`, dòng bỏ ghi `null`; chỉ dòng `duyet`; thêm `nhap` với `--include-drafts`). Bản `public/` chỉ được ghi khi build vào thư mục mặc định (hoặc có `--public-out <dir>`). Ứng dụng tải tệp này lười, một lần; không tải được thì dùng nhiễu ngẫu nhiên. Tệp không được service worker precache (`globIgnores` có `public/data/**/*` trong `src/app/serwist/[path]/route.ts`, như `/audio`) và proxy bỏ qua nó (đuôi `.json`).
4. `data:check` kiểm lại: thẻ có câu dùng được, `word` khớp, `d1..d3` khác nhau và khác `word`, không đồng âm, đúng dạng đuôi, là từ vựng thật cùng cấp hoặc thấp hơn, không kanji ngoài cấp, và bản build/public khớp nguồn.

Quy tắc chọn ứng viên nằm ở `src/lib/domain/cloze-core.ts`, dùng chung cho ứng dụng và script (Node nạp trực tiếp file `.ts`, nên file này chỉ dùng cú pháp xóa kiểu được và import tương đối có đuôi `.ts`).

Thi thử lưu chữ ký đề (`sig`) gồm cả các lựa chọn, nên đổi bộ nhiễu đổi đề: bài làm dở đã lưu mà bộ đổi hoặc không tải được lúc mở lại sẽ bị hỏi làm lại (xem `buildMockTestMatching`).
