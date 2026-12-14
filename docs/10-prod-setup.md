# 10. Dựng Supabase production (`nihongo-prod`) và chuyển Vercel

Phiên bản 0.1, 08/12/2026. Hướng dẫn cho tác giả tự làm. Không ghi khóa, mật khẩu, email cá nhân hay mã project thật vào tài liệu này, chat hay Git. Dùng `<prod-ref>` cho mã project prod.

Chỗ ghi "cần kiểm" là điều chưa xác minh được từ repo; giao diện Supabase/Google/Vercel có thể đã đổi tên mục.

## 0. Mục đích và khi nào làm

- Hiện production Vercel dùng chung `nihongo-dev` (ADR-0007 dự kiến tách hai project). Tách để dữ liệu người dùng thật không lẫn với dữ liệu thử, và để dev còn chỗ thử migration.
- Làm khi: toàn bộ nội dung N5–N4 đã duyệt (xong 08/12/2026) và trước khi mời beta (`docs/07-beta.md`).
- Thứ tự: 1 tạo project, 2 migration, 3 kiểm RLS, 4 import nội dung, 5 SMTP, 6 Google, 7 Vercel, 8 kiểm sau chuyển. Chỉ đổi Vercel (bước 7) sau khi bước 1–6 xong, để người dùng không gặp project trống.
- Người dùng đang có trên dev (tài khoản, tiến độ học) KHÔNG tự sang prod. Beta bắt đầu từ prod trống.

## Chuẩn bị

- [ ] Tài khoản Supabase đã đăng nhập, cùng org với `nihongo-dev` (org "Nihongo Free", gói Free).
- [ ] Máy có repo ở `main`, đã `git pull`, tree sạch. `corepack pnpm@12.17.0 install --frozen-lockfile` đã chạy.
- [ ] `corepack pnpm@12.17.0 data:check` đạt (60/60 hoặc số hiện hành).
- [ ] Mở sẵn: Supabase dashboard, Vercel project `nihongo`, Google Cloud Console (client OAuth đang dùng), GitHub Actions của repo.
- [ ] Một trình quản lý mật khẩu để cất mật khẩu database và khóa của prod. Không lưu vào file trong repo.
- [ ] Chọn thời điểm ít người dùng dev. Ghi lại giá trị 3 biến Supabase hiện có trên Vercel (chỉ để quay lui, xem mục 9) vào trình quản lý mật khẩu.

## 1. Tạo project và cấu hình Auth

Giống `nihongo-dev`.

- [ ] Dashboard, New project: org "Nihongo Free", tên `nihongo-prod`, vùng Singapore (Southeast Asia).
- [ ] Đặt mật khẩu database mạnh, cất vào trình quản lý mật khẩu.
- [ ] Tắt "tự cấp quyền API" cho bảng mới (Data API auto-expose; mục này nằm ở form tạo project hoặc Settings, API; cần kiểm vị trí hiện hành). Bật tự bật RLS cho bảng mới. Cả hai chỉ chọn được lúc tạo project ở một số phiên bản; nếu lỡ bỏ qua, ghi vào đầu mục 3 và kiểm kỹ.
- [ ] Ghi `<prod-ref>` (đoạn đầu của URL `https://<prod-ref>.supabase.co`).
- [ ] Authentication, Sign In / Providers, Email: bật đăng ký bằng email, bật xác nhận email (Confirm email). Cần kiểm tên mục.
- [ ] Mật khẩu tối thiểu 8 ký tự (Authentication, Sign In / Providers hoặc Password settings).
- [ ] Authentication, URL Configuration: Site URL = `https://nihongo-one-red.vercel.app`. Redirect URLs thêm `https://nihongo-one-red.vercel.app/**`. Nếu cần thử trên máy với prod thì thêm `http://localhost:3000/**` tạm thời rồi gỡ sau (không khuyến nghị: dev đã phục vụ việc này).
- [ ] Email OTP expiration để mặc định (1 giờ), khớp chữ trong mẫu thư.
- [ ] Ghi 3 giá trị từ Settings, API (cất vào trình quản lý mật khẩu, KHÔNG dán vào chat/Git): Project URL, khóa publishable (anon), khóa service role (secret). Cần kiểm: Supabase đang đổi tên khóa (publishable/secret thay anon/service_role); app và `scripts/data/import.mjs` chấp nhận khóa dùng được với `createClient`, nhưng chưa thử khóa dạng `sb_secret_...` cho route xóa tài khoản trên prod.

