# Kế hoạch dùng thử (beta) — NiStudy

Trạng thái: Bản nháp — 07/12/2026, soát theo app 08/12/2026

Phiên bản: 0.2

Tài liệu này phục vụ mục "10–20 người dùng beta" của giai đoạn 7 trong `docs/00-plan.md`. Nó gồm: mục tiêu, việc cần làm trước khi mời, lời mời mẫu, kịch bản thử, cách góp ý và quy trình xử lý góp ý. Kịch bản bám checklist điện thoại ở `docs/05-test-plan.md` mục 6.2.

Repo là công khai. Không ghi tên, email, khóa hay thông tin cá nhân của người thử vào tài liệu này. Dùng mã người thử (P01, P02...).

---

## 1. Mục tiêu đợt thử

Đợt thử nhằm:
- tìm lỗi chặn (không đăng nhập được, mất dữ liệu ôn, màn không dùng được);
- tìm chỗ khó hiểu với người chưa quen app;
- kiểm giọng đọc và ghi âm trên máy thật: Windows, Android, iOS (các mục 4, 5, 6, 10 của checklist 6.2 chưa kiểm);
- thu cảm nhận về giao diện.

Không nhằm: đo hiệu năng chính xác, kiểm nội dung tiếng Nhật chuyên sâu (cần người bản ngữ soát, làm riêng).

Thời gian đề xuất: 2 tuần kể từ ngày gửi lời mời đầu tiên.

Tiêu chí kết thúc:
- ít nhất 10 người hoàn thành kịch bản ở mục 4 (các bước không đánh dấu "tùy chọn");
- mọi lỗi chặn đã sửa, hoặc đã có issue ghi rõ lý do chưa sửa.

Nếu sau 2 tuần chưa đủ 10 người: kéo dài thêm một tuần một lần, rồi kết thúc với số người hiện có và ghi rõ số đó trong case study.

---

## 2. Điều kiện trước khi mời (checklist cho tác giả)

Tick từng mục trước khi gửi lời mời.

- [ ] **Email đăng ký.** Dịch vụ email mặc định của Supabase giới hạn rất thấp số email mỗi giờ và chỉ để thử nghiệm. Có hai cách: cấu hình SMTP riêng trước khi mời nhiều người (hướng dẫn, mẫu thư tiếng Việt và cách kiểm: `docs/08-email.md`), hoặc mời theo đợt nhỏ (mỗi đợt vài người, cách nhau vài giờ). Nếu người thử gặp lỗi 429 khi đăng ký, bảo họ thử lại sau một giờ.
- [ ] **Đăng nhập Google.** Ứng dụng OAuth đang ở chế độ Testing: chỉ tài khoản trong danh sách Test users đăng nhập được. Thêm email người thử vào danh sách đó, hoặc bảo họ đăng ký bằng email và mật khẩu. Không ghi email người thử vào repo.
- [x] **Nội dung.** Toàn bộ nội dung N5–N4 (kana, kanji, từ vựng, ngữ pháp, bài đọc, bài nghe, kaiwa) đã duyệt 07–08/12/2026 theo ủy quyền của tác giả, qua nhiều lượt rà soát độc lập. Chưa có người bản ngữ soát; việc này không chặn beta, nhưng nội dung vẫn có thể sai. Trang chính có ghi chú "Bản thử" báo nội dung chưa được người bản ngữ soát, kèm link Góp ý; người thử có thể ẩn ghi chú.
- [ ] **Link Góp ý.** Mở link Góp ý (Cài đặt và chân trang). Phải ra form "Góp ý dùng thử" khi đã đăng nhập GitHub. Kiểm cả khi chưa đăng nhập GitHub: GitHub sẽ yêu cầu đăng nhập.
- [ ] **Môi trường.** Bản đang chạy dùng môi trường phát triển. Dữ liệu người thử (tài khoản, tiến độ ôn) có thể bị xóa khi chuyển sang môi trường chính thức. Phải nói trước với người thử (đã có trong lời mời mẫu).
- [ ] **Sentry.** Nếu bật Sentry trước đợt thử, cập nhật `/chinh-sach-rieng-tu` trước (xem `docs/05-test-plan.md` mục 5.7).
- [ ] **Bảng theo dõi** (mục 6.3) đã chuẩn bị, lưu ngoài repo nếu có thông tin liên lạc.
- [x] **Trắc nghiệm với người mới.** Kana không tính vào điều kiện 10 thẻ (FR-19), nên người chưa biết kana chưa mở được trắc nghiệm ngày đầu. Kịch bản bước 5 đã tính trường hợp này. Quyết định 08/12/2026: giữ nguyên FR-19 cho đợt thử; xem lại theo góp ý của người thử ở bước 5.

