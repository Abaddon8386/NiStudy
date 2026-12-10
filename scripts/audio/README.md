# Dựng âm thanh giọng nhân vật (VOICEVOX)

Dựng sẵn file MP3 cho bài Nghe (40 bài) và Kaiwa (30 kịch bản) bằng engine VOICEVOX chạy trên máy. Không chạy trong CI.

## Chạy

1. Mở engine VOICEVOX (bản cài sẵn trên máy, không phân phối lại) để nó nghe ở `http://127.0.0.1:50021`
   (đổi bằng biến `VOICEVOX_URL`). Kiểm: `curl http://127.0.0.1:50021/version`.
2. Cần `ffmpeg` trong PATH (chuyển WAV sang MP3 mono 24 kHz 32 kbps qua ống, không ghi WAV ra đĩa).
3. Từ thư mục gốc: `corepack pnpm@12.17.0 audio:build`
   - `--cast a,b` chỉ dựng một số dàn; `--only <id bài>` chỉ một bài; `--dry` chỉ đếm việc.
   - Chỉ câu đổi (văn bản, giọng, phiên bản engine) được dựng lại, theo mã băm trong `scripts/audio/vv-state.json`.
   - Chạy đủ (không `--only`/`--cast`) thì file thừa bị xóa. Vượt 30 MB thì script thoát mã 2: dừng và báo.

## Kết quả

- `public/audio/vv/<dàn>/<id bài>/<số câu>.mp3`; bài nghe: câu theo thứ tự trải phẳng các đoạn; kaiwa: chỉ số lượt
  (lượt đối tác và phương án đúng của người học).
- `public/audio/vv/sample/<giọng>.mp3`: câu mẫu của nút "Nghe thử" ở Cài đặt.
- `public/audio/vv/manifest.json`: giọng theo người nói, số câu, chữ ký văn bản, thời lượng. App chỉ dùng bộ clip khi
  số câu và chữ ký khớp nội dung hiện tại; lệch thì rơi về giọng máy, nên sửa nội dung bài rồi nhớ chạy lại lệnh này.

## Bảng gán giọng

Một file duy nhất: `src/lib/speech/voicevox-cast.json` (giọng, dàn A/B/C, giới tính theo tên). Văn bản đưa vào VOICEVOX là cách
đọc kana lấy từ ruby (không đưa kanji). Credit bắt buộc `VOICEVOX:<tên>` hiển thị dưới trình phát và ở `/nguon-du-lieu`.
Điều khoản: `docs`/ghi chú ngoài repo; không có nút tải gói âm thanh.