## 2. Áp migration

Áp bằng SQL editor của dashboard (không dùng Supabase CLI nối cloud), đúng thứ tự tên file, MỖI FILE MỘT LẦN, mỗi file một lần chạy trong SQL editor mới. Dừng ngay nếu có lỗi, không chạy tiếp file sau.

Cách làm cho mỗi file: mở file trong repo, sao chép toàn bộ nội dung, dán vào SQL editor của `nihongo-prod` (kiểm tên project trên góc trái trước khi bấm Run), Run, đọc kết quả. Nếu hộp "destructive operations" hiện ra, đọc nội dung rồi bấm Run query (chỉ xảy ra với lệnh có `delete`/`drop`).

Thứ tự:

1. `20261118000001_profiles.sql`
2. `20261118000002_content.sql`
3. `20261118000003_learning.sql`
4. `20261119000001_service_role_content.sql` (grant riêng cho `service_role` vì đã tắt tự cấp quyền API; thiếu file này thì `data:import` và route xóa tài khoản lỗi quyền)
5. `20261119000002_dashboard_quiz.sql`
6. `20261122000001_dashboard_study_days.sql`
7. `20261128000001_grammar.sql`
8. `20261129000001_reading.sql`
9. `20261130000001_listening.sql`
10. `20261201000001_kaiwa.sql`
11. `20261207000001_review_clock_skew.sql`
12. `20261207000002_content_published_only.sql`
13. `20261214000001_unpublished_cards.sql`

Checklist:

- [ ] File 1–13 đều chạy "Success", không lỗi.
- [ ] Đối chiếu số file: `ls supabase/migrations/*.sql` có đúng 13 file. Nếu sau này có thêm file mới hơn 20261214000001, áp thêm theo thứ tự tên.
- [ ] Ghi vào sổ cá nhân: file cuối đã áp trên prod và ngày giờ.

Ghi chú:

- Dev không có bảng ghi phiên bản migration (áp tay), prod cũng vậy. Mỗi lần có migration mới, tự nhớ áp lên prod sau khi đã áp và kiểm trên dev.
- Cần kiểm: nếu file nào lỗi vì thiếu extension hay schema, ghi lại thông báo lỗi và báo lại, đừng sửa SQL trên dashboard.

## 3. Kiểm RLS nhanh (chỉ đọc)

Chạy trong SQL editor của prod. Các câu dưới chỉ đọc.

```sql
-- Mọi bảng trong public phải bật RLS (cột rowsecurity = true).
select tablename, rowsecurity from pg_tables
where schemaname = 'public' order by tablename;

-- Chính sách hiện có.
select tablename, policyname, cmd, roles from pg_policies
where schemaname = 'public' order by tablename, policyname;

-- Quyền của anon/authenticated trên bảng public (soát bảng nào anon ghi được).
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
```