---

## 3. Lời mời mẫu

Gửi riêng từng người qua Messenger hoặc Zalo. Sửa phần trong ngoặc vuông.

### 3.1 Bản có GitHub

> Chào [tên], mình đang làm một web học tiếng Nhật cho người Việt (N5–N4), tên NiStudy. Mình cần bạn dùng thử khoảng 20–30 phút và cho mình biết chỗ nào lỗi hoặc khó hiểu.
>
> Link app: https://nihongo-one-red.vercel.app
>
> Bạn không cần biết tiếng Nhật trước. Nếu chưa biết chữ Nhật, ở màn đầu bạn chọn "Chưa biết" kana; phiên đầu sẽ học bảng chữ. Dùng được trên điện thoại hoặc máy tính. Mình có gửi kịch bản từng bước ở dưới, bạn làm theo là được.
>
> Góp ý: trong Cài đặt, mục Góp ý, bấm "Gửi góp ý" rồi điền form (cần tài khoản GitHub). Đừng ghi email hay thông tin cá nhân, và che email nếu chụp ảnh màn hình, vì trang góp ý công khai.
>
> Lưu ý: đây là bản thử. Nội dung có thể còn sai, và dữ liệu của bạn có thể bị xóa sau đợt thử. Bạn có thể tự xóa tài khoản trong Cài đặt bất cứ lúc nào.
>
> Cảm ơn bạn nhiều!

### 3.2 Bản cho người không có GitHub

> Chào [tên], mình đang làm một web học tiếng Nhật cho người Việt (N5–N4), tên NiStudy. Mình cần bạn dùng thử khoảng 20–30 phút và cho mình biết chỗ nào lỗi hoặc khó hiểu.
>
> Link app: https://nihongo-one-red.vercel.app
>
> Bạn không cần biết tiếng Nhật trước. Nếu chưa biết chữ Nhật, ở màn đầu bạn chọn "Chưa biết" kana; phiên đầu sẽ học bảng chữ. Dùng được trên điện thoại hoặc máy tính. Mình có gửi kịch bản từng bước ở dưới.
>
> Bạn không cần tài khoản GitHub. Cứ nhắn góp ý trực tiếp cho mình qua tin nhắn này (ghi rõ màn nào, chuyện gì xảy ra, máy gì). Mình sẽ tự ghi lại, không kèm tên bạn. Nếu gửi ảnh chụp màn hình, nhớ che email.
>
> Lưu ý: đây là bản thử. Nội dung có thể còn sai, và dữ liệu của bạn có thể bị xóa sau đợt thử. Bạn có thể tự xóa tài khoản trong Cài đặt bất cứ lúc nào.
>
> Cảm ơn bạn nhiều!

### 3.3 Kèm theo lời mời

Gửi thêm kịch bản ở mục 4 (dán vào tin nhắn hoặc gửi file). Nếu người thử dùng iPhone hoặc Android, nhắc họ làm các bước có ghi chú thiết bị.

---

## 4. Kịch bản thử (khoảng 20–30 phút)

Mỗi bước một việc. Sau mỗi bước có một câu hỏi nhỏ: người thử ghi nhanh (có/không, hoặc một câu). Nếu gặp lỗi, ghi lại bước nào và gửi góp ý (mục 5), rồi làm tiếp bước sau.

