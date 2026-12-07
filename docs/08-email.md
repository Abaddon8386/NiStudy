# 08. Email xác thực: SMTP riêng và mẫu thư

Phiên bản 0.1, 07/12/2026. Tài liệu hướng dẫn cho tác giả; không chứa khóa hay mật khẩu. Nguồn đã đọc ngày 07/12/2026, giá và giới hạn của nhà cung cấp có thể đổi, kiểm lại trên trang của họ trước khi đăng ký.

## 1. Vì sao cần SMTP riêng

- App gửi 2 loại email: xác nhận đăng ký (kể cả gửi lại) và đặt lại mật khẩu.
- Dịch vụ mặc định của Supabase chỉ để thử: "Supabase Auth will refuse to deliver messages to addresses that are not part of the project's team", giới hạn "2 messages per hour", và là "best-effort" (https://supabase.com/docs/guides/auth/auth-smtp). Người thử bên ngoài nhóm sẽ không nhận được thư.
- Khi lưu SMTP riêng, Auth gửi tới mọi địa chỉ nhưng bị đặt trần 30 thư mỗi giờ để bảo vệ uy tín người gửi; nâng được ở Authentication, Rate Limits (cùng trang).

## 2. Chọn dịch vụ

Hiện chưa có tên miền riêng. Điều này quyết định lựa chọn.

| Dịch vụ | Gói miễn phí | Gửi tới địa chỉ bất kỳ khi chưa có tên miền? | Ghi chú |
|---|---|---|---|
| Resend | 100 thư/ngày, 3.000/tháng, 3 tên miền (https://resend.com/pricing) | Không. Địa chỉ thử `onboarding@resend.dev` "can only send emails to the email address associated with your Resend account" (https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). Cần tên miền đã xác minh | Supabase có trong danh sách khuyến nghị |
| Brevo | 300 thư/ngày (https://www.brevo.com/free-smtp-server) | Không đáng tin. Brevo nói tên miền thư miễn phí (@gmail.com...) không xác thực được, bị thay địa chỉ gửi và có nguy cơ vào spam hoặc bị từ chối (https://help.brevo.com/hc/en-us/articles/17286219877778). Hướng dẫn Supabase của Brevo yêu cầu người gửi thuộc tên miền đã xác thực SPF/DKIM (https://developers.brevo.com/docs/supabase-smtp-integration) | Host `smtp-relay.brevo.com`, cổng 587, mật khẩu là SMTP key (không phải API key) |
| Gmail SMTP | Hạn mức do Google đặt (Workspace: 2.000 thư/ngày/người dùng; tài khoản Gmail cá nhân thấp hơn, chưa kiểm được con số chính thức) | Có. Gửi từ chính địa chỉ @gmail.com qua `smtp.gmail.com` (cổng 465 hoặc 587), thư do Google ký nên SPF/DKIM/DMARC của gmail.com hợp lệ | Cần bật xác minh 2 bước và tạo "mật khẩu ứng dụng". Bài hướng dẫn của Supabase viết cho Workspace (https://supabase.com/docs/guides/troubleshooting/using-google-smtp-with-supabase-custom-smtp-ZZzU4Y); với Gmail cá nhân chưa kiểm được. Người nhận thấy tên người gửi là hộp thư cá nhân của bạn |
| Amazon SES | Không có gói miễn phí vĩnh viễn đáng tin cậy khi mới mở (chưa đọc trang giá) | Cần xác minh tên miền hoặc địa chỉ gửi, và ban đầu ở sandbox chỉ gửi tới địa chỉ đã xác minh (chưa kiểm tài liệu hiện hành) | Bỏ qua cho beta |

Khuyến nghị:
- Ngay bây giờ, chưa có tên miền: Gmail SMTP bằng một hộp thư Gmail riêng cho dự án (không dùng hộp thư chính), tên người gửi "NiStudy". Đây là cách duy nhất trong bảng gửi được tới địa chỉ bất kỳ và qua được xác thực. Hạn chế: hộp thư thật bị lộ ở trường From, Google có thể giới hạn hay khóa nếu bị coi là gửi hàng loạt; chỉ hợp lý cho đợt beta nhỏ (vài chục người). Cần xác minh 2 bước trước.
- Khi có tên miền: Resend (xác minh tên miền, thêm bản ghi DNS SPF/DKIM, gửi từ `no-reply@<tên miền>`; thêm DMARC). Gói miễn phí 100 thư/ngày đủ cho beta; đặt người gửi thuộc tên miền riêng để không phụ thuộc hộp thư cá nhân. Brevo là phương án thay thế nếu cần hạn mức ngày cao hơn.

## 3. Cấu hình trên Supabase dashboard (project nihongo-dev)

Tác giả tự làm; không dán mật khẩu vào chat hay Git.

1. Authentication, Emails (hoặc Settings), SMTP Settings: bật Enable custom SMTP.
2. Điền:
   - Sender email: địa chỉ gửi (Gmail: chính địa chỉ Gmail dùng đăng nhập SMTP; Resend: địa chỉ thuộc tên miền đã xác minh).
   - Sender name: `NiStudy`.
   - Host / Port / Username / Password: lấy từ nhà cung cấp (Gmail: `smtp.gmail.com`, 587 hoặc 465, mật khẩu ứng dụng; Resend: theo trang SMTP của Resend).
3. Lưu. Authentication, Rate Limits: nâng giới hạn email lên mức hợp lý (mặc định sau khi bật là 30 thư/giờ; một đợt mời 10 người chỉ cần vài chục).
4. Authentication, Email Templates, mục Confirm signup: dán Subject và nội dung từ `supabase/templates/confirmation.html`. Subject: `Xác nhận email để bắt đầu học trên NiStudy`.
5. Mục Reset password: dán nội dung `supabase/templates/recovery.html`. Subject: `Đặt lại mật khẩu NiStudy`.
6. Link hết hạn theo "Email OTP expiration" (mặc định 1 giờ, https://supabase.com/docs/guides/auth/passwordless-login/auth-email-otp; đổi mục này đổi cả link xác nhận). Mẫu ghi "1 giờ": sửa chữ trong mẫu nếu đổi giá trị.
7. Các mục khác (Invite, Magic link, Change email) app không dùng; để nguyên.

## 4. Mẫu thư

- Dùng `token_hash` thay vì `{{ .ConfirmationURL }}`: link không phụ thuộc "code verifier" PKCE lưu ở trình duyệt đã đăng ký, nên mở thư ở trình duyệt/điện thoại khác vẫn xác nhận được. Route `src/app/auth/confirm/route.ts` đã xử lý `token_hash` + `type`, không cần sửa code.
- Đích dựa trên `{{ .RedirectTo }}` (giá trị app truyền vào lúc gọi) nên đúng môi trường gửi:

| Luồng | Mẫu tạo ra |
|---|---|
| Đăng ký, localhost | `http://localhost:3000/auth/confirm?token_hash=<hash>&type=email` |
| Đăng ký, production | `https://nihongo-one-red.vercel.app/auth/confirm?token_hash=<hash>&type=email` |
| Đặt lại mật khẩu, localhost | `http://localhost:3000/auth/confirm?luong=dat-lai&token_hash=<hash>&type=recovery` |
| Đặt lại mật khẩu, production | `https://nihongo-one-red.vercel.app/auth/confirm?luong=dat-lai&token_hash=<hash>&type=recovery` |

- Biến dùng: `{{ .RedirectTo }}`, `{{ .TokenHash }}` (cú pháp theo https://supabase.com/docs/guides/auth/auth-email-templates). `type=email` là loại tài liệu Supabase dùng cho link xác nhận đăng ký; `planConfirm` cũng nhận `signup`.
- Lưu ý: link đặt lại mật khẩu nối bằng `&` vì `RedirectTo` đã có `?luong=dat-lai`; link đăng ký nối bằng `?` vì `RedirectTo` không có query. Nếu sau này đổi `emailRedirectTo` ở app (thêm hoặc bỏ query) phải sửa mẫu theo. Nếu app gọi mà không truyền redirect, `RedirectTo` rỗng và link hỏng; hiện mọi nơi gọi đều truyền.
- HTML dùng bố cục table, style inline, font Be Vietnam Pro có dự phòng Arial (không nạp font ngoài), chữ thân 16px, phụ 14px, nút cao 52px, có bản tối bằng `prefers-color-scheme` (Gmail/Outlook có thể tự đảo màu theo cách riêng).
- Tương phản (WCAG): chữ chính/nền trắng 16,37; chữ phụ #636361/trắng 6,02 và /nền giấy 5,33; chữ trắng/nút xanh #1b6e66 6,05; chế độ tối: chữ chính 12,46, chữ phụ 8,39, chữ mực/nút vàng 11,83, link vàng 10,16.
- Xem trước (không nằm trong repo): `C:/Users/hai/.local/share/nihongo-visual-audit/email-templates/`.

## 5. Kiểm sau khi bật

1. Đăng ký email mới ở `localhost:3000` (dùng hộp thư thật khác tài khoản gửi): nhận thư, subject đúng, bấm nút vào `/khoi-dau`. Lặp lại ở production.
2. Quên mật khẩu: nhận thư, bấm vào `/dat-lai-mat-khau`, đặt mật khẩu mới, đăng nhập lại.
3. Mở link ở trình duyệt khác với nơi đăng ký (hoặc trên điện thoại): phải xác nhận được.
4. Mở link lần hai: thấy thông báo hết hạn/đã dùng (đúng thiết kế).
5. Kiểm thư không vào spam; ở Gmail, "Show original" xem SPF, DKIM, DMARC đều `PASS`.
6. Thử gửi lại email xác nhận hai lần trong 60 giây: app phải báo chờ (Supabase giới hạn 60 giây mỗi lần cho cùng người dùng).
7. Kiểm bản tối trên điện thoại và Gmail web.

## 6. Rủi ro đã biết

- Trình quét link (Microsoft Safe Links, một số bộ lọc doanh nghiệp) mở trước link GET dùng một lần; Supabase nêu quét "uses up" link và người dùng thấy "Token has expired or is invalid". Đã xử lý: `GET /auth/confirm?token_hash=..&type=..` không gọi `verifyOtp` mà chuyển hướng 303 tới trang trung gian `/xac-nhan-email` (giữ `token_hash`, `type`, `luong`); chỉ khi người dùng bấm nút ("Xác nhận và bắt đầu" / "Tiếp tục đặt mật khẩu mới") trình duyệt mới `POST /auth/confirm` (kiểm Origin cùng nguồn, chống login CSRF) và `verifyOtp` chạy. Mẫu email không đổi. Trang trung gian noindex, không vào thống kê. Hạn chế còn lại: máy quét chạy trình duyệt thật và tự bấm nút (hiếm) vẫn tiêu token; khi đó người dùng gửi lại email như thường lệ. Nhánh `code` (PKCE, Google) vẫn xác minh ngay ở GET vì không phải link email dùng một lần cho người lạ quét.
- Gmail SMTP: hạn mức/khóa tài khoản do Google; theo dõi cảnh báo bảo mật của hộp thư gửi.
- Không bật theo dõi link/mở thư ở nhà cung cấp: link bị viết lại sẽ hỏng.
- Khi có tên miền: đổi sender sang tên miền, thêm SPF/DKIM/DMARC, cập nhật `docs/07-beta.md` và chính sách riêng tư nếu nhà cung cấp là bên xử lý dữ liệu mới (email người dùng đi qua họ).