- [ ] Mọi bảng `rowsecurity = true`.
- [ ] `anon` không có insert/update/delete trên bảng nào; dữ liệu người dùng (hồ sơ, lịch sử học, bài đã làm, v.v.) không đọc được bởi `anon`.
- [ ] Bảng nội dung (thẻ, chi tiết, bài đọc/nghe, kaiwa) chỉ có select cho client, và chính sách chỉ cho thấy mục published (migration 12).
- [ ] Nếu kết quả khác dự kiến: DỪNG, không chuyển Vercel. So sánh với kết quả cùng câu trên `nihongo-dev`.
- [ ] Không chạy `supabase/tests/*.sql` trên prod khi đã có người dùng thật: các test seed và xóa dữ liệu thử (mỗi file ROLLBACK, nhưng vẫn là ghi). Kiểm đầy đủ đã có ở CI (`.github/workflows/sql-tests.yml` chạy mọi migration và test trên Supabase local) và ở dev. Chỉ khi cần kiểm prod thì chạy TRƯỚC khi mở cho người dùng, từng file một, đọc kết quả; thứ tự gợi ý: `profiles_rls.sql`, `content_rls.sql`, `learning_rpc.sql`, `grammar.sql`, `reading.sql`, `listening.sql`, `kaiwa.sql`, `dashboard_quiz.sql`, `dashboard_study_days.sql`. Chạy lần lượt vì file có thể dùng chung id thử. Cần kiểm: một số test có thể cần dữ liệu nội dung đã import (xem đầu mỗi file), hãy chạy sau bước 4.

## 4. Import nội dung

`data/build` đã chứa toàn bộ nội dung đã duyệt (N5–N4: kana, kanji, từ vựng, ngữ pháp, đọc, nghe, kaiwa). Import bằng khóa service role của prod.

Cảnh báo quan trọng: `scripts/data/import.mjs` tự đọc `.env.local` (đang trỏ DEV) nhưng chỉ cho giá trị chưa có trong môi trường shell. Vì vậy PHẢI đặt cả hai biến trong shell của lần chạy này, nếu không script sẽ import vào dev. Không sửa `.env.local`.

PowerShell (trong thư mục repo):

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = "https://<prod-ref>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = Read-Host "Dán khóa service role prod"
corepack pnpm@12.17.0 data:import -- --dir data/build --dry-run
corepack pnpm@12.17.0 data:import -- --dir data/build
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
Remove-Item Env:NEXT_PUBLIC_SUPABASE_URL
```

- `Read-Host` hiện chữ khi gõ; dán xong xóa lịch sử cửa sổ hoặc đóng cửa sổ PowerShell sau khi chạy. Có thể dùng `-AsSecureString` nhưng khi đó cần chuyển đổi, và ở đây không cần thiết hơn việc đóng cửa sổ.
- Lệnh `--dry-run` chỉ in số dòng, không kết nối. Dòng "cards published" phải bằng số thẻ (nội dung đã duyệt hết). Nếu số published thấp hơn tổng thẻ, DỪNG và hỏi trước: bản build có thể không phải bản đã duyệt.
- Script dùng upsert theo lô 500, chạy lại an toàn; `data_sources` thay toàn bộ. KHÔNG dùng thư mục `build-drafts` ngoài repo cho prod.

Checklist:

- [ ] Dry-run: đúng số dòng và published dự kiến.
- [ ] Import: mọi bảng in "upsert N/N dòng", không có dòng "LỖI".
- [ ] Đóng cửa sổ shell đã dán khóa. Không để biến môi trường prod còn trong shell dùng cho việc dev.
- [ ] Kiểm lại trong SQL editor (chỉ đọc): `select count(*) from cards;` và `select count(*) from cards where published;` khớp dry-run.
- [ ] Kiểm anon thấy nội dung published: dùng trang production sau bước 7 (mục 8), không cần kiểm riêng ở đây.

## 5. SMTP và mẫu email

Làm theo `docs/08-email.md` mục 3 trên project `nihongo-prod`.

- [ ] Bật custom SMTP (chưa có tên miền: Gmail SMTP với hộp Gmail riêng của dự án; có tên miền: Resend). Sender name `NiStudy`.
- [ ] Rate Limits email nâng lên mức đủ cho đợt mời.
- [ ] Mẫu Confirm signup: dán `supabase/templates/confirmation.html`, subject `Xác nhận email để bắt đầu học trên NiStudy`.
- [ ] Mẫu Reset password: dán `supabase/templates/recovery.html`, subject `Đặt lại mật khẩu NiStudy`.
- [ ] Mật khẩu SMTP chỉ nhập trên dashboard, không dán vào chat/Git.
- [ ] Kiểm thư thật ở mục 8 (đăng ký, đặt lại mật khẩu).

Nếu chưa muốn cấu hình SMTP, có thể mời theo đợt nhỏ như `docs/07-beta.md` mục 2, nhưng dịch vụ mặc định chỉ gửi tới thành viên team của project, nên người thử ngoài nhóm không nhận được thư. Với prod, nên cấu hình SMTP trước khi mời.

## 6. Google OAuth

Project prod có `<prod-ref>` khác dev nên redirect URI của Supabase khác.

- [ ] Google Cloud Console, client OAuth đang dùng: thêm vào "Authorized redirect URIs": `https://<prod-ref>.supabase.co/auth/v1/callback`. Giữ URI của dev nếu vẫn dùng chung client. (Dùng chung một client cho dev và prod được; tách client riêng là tùy chọn, cần quyết.)
- [ ] Supabase prod, Authentication, Sign In / Providers, Google: bật, dán Client ID và Client secret từ Google Cloud. Secret chỉ nhập trên dashboard.
- [ ] Callback URL do Supabase hiển thị khớp URI vừa thêm.
- [ ] App OAuth đang ở chế độ Testing: chỉ "Test users" đăng nhập được. Thêm email người thử vào Test users (OAuth consent screen). Không ghi email người thử vào repo. Giới hạn của chế độ Testing xem `docs/07-beta.md` mục 2.
- [ ] Màn Google hiện tên miền `supabase.co` (custom domain là tính năng trả phí); chấp nhận như dev.
- [ ] Cần kiểm: tên mục trong Google Cloud (Google Auth Platform / OAuth consent screen) đổi theo thời gian.