| # | Việc | Câu hỏi ghi nhận |
|---|---|---|
| 1 | Mở link app, vào trang giới thiệu. Bấm "Học miễn phí". Đăng ký bằng email ("Tạo tài khoản", rồi mở hộp thư bấm liên kết xác nhận) hoặc bấm "Tiếp tục với Google" | Có vào được màn "Khởi đầu" không? Mất bao lâu để nhận email? |
| 2 | Màn Khởi đầu có 3 câu: cấp học (N5/N4), "Bạn đã thuộc bảng chữ kana?" (Chưa biết/Đã biết), mục tiêu và ngày thi. Trả lời rồi bấm "Bắt đầu học" | Các câu hỏi có dễ hiểu không? |
| 3 | Mở "Ôn tập", làm một phiên ôn thẻ (ít nhất 5 thẻ). Bấm "Lật thẻ" trước, rồi chấm bằng các nút Quên, Khó nhớ, Nhớ, Dễ (mỗi nút có ghi thời gian ôn lại) | Bạn có hiểu mỗi nút nghĩa là gì không? Thẻ có hiện đủ nhanh không? |
| 4 | Bấm nút loa tròn cạnh chữ Nhật trên thẻ để nghe. Nếu không thấy nút loa, mở Cài đặt, mục Âm thanh, bấm "Nghe thử" và ghi lại thông báo | Có nghe được tiếng Nhật không? Giọng có dễ nghe không? Ghi thiết bị (Windows/Android/iPhone) |
| 5 | Mở tab "Kiểm tra". Nếu thấy "Chưa đủ thẻ…", ghi lại thông báo có dễ hiểu không rồi sang bước 6. Nếu mở được: chọn "Đọc" hoặc "Nghe", bấm "Bắt đầu", làm 10 câu | Có làm được bài không, hay gặp thông báo chưa đủ thẻ? Câu hỏi và đáp án có rõ ràng không? Có câu nào sai hoặc lạ không? |
| 6 | Mở mục Ngữ pháp, vào một bài, đọc và làm bài tập. (Các mục Ngữ pháp, Đọc, Nghe, Nói, Kaiwa: trên điện thoại nằm trong tab "Học"; trên máy tính nằm thẳng ở thanh bên trái, không có mục "Học".) | Phần giải thích tiếng Việt có dễ hiểu không? |
| 7 | Mở một bài đọc. Furigana mặc định đã bật, Bản dịch mặc định tắt: tắt rồi bật lại Furigana, bật Bản dịch, bấm loa ở một câu | Furigana và bản dịch có hoạt động không? |
| 8 | Mở một bài nghe. Bấm "▶ Phát hội thoại", thử đổi tốc độ "Chậm/Thường", bấm nút "Lời thoại" để ẩn/hiện lời thoại | Giọng có chạy hết bài, không dừng giữa chừng không? |
| 9 | Mở "Nói", chọn một bài shadowing. Làm theo từng câu: bấm "♪ Nghe mẫu", bấm "Ghi" (trình duyệt hỏi micro lúc này), bấm "Dừng", rồi "▶ Nghe lại". Bản ghi chỉ lưu trên máy của bạn | Ghi và nghe lại được không? Trình duyệt xin micro lúc nào? Ghi thiết bị |
| 10 | Mở "Kaiwa", chọn một kịch bản, bấm "▶ Bắt đầu", chọn câu trả lời. Nếu chọn sai, app có giải thích và cho thử lại | Lựa chọn và phản hồi có dễ hiểu không? |
| 11 | (Tùy chọn) Vào Cài đặt, bấm "Cài ứng dụng lên thiết bị". Android/máy tính: bấm "Cài ứng dụng" nếu có. iPhone: trong Safari bấm Chia sẻ, "Thêm vào Màn hình chính" | Có làm theo được không? Có biểu tượng trên màn hình chính không? |
| 12 | (Tùy chọn, 40 phút) Làm một bài thi thử: chọn N5 hoặc N4, bấm "Bắt đầu"; có thể nộp sớm bằng "Nộp bài" | Đồng hồ, lần phát nghe và nộp bài có đúng như bạn hiểu không? |

Câu hỏi cảm nhận cuối cùng (làm sau khi xong kịch bản):

1. Dễ dùng: 1 (rất khó) đến 5 (rất dễ).
2. Giao diện: 1 (rất xấu) đến 5 (rất đẹp).
3. Bạn có muốn dùng tiếp không: 1 (chắc chắn không) đến 5 (chắc chắn có).
4. Điều bạn thích nhất (một câu).
5. Điều khó chịu nhất (một câu).

Người thử trả lời trong tin nhắn cho tác giả. Tác giả ghi điểm vào bảng ở mục 6.3.

---

## 5. Cách góp ý

Có hai đường:

1. **Có GitHub.** Bấm "Góp ý" trong Cài đặt hoặc ở chân trang. Trang mở form "Góp ý dùng thử". Các ô: màn hình hoặc chức năng, bước trong kịch bản (tùy chọn, số 1–12), chuyện gì xảy ra, mong đợi gì, thiết bị và trình duyệt, mức độ (Lỗi chặn không dùng được, Lỗi khó chịu, Góp ý cải thiện, Khen).
2. **Không có GitHub.** Nhắn trực tiếp cho tác giả. Tác giả chép thành issue theo mẫu, không ghi tên người thử.