Biến `NEXT_PUBLIC_AUTH_GOOGLE=1` đặt ở bước 7, chỉ sau khi provider prod đã bật.

## 7. Vercel đổi biến và redeploy

Quan trọng: biến `NEXT_PUBLIC_*` được nhúng lúc build. Đổi giá trị chưa đủ, phải redeploy.

Vercel project `nihongo`, Settings, Environment Variables:

- [ ] `NEXT_PUBLIC_SUPABASE_URL`: sửa phạm vi **Production** thành `https://<prod-ref>.supabase.co`.
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`: phạm vi Production = khóa publishable của prod.
- [ ] `SUPABASE_SERVICE_ROLE_KEY`: phạm vi Production = khóa service role của prod (đánh dấu Sensitive nếu có). Không có tiền tố `NEXT_PUBLIC_`.
- [ ] `NEXT_PUBLIC_AUTH_GOOGLE=1` giữ nguyên (cần provider Google prod đã bật ở bước 6).
- [ ] `ENABLE_EXPERIMENTAL_COREPACK=1` giữ nguyên.
- [ ] Phạm vi Preview và Development: giữ trỏ `nihongo-dev` (theo ADR-0007). Nếu hiện biến chỉ có một dòng chung cho mọi môi trường, tách thành các dòng riêng theo phạm vi trước khi sửa. Không để Preview dùng khóa prod.
- [ ] Không đặt `DEV_LOGIN_EMAIL`, `DEV_LOGIN_PASSWORD` trên Vercel (route dev trả 404 ngoài development, nhưng không đưa vào).
- [ ] Redeploy production: Deployments, chọn bản `main` mới nhất, Redeploy, KHÔNG dùng lại bộ nhớ đệm build (bỏ chọn "Use existing Build Cache") để chắc chắn nhúng biến mới. Cần kiểm: tên tùy chọn trong giao diện Vercel.
- [ ] Production chỉ lên khi Deployment Checks (CI) xanh: kiểm CI xanh trên `main`. Nếu cần ngay, dùng Promote/Force Promote trong trang deployment.
- [ ] Nếu bản build có biến Sentry/Analytics, không đổi gì thêm.

Kiểm bundle không có khóa: CI đã quét `.next/static` tìm `service_role`/`SUPABASE_SERVICE_ROLE_KEY`. Sau redeploy, chắc chắn không dán khóa vào biến có tiền tố `NEXT_PUBLIC_`.

## 8. Kiểm sau chuyển

Làm trên `https://nihongo-one-red.vercel.app` bằng cửa sổ ẩn danh, tài khoản thử riêng (email thật của bạn, không dùng tài khoản `dev-test@...` — tài khoản và route đăng nhập nhanh chỉ dành cho dev, không tạo trên prod).