Nhắc người thử:
- Repo công khai: ai cũng đọc được góp ý.
- Không ghi email, mật khẩu, số điện thoại hay thông tin cá nhân.
- Ảnh chụp màn hình: che email và tên trước khi gửi.

---

## 6. Quy trình xử lý góp ý (cho tác giả)

### 6.1 Từng bước

1. **Mỗi góp ý một issue.** Một tin nhắn có nhiều ý thì tách nhiều issue. Issue từ tin nhắn trực tiếp: dùng mẫu "Góp ý dùng thử", không ghi tên, chỉ ghi mã người thử.
2. **Phân loại** theo trường "Mức độ" của mẫu. Mẫu "Góp ý dùng thử" tự gắn nhãn `beta`; lỗi chặn thì gắn thêm nhãn `loi-chan` (hai nhãn đã có trên GitHub).
3. **Gộp trùng.** Nhiều người báo cùng một lỗi thì giữ một issue, ghi các mã người thử đã gặp, đóng các issue trùng và trỏ về issue chính.
4. **Thời hạn.** Lỗi chặn: sửa trong 48 giờ kể từ khi nhận (hoặc ghi rõ lý do chưa sửa trong issue). Lỗi khó chịu: xếp vào backlog. Góp ý cải thiện: xét sau đợt thử.
5. **Phản hồi.** Khi sửa xong, báo lại người thử (qua kênh họ đã gửi).
6. **Ghi kết quả.** Cuối đợt thử, ghi vào `docs/06-case-study.md` mục 8 (Beta): số người đã mời và đã xong kịch bản, số issue theo mức độ, các thay đổi đã làm, điểm trung bình 3 câu cảm nhận có thang điểm (kèm số người trả lời). Không bịa số: chỉ ghi số thật từ bảng theo dõi.

### 6.2 Nhật ký lỗi nền tảng

Lỗi liên quan giọng đọc, ghi âm, cài PWA trên máy thật: ghi kết quả vào cột "Kết quả" của checklist 6.2 trong `docs/05-test-plan.md` (ngày, thiết bị, phiên bản hệ điều hành, trình duyệt).

### 6.3 Bảng theo dõi người thử (mẫu)

Chỉ dùng mã, không ghi tên hay email. Thông tin liên lạc (nếu cần) lưu ngoài repo.

| Mã | Thiết bị | Trình duyệt | Ngày mời | Đã xong kịch bản | Số góp ý |
|---|---|---|---|---|---|
| P01 | | | | | |
| P02 | | | | | |
| P03 | | | | | |
| P04 | | | | | |
| P05 | | | | | |

Điểm cảm nhận (cùng mã, lưu cùng chỗ):

| Mã | Dễ dùng (1–5) | Giao diện (1–5) | Dùng tiếp (1–5) | Thích nhất | Khó chịu nhất |
|---|---|---|---|---|---|
| P01 | | | | | |

Bảng thật lưu ngoài repo (bảng tính riêng của tác giả). Bản trong repo chỉ giữ mẫu trống.

---

## 7. Quyền riêng tư với người thử

- Dữ liệu người thử được xử lý theo trang `/chinh-sach-rieng-tu`. Nói rõ với người thử rằng họ có thể đọc trang đó.
- Người thử tự xóa tài khoản trong Cài đặt bất cứ lúc nào. Việc xóa gỡ dữ liệu học của họ.
- Bản ghi âm shadowing chỉ lưu trên máy của họ, không gửi lên máy chủ. Cài đặt có nút xóa mọi bản ghi.
- Môi trường dùng thử là môi trường phát triển: dữ liệu có thể bị xóa sau đợt thử. Đã nói trong lời mời.
- Góp ý trên GitHub là công khai. Người thử không ghi thông tin cá nhân vào đó.
- Tác giả không đưa tên, email hay thông tin liên lạc của người thử vào repo, issue hay tài liệu.

---

## Tài liệu liên quan

- `docs/00-plan.md`: giai đoạn 7.
- `docs/05-test-plan.md`: mục 6.2 (checklist điện thoại), mục 7.1 (rủi ro).
- `docs/06-case-study.md`: mục 8 (kết quả beta).
- `.github/ISSUE_TEMPLATE/beta-feedback.yml`: mẫu "Góp ý dùng thử".