- [ ] Vào `/` khi chưa đăng nhập: sang `/gioi-thieu`, không lỗi.
- [ ] DevTools, Network: request Supabase đi tới `<prod-ref>.supabase.co`, không còn tới ref của dev.
- [ ] Đăng ký bằng email: nhận thư (từ SMTP đã cấu hình), subject đúng, bấm link vào `/xac-nhan-email`, bấm nút, vào `/khoi-dau`.
- [ ] Hoàn tất Khởi đầu, vào trang chính. Hàng chờ có thẻ (nội dung đã import).
- [ ] Ôn một thẻ (chấm điểm). Tải lại trang: tiến độ còn. Kiểm trong dashboard prod, Table Editor: có dòng mới trong bảng học của người này (chỉ đọc).
- [ ] Mở một bài ở `/ngu-phap`, `/doc`, `/nghe`, `/kaiwa`: có nội dung.
- [ ] Quên mật khẩu: nhận thư, đặt lại được, đăng nhập lại.
- [ ] Đăng nhập Google bằng một email trong Test users (nếu đã bật).
- [ ] Xóa tài khoản thử trong Cài đặt: thành công, tài khoản biến mất khỏi Authentication, Users và dữ liệu học của nó mất (kiểm bằng dashboard). Đây là bước kiểm khóa service role đặt đúng.
- [ ] Với người dùng chỉ đăng nhập Google: xóa tài khoản chưa thử với Google thật (ghi nhận từ 01/12); thử bằng một tài khoản Google trong Test users.
- [ ] CI GitHub xanh và Vercel không báo lỗi runtime trong Logs.
- [ ] Cập nhật `docs/07-beta.md` mục 2 (điều kiện trước khi mời) và `CHANGELOG.md` nếu cần; việc này làm riêng sau, không thuộc tài liệu này.

## 9. Quay lui

Nếu bước 8 hỏng nghiêm trọng:

- [ ] Vercel: đặt lại 3 biến Supabase phạm vi Production về giá trị dev đã ghi ở Chuẩn bị, rồi redeploy (không dùng cache). Hoặc Deployments, chọn bản production trước đó, Promote.
- [ ] Không xóa `nihongo-prod` ngay; ghi lại lỗi để sửa. Người dùng đã đăng ký trên prod sẽ không đăng nhập được trên dev (hai project có người dùng riêng): nếu đã mời người thử, báo họ trước khi quay lui.
- [ ] Nếu khóa service role prod có nguy cơ lộ: Supabase prod, Settings, API, tạo lại khóa; cập nhật biến Vercel; redeploy.

## 10. `nihongo-dev` sau khi chuyển

- Dev giữ vai trò phát triển, e2e có backend thật, tài khoản thử (`dev-test@...` chỉ tồn tại ở dev), thử migration trước. `.env.local` trên máy vẫn trỏ dev.
- Quy trình migration mới: viết file trong `supabase/migrations/`, áp lên dev, chạy test SQL liên quan (hoặc để CI chạy), rồi mới áp lên prod bằng SQL editor theo mục 2.
- Import nội dung mới: dev có thể dùng bản có nháp (`build-drafts`, ngoài repo); prod chỉ dùng `data/build` đã duyệt, đặt biến shell như mục 4.
- Preview deployment của Vercel dùng dev, không đụng dữ liệu người dùng thật.
- Cần quyết: có tách client Google OAuth riêng cho prod, và có bật xác minh ghi nhận theo dõi lỗi (Sentry) riêng cho prod hay không (nếu bật Sentry phải cập nhật `/chinh-sach-rieng-tu`, xem `docs/` về chính sách).
