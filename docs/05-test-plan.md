# Kế hoạch kiểm thử và chất lượng — Nihongo

Trạng thái: Bản nháp — 24/12/2026

Phiên bản: 0.9

Tài liệu này là sản phẩm của giai đoạn 6 (Kiểm thử và chất lượng) của `docs/00-plan.md`.

Quy ước: số "đếm tĩnh" là số dòng `test(`/`it(` đếm bằng `grep`, có thể lệch số test chạy thật (test tham số hóa). Chỗ chưa có bằng chứng ghi "chưa kiểm".

---

## 1. Mục đích, phạm vi, tài liệu liên quan

### 1.1 Mục đích

- Nêu cách kiểm từng yêu cầu trong `docs/02-srs.md` (FR, NFR) và bằng chứng hiện có.
- Ghi kết quả chất lượng tại 02/12/2026 và những gì chưa kiểm.
- Đặt tiêu chí vào/ra trước khi ra mắt (giai đoạn 7) và checklist kiểm thủ công trên điện thoại.

### 1.2 Phạm vi

Trong phạm vi:
- mã nguồn web (Next.js), logic miền (FSRS, chuỗi ngày, XP, outbox, thi thử);
- hàm máy chủ (RPC) và RLS trên Supabase `nihongo-dev`;
- pipeline dữ liệu `scripts/data/` và dữ liệu đã build;
- hiệu năng và khả năng truy cập của bản triển khai Vercel.

Ngoài phạm vi:
- chất lượng ngôn ngữ của nội dung nháp (tác giả và người bản ngữ duyệt, xem `/dev/duyet`);
- kiểm thử tải, kiểm thử xâm nhập chuyên sâu;
- project `nihongo-prod` (chưa tạo).

### 1.3 Tài liệu liên quan

| Tài liệu | Dùng cho |
|---|---|
| `docs/02-srs.md` | FR, NFR, US, tiêu chí chấp nhận |
| `docs/04-architecture.md`, `docs/adr/0001..0012` | Thiết kế cần kiểm (RPC idempotent, outbox, xóa tài khoản) |
| `docs/03-design.md` | Cỡ chữ, vùng bấm, tương phản |
| `CHANGELOG.md` | Lịch sử kết quả theo mốc |

---

## 2. Chiến lược theo tầng

| Tầng | Công cụ | Kiểm gì | Chạy ở đâu |
|---|---|---|---|
| Unit | Vitest 5.1.0, môi trường `node` | Logic thuần: lịch FSRS, ranh giới 4:00, chuỗi, XP, hàng đợi, outbox, kiểm lỗi form, thi thử, bộ chọn giọng, dữ liệu nội dung | Local, CI (job `check`) |
| Dữ liệu | Vitest + `data:check` | Ruby/furigana, kanji theo cấp, đáp án, trường bắt buộc của bài đọc, nghe, kaiwa, duyệt | Local, CI |
| SQL/RLS | `supabase/tests/*.sql` | RLS, RPC `SECURITY DEFINER`, idempotent, quyền của vai trò | Tay, SQL editor Supabase `nihongo-dev` |
| E2E | Playwright 1.64.1, chỉ Chromium | Luồng người dùng trên bản build thật, với phản hồi Supabase giả (`page.route`) | Local, CI (job `e2e`) |
| Truy cập | `@axe-core/playwright` 4.14.0, Lighthouse | WCAG AA tự động, điểm A11y | Trong e2e; Lighthouse đo tay |
| Hiệu năng | Lighthouse 12.8.2 | LCP, TBT, điểm Perf (mobile giả lập 4G, desktop) | Tay, trên production Vercel và local |
| Thủ công | Máy thật | Giọng đọc, ghi âm, PWA, offline, Google sign-in, trình đọc màn hình | Mục 6.2 |

### 2.1 Unit

- Cấu hình `vitest.config.mts`: `include` gồm `src/**/*.test.ts` và `tests/unit/**/*.test.ts`.
- Test đặt cạnh mã (`src/lib/domain/*.test.ts`, `src/lib/speech/*.test.ts`, …); riêng dữ liệu nằm ở `tests/unit/` (`reading-data`, `listening-data`, `kaiwa-data`, `review-data`).
- Đếm tĩnh: 301 trong `src/` (42 file) + 56 trong `tests/unit/` (4 file) = 357. Lần chạy 02/12/2026 báo 408 test (chênh do test tham số hóa).

### 2.2 SQL/RLS trên Supabase dev

Các file: `profiles_rls.sql`, `learning_rpc.sql`, `dashboard_quiz.sql`, `dashboard_study_days.sql`, `grammar.sql`, `reading.sql`, `listening.sql`, `kaiwa.sql` (8 file trong `supabase/tests/`).

Cách chạy:
1. Mở SQL editor của project `nihongo-dev` (tài khoản đã đăng nhập; không tự động hóa được từ CI).
2. Dán nội dung file, bấm Run.
3. Test có `delete` làm editor hiện hộp "destructive operations": phải bấm Run query để chạy tiếp.
4. File tự dựng dữ liệu thử và tự dọn; đọc kết quả `pass/fail` ở cuối.

Hạn chế: không có trong CI; mỗi migration mới phải chạy lại file test tương ứng bằng tay. Ghi ngày chạy vào "Đang làm".

### 2.3 E2E với phản hồi Supabase giả

- Chạy `next start` trên cổng 3100 (bản build), không gọi Supabase thật (CI dùng URL/khóa giả).
- `retries`: 1 trên CI, 0 ở local. `trace: retain-on-failure`. CI tải `playwright-report/` khi thất bại, giữ 7 ngày.
- Hàm dùng chung: `tests/e2e/helpers.ts`. `loginAndWaitHome` chờ URL `/` tối đa 15 giây (đã sửa lỗi chập chờn, commit d6f0238); `loginViaForm` dành cho test kiểm chính form.
- Hệ quả: e2e không chứng minh RPC thật chạy đúng. Phần đó thuộc kiểm SQL (2.2) và kiểm tay trên dev.

### 2.4 Truy cập và hiệu năng

- axe chạy trong e2e (ví dụ `profile.spec.ts` kiểm tương phản trang `/khoi-dau`).
- Lighthouse chạy tay, bản đo ngày 02/12/2026 ở mục 5.

---

## 3. Môi trường và cách chạy

### 3.1 Lệnh

Dùng pnpm 12.17.0 qua corepack (không cài toàn cục):

| Việc | Lệnh |
|---|---|
| Cài | `corepack pnpm@12.17.0 install --frozen-lockfile` |
| Lint | `corepack pnpm@12.17.0 lint` |
| Kiểu | `corepack pnpm@12.17.0 typecheck` |
| Unit | `corepack pnpm@12.17.0 test` |
| Build | `corepack pnpm@12.17.0 build` |
| E2E | `corepack pnpm@12.17.0 test:e2e` |
| Dữ liệu | `data:build`, `data:check`, `data:import` (cùng tiền tố) |
| Kiểm furigana | `data:ruby-audit -- --raw <thư mục nguồn thô>` (cùng tiền tố; chỉ chạy tay, mục 5.8) |

Cài Chromium lần đầu: `corepack pnpm@12.17.0 exec playwright install chromium`.

### 3.2 Quy tắc chạy

- Build và e2e chạy tuần tự, không song song: các tiến trình dùng chung `.next` và cổng 3100.
- `playwright.config.ts` đặt `reuseExistingServer: !process.env.CI`. Nếu có server cũ trên cổng 3100, test chạy trên bản build cũ. Sau khi sửa mã phải build lại và tắt server cũ.
- Build và e2e dùng chung `.next` và cổng 3100: không chạy hai lượt cùng lúc trên một máy.
- Chạy cả bộ nhiều tiến trình song song từng gây test chập chờn do tải; ưu tiên chạy lại riêng spec lỗi, rồi `--repeat-each` để kiểm.

### 3.3 CI và triển khai

`.github/workflows/ci.yml`, chạy khi `push` và `pull_request`, Node 24:

| Job | Bước |
|---|---|
| `check` | `lint`, `typecheck`, `test`, `build`, quét `.next/static` tìm chuỗi `service_role` / `SUPABASE_SERVICE_ROLE_KEY` (NFR-13; thấy thì job đỏ) |
| `e2e` | cài Chromium, `build`, `test:e2e`, tải báo cáo khi lỗi |

- Biến CI là giá trị giả (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`), cộng `NEXT_PUBLIC_AUTH_GOOGLE=1` để e2e kiểm nút Google.
- Vercel bật Deployment Checks theo hai job trên: production chỉ cập nhật khi CI xanh. Cần ép thì Force Promote trong trang deployment.
- Lưu ý đã gặp: runner 4 nhân bị coi là máy yếu bởi test giả lập 8 nhân (ghi trong "Đang làm" 29/11/2026).

---

## 4. Ma trận kiểm thử

Trạng thái: **Đạt** = có test tự động hoặc đo và kết quả đạt; **Một phần** = có kiểm nhưng thiếu một phần (thường là môi trường thật); **Chưa kiểm** = chưa có bằng chứng. Tên spec suy từ tên file; phạm vi chi tiết từng test chưa đối chiếu từng dòng.

### 4.1 Tài khoản, khởi đầu, cài đặt

| Yêu cầu | Loại kiểm | Bằng chứng | Trạng thái |
|---|---|---|---|
| FR-01..FR-04 đăng ký, đăng nhập, đăng xuất, quên mật khẩu | Unit + e2e | `src/lib/auth/*.test.ts`, `tests/e2e/auth.spec.ts`, `auth-google.spec.ts` | Một phần: email thật chưa thử |
| FR-05 xóa tài khoản | Unit + e2e + tay | `src/lib/account/validate.test.ts`, `account.spec.ts` | Một phần: xóa tài khoản Google thật chưa thử |
| FR-06..FR-08 cấp, ngày thi, mục tiêu | Unit + e2e | `src/lib/profile/settings.test.ts`, `profile.spec.ts` | Đạt |
| FR-09 ranh giới 4:00 | Unit | `src/lib/domain/study-day.test.ts` | Đạt |
| NFR-14 mật khẩu do Supabase Auth | Rà soát mã + e2e | `src/lib/auth/`, route xóa tài khoản, `auth.spec.ts` (test tắt JS); mục 5.5 | Đạt (rà soát 04/12/2026) |
| NFR-24 rate limit | Cấu hình Supabase + e2e | Xử lý 429 ở UI có e2e; cấu hình Supabase chưa kiểm (cần dashboard) | Một phần |

### 4.2 Học và ôn tập

| Yêu cầu | Loại kiểm | Bằng chứng | Trạng thái |
|---|---|---|---|
| FR-10, FR-11 kana | e2e | `kana.spec.ts` (1 test) | Một phần |
| FR-12..FR-14 từ vựng, kanji, hàng đợi | Unit + SQL | `src/lib/domain/queue.test.ts`, `learning_rpc.sql` | Đạt |
| FR-15, FR-16 lịch FSRS 4 mức | Unit | `fsrs.test.ts`, `interval.test.ts`, `review.test.ts` | Đạt |
| FR-17, NFR-19 log ôn, idempotent | SQL + unit | `learning_rpc.sql`, `review-outbox.test.ts` | Đạt (trên dev) |
| FR-18 màn phiên ôn | e2e | `learning.spec.ts` | Đạt |
| FR-19, FR-20 trắc nghiệm, không ảnh hưởng FSRS | Unit + SQL + e2e | `quiz.test.ts`, `dashboard_quiz.sql`, `quiz.spec.ts` | Đạt |
| NFR-03 phản hồi chấm thẻ | Đo | Script Playwright ngoài repo (`nihongo-visual-audit/nfr03/`) | Đạt (xem 5.3) |
| NFR-06 bàn phím (phím cách, 1–4) | e2e | `learning.spec.ts` | Một phần: duyệt tay toàn bộ chức năng chưa làm |

### 4.3 Dashboard và động lực

| Yêu cầu | Loại kiểm | Bằng chứng | Trạng thái |
|---|---|---|---|
| FR-21 dashboard | Unit + SQL + e2e | `dashboard.test.ts`, `dashboard-view.test.ts`, `dashboard_study_days.sql`, `dashboard.spec.ts` | Đạt |
| FR-22 chuỗi ngày | Unit | `streak.test.ts` | Đạt |
| FR-23 XP | Unit + SQL | `xp.test.ts`, `dashboard_quiz.sql` | Đạt |
| FR-24 đếm ngược ngày thi | Unit + e2e | `dashboard-view.test.ts`, `dashboard.spec.ts` | Đạt |

### 4.4 PWA, offline, dữ liệu cục bộ

| Yêu cầu | Loại kiểm | Bằng chứng | Trạng thái |
|---|---|---|---|
| FR-25 cài PWA | e2e + Lighthouse | `install.spec.ts`; mục "cài được" Lighthouse chưa đo riêng | Một phần: cài trên điện thoại chưa kiểm |
| FR-26..FR-28, FR-30 mất mạng, outbox, phiên lưu | Unit + e2e | `review-outbox.test.ts`, `session-resume.test.ts`, `offline.spec.ts` | Một phần: giả lập trong Chromium; mở app offline với phiên thật trên máy thật chưa kiểm |
| NFR-18 không mất lượt ôn khi mất mạng | e2e | `offline.spec.ts` | Một phần (RPC giả) |
| FR-29, NFR-23 nguồn dữ liệu | e2e + `data:check` | `sources.spec.ts` | Đạt |

### 4.5 Ngữ pháp, đọc, nghe, nói, thi thử

| Yêu cầu | Loại kiểm | Bằng chứng | Trạng thái |
|---|---|---|---|
| FR-31..FR-35 ngữ pháp | Unit + SQL + e2e | `pick-exercise.test.ts`, `grammar.sql`, `grammar.spec.ts` | Đạt; nội dung nháp |
| FR-36..FR-40 đọc hiểu | Unit + SQL + e2e | `reading-data.test.ts`, `reading.test.ts`, `reading.sql`, `reading.spec.ts` | Đạt; nội dung nháp |
| FR-41..FR-44 nghe | Unit + SQL + e2e | `listening-data.test.ts`, `listening.sql`, `listening.spec.ts` | Một phần: giọng đọc máy thật chưa kiểm |
| FR-45..FR-49 nói, kaiwa, ghi âm | Unit + SQL + e2e | `recording.test.ts`, `kaiwa-data.test.ts`, `kaiwa.sql`, `speaking.spec.ts`, `kaiwa.spec.ts` | Một phần: micro và ghi âm thật, Safari iOS audio/mp4 chưa kiểm |
| Phát âm (ADR-0008) | Unit + e2e | `src/lib/speech/*.test.ts`, `speech.spec.ts` | Một phần: giọng Windows/Android/iOS chưa kiểm |
| FR-50 thi thử | Unit + e2e | `mock-test.test.ts` (22), `mock-test.spec.ts` (13) | Một phần: giọng đọc trên điện thoại chưa kiểm |

### 4.6 Phi chức năng

| Yêu cầu | Loại kiểm | Bằng chứng | Trạng thái |
|---|---|---|---|
| NFR-01 LCP ≤ 2,5s | Lighthouse | Mục 5.2, 5.2a, 5.2b, 5.3 | Đạt mọi trang công khai đã đo trên mobile (`/dang-nhap` 2300, `/dang-ky` 2436 sau sửa 04/12, mục 5.2c); trang trong app trượt (đo local; giới hạn kiến trúc, đã quyết định chấp nhận 04/12) |
| NFR-02 Perf ≥ 90 | Lighthouse | Mục 5.2a | Đạt mọi trang công khai đã đo (mobile 96–99, desktop 99–100); trang trong app chưa đo production |
| NFR-04, NFR-05 A11y | axe + Lighthouse | Mục 5.2; `profile.spec.ts` | Một phần: A11y 100, axe 0 lỗi; duyệt tay và trình đọc màn hình chưa kiểm |
| NFR-07, NFR-08 cỡ chữ, vùng bấm | e2e | `a11y-size.spec.ts` (27 màn công khai và trong app, 375 và 1280px, 60 test), `ui-kit.spec.ts`, `overflow.spec.ts` | Đạt (04/12/2026): 0 vi phạm; vùng bấm nhỏ nhất 44×44, chữ nhỏ nhất 14px. Ngoại lệ ghi trong spec: liên kết inline trong câu (WCAG 2.5.8), skip link chưa focus, nút disabled, furigana `rt`, chữ trong SVG. Chưa đo: trạng thái sau khi trả lời, hộp thoại, tooltip; dữ liệu giả ngắn hơn dữ liệu thật |
| NFR-09 tương phản | axe | `profile.spec.ts` và các spec có axe | Đạt theo axe |
| NFR-10, NFR-11 font, `lang` | e2e + tay | `landing.spec.ts`, `ui-kit.spec.ts` | Một phần: bốn trình duyệt ở mục 2.4 SRS chưa kiểm đủ |
| NFR-12 RLS | SQL | `profiles_rls.sql` và các file `*.sql` khác | Đạt (dev); prod chưa có |
| NFR-13 không lộ service role | CI | Bước quét `.next/static` trong `ci.yml`; quét repo | Đạt |
| NFR-15, NFR-17 dữ liệu tối thiểu, xóa sạch | Rà lược đồ + e2e | `account.spec.ts`, migration | Một phần: xóa thật trên dev chưa ghi nhận |
| NFR-16 không cookie theo dõi | Đo trình duyệt + grep | Mục 5.5; báo cáo `nihongo-visual-audit/nfr16/2026-12-04/report.md` | Đạt (04/12/2026) |
| NFR-20 tương thích | Tay | — | Chưa kiểm (chỉ Chromium) |
| NFR-21 unit logic lõi trong CI | CI | Job `check` | Đạt |
| NFR-22 e2e luồng chính | CI | Mục 5.1 | Đạt |
| NFR-25 Sentry không lộ dữ liệu | — | Sentry chưa cài (giai đoạn 7) | Chưa kiểm |

### 4.7 Phân bố e2e theo mảng (đếm tĩnh, 318 test trong 27 spec)

| Mảng | Spec (số test) |
|---|---|
| Xác thực, tài khoản | `auth` 23, `auth-google` 8, `account` 23, `profile` 17, `legal` 4 |
| Trang chính, khung app | `dashboard` 22, `shell` 10, `smoke` 8, `overflow` 1 |
| Học, ôn, trắc nghiệm | `learning` 11, `quiz` 21, `kana` 1 |
| Nội dung kỹ năng | `grammar` 11, `reading` 12, `listening` 12, `speaking` 12, `kaiwa` 5, `speech` 9, `mock-test` 13 |
| Offline, PWA | `offline` 6, `install` 10 |
| Giao diện công khai | `landing` 37, `motion` 14, `art` 10, `ui-kit` 12 |
| Dữ liệu, công cụ dev | `sources` 4, `dev-review` 2 |

---

## 5. Kết quả chất lượng hiện tại (02/12/2026, bổ sung 04/12/2026)

### 5.1 Unit và e2e

| Hạng mục | Kết quả | Nguồn |
|---|---|---|
| Lint, typecheck | Đạt | "Đang làm" 02/12/2026 |
| Unit | 419 test đạt, 49 file | Chạy lại 03/12/2026 |
| E2E cả bộ | 326 đạt + 1 skip, 0 đỏ, không retry (biến môi trường thường). Với host Supabase giả như CI, chạy local: 320 đạt, 6 quá giờ; so xen kẽ 8 spec hai lượt, code gốc f9ddc11 đỏ 3/268, code mới 2/268, nên xếp là chập chờn có sẵn khi máy tải nặng. Ở bước 2, lần chạy cả bộ đầu có 1 đỏ (`auth.spec.ts:88`), so xen kẽ 5 spec: gốc 6/324, mới 5/324, lần chạy lại 0 đỏ | Chạy lại 03/12/2026, log `~/.local/share/nihongo-visual-audit/step1-verify/` |
| Unit (04/12/2026) | 420 test đạt (thêm test `clearLocalData` xóa khóa kaiwa) | Chạy lại 04/12/2026 |
| E2E cả bộ (04/12/2026) | 329 đạt + 2 skip, 0 đỏ (thêm 3 test tắt JS ở `auth.spec.ts`; `/dang-nhap` skip vì form chỉ render sau hydrate). Lint, typecheck, build đạt | Chạy lại 04/12/2026 |
| CI | Xanh: run #40 (commit 1fa89fb, 02/12/2026), các run #25–#39 cũng xanh | Trang Actions của repo |

Test chập chờn đã xử lý:
- `speech.spec.ts`: chờ hết hiệu ứng lật thẻ (29/11/2026).
- `landing.spec.ts` (cảnh ghim): timeout 120s (113a752).
- Đăng nhập chập chờn khi tải: `loginAndWaitHome` 15s (d6f0238); account + dashboard `--repeat-each 3` đạt 126/126.
- Lỗi do tải khi chạy cả bộ nhiều worker: đã sửa 04/12/2026 (f1585a3). Nguyên nhân: service worker Serwist ở mỗi context precache mọi trang và video, làm `next start` nghẽn. `playwright.config.ts` đặt `serviceWorkers: "block"`, chỉ `offline.spec.ts` và nhóm service worker của `smoke`, `sources` mở lại. Lặp 5 lần `profile` + `auth` đạt 210/210 (trước 191/210); cả bộ 326 đạt + 1 skip; CI #47 xanh.
- Còn theo dõi: `landing.spec.ts:420` từng chập chờn (01/12/2026), chưa thấy lại sau sửa.

Trên môi trường cloud (23/11/2026) từng có 4 test đỏ có sẵn (nền video auth, axe tương phản `/khoi-dau`), nghi do Chromium cũ; sau đó bộ chạy xanh trên laptop và CI. Chưa kiểm lại trên cloud.

### 5.2 Lighthouse production (mobile và desktop)

Nguồn: `~/.local/share/nihongo-visual-audit/lighthouse/2026-12-02/prod-after/bang-tom-tat.txt` (production Vercel sau deploy c08e5d0, Lighthouse 12.8.2, 3 lần đo mobile, desktop ghi `n`=1). LCP tính bằng ms, lấy giá trị trung vị do công cụ báo.

| Trang | Thiết bị | Perf | LCP (ms) | TBT (ms) | CLS | A11y | BP | SEO |
|---|---|---|---|---|---|---|---|---|
| `/gioi-thieu` | mobile | 88 | 2344 | 421 | 0 | 100 | 100 | 100 |
| `/gioi-thieu` | desktop | 98 | 1098 | 0 | 0 | 100 | 100 | 100 |
| `/dang-nhap` | mobile | 94 | 2780 | 128 | 0 | 100 | 100 | 100 |
| `/dang-nhap` | desktop | 100 | 506 | 0 | 0,051 | 100 | 100 | 100 |
| `/dang-ky` | mobile | 93 | 3045 | 102 | 0 | 100 | 100 | 100 |
| `/dang-ky` | desktop | 100 | 522 | 0 | 0 | 100 | 100 | 100 |
| `/nguon-du-lieu` | mobile | 98 | 2140 | 114 | 0 | 100 | 100 | 100 |
| `/nguon-du-lieu` | desktop | 100 | 490 | 0 | 0 | 100 | 100 | 100 |
| `/chinh-sach-rieng-tu` | mobile | 98 | 2138 | 105 | 0 | 100 | 100 | 100 |
| `/chinh-sach-rieng-tu` | desktop | 100 | 513 | 0 | 0 | 100 | 100 | 100 |

Điểm Perf từng lần đo mobile: `/gioi-thieu` 87/89/88; `/dang-nhap` 94/92/96; `/dang-ky` 95/92/93.

Bản đo đầu cùng ngày (`summary.txt`, trước sửa font Nhật và tải lười Supabase) để so sánh: `/gioi-thieu` mobile Perf 94, LCP 2987 ms, TBT 30 ms; `/dang-nhap` mobile Perf 94, LCP 3060 ms; `/dang-ky` mobile Perf 93, LCP 3042 ms; `/nguon-du-lieu` mobile Perf 96, LCP 2605 ms; `/chinh-sach-rieng-tu` mobile Perf 97, LCP 2467 ms. Hai lần đo không cùng điều kiện mạng nên so sánh chỉ mang tính tham khảo.

Ghi chú: FCP production sau sửa từ 939 đến 1411 ms (`FCP` ở cuối `bang-tom-tat.txt`), thấp hơn bản đo đầu (1267–1560 ms).

### 5.2a Lighthouse production 04/12/2026

Nguồn: `~/.local/share/nihongo-visual-audit/lighthouse/2026-12-04/prod/bang-tom-tat.txt` (Lighthouse 12.8.2, production Vercel đã có bb789ff, 4b52f89, 93f9e61; mobile 3 lần lấy trung vị, desktop 1 lần). Mạng khác ngày với bản 02/12 nên so sánh chỉ mang tính tham khảo.

Mobile, trước (02/12, mục 5.2) → sau (04/12):

| Trang | Perf | LCP (ms) | TBT (ms) | CLS | A11y |
|---|---|---|---|---|---|
| `/gioi-thieu` | 88 → 96 | 2344 → 2309 | 421 → 149 | 0 | 100 |
| `/dang-nhap` | 94 → 96 | 2780 → 2669 | 128 → 66 | 0 | 100 |
| `/dang-ky` | 93 → 96 | 3045 → 2661 | 102 → 47 | 0 | 100 |
| `/nguon-du-lieu` | 98 → 99 | 2140 → 2139 | 114 → 44 | 0 | 100 |
| `/chinh-sach-rieng-tu` | 98 → 99 | 2138 → 2132 | 105 → 47 | 0 | 100 |

Desktop: Perf 99–100, A11y 100 mọi trang; LCP 479–983 ms.

Ghi chú:
- `/dang-nhap`, `/dang-ky`: phần tử LCP là chữ phụ `div.mt-2.text-base.text-ink-2` trong header form, không tải tài nguyên. TTFB 172–178 ms, render delay 587–601 ms; phần lớn thời gian nằm trước khi phần tử hiện (CSS, font, JS trên 4G giả lập).
- `/gioi-thieu`: TBT 421 → 149 ms, Perf 88 → 96; ngoại lệ NFR-02 ở mục 5.3 không còn.

### 5.2b Thử giảm LCP trong app (04/12/2026)

Nguồn: `~/.local/share/nihongo-visual-audit/app-lcp/2026-12-04/` (`README.md`, `table.md`). Điều kiện: bản build local, CPU chậm 4 lần, RTT 150 ms, 1,6 Mbps, Supabase giả trễ 300 ms, 6 lần đo, lấy trung vị. LCP và FCP tính bằng ms.

| Phương án | Nội dung | `/` FCP | `/` LCP | `/on-tap` FCP | `/on-tap` LCP |
|---|---|---|---|---|---|
| V0 | Hiện tại | 2740 | 3212 | 2748 | 3716 |
| V1 | Khung app hiện ngay, AuthGuard chỉ chặn nội dung trang | 1428 | 3468 | 2760 | 3740 |
| V2 | Tắt prefetch link điều hướng | 2716 | 3164 | 2748 | 3712 |
| V3 | V1 + V2 | 1424 | 3424 | 2752 | 3716 |

Kết quả:
- Không phương án nào giảm LCP. V2 nằm trong nhiễu. `/on-tap` không đổi ở mọi phương án.
- V1 làm FCP tốt hơn nhưng LCP xấu hơn V0. Khách chưa đăng nhập còn thấy khung app khoảng 2,3 s trên mạng chậm trước khi bị chuyển sang `/gioi-thieu`.
- Phần tử LCP: `/` là `SPAN.ui-mark` "khoảng 1 phút." (chỉ có sau `get_dashboard`); `/on-tap` là kanji lớn của thẻ đầu (sau `get_today_queue`).

Nguyên nhân: request dữ liệu chỉ bắt đầu sau khi JS (khoảng 265 KB gzip, trong đó `supabase-js` 66 KB, `react-dom` 70 KB) tải xong và hydrate, khoảng 2,5 s. Phần này nằm ở kiến trúc: kiểm đăng nhập ở trình duyệt (AuthGuard phía client) và offline-first với vỏ precache (ADR-0004, ADR-0002).

Quyết định của người dùng (04/12/2026): ghi nhận, dừng tối ưu LCP trong app, không áp phương án nào. Muốn đạt 2,5 s cần render dữ liệu phía máy chủ, là thay đổi kiến trúc chưa làm. Xem lại khi có số đo trên điện thoại thật.

### 5.2c Sửa LCP màn đăng nhập/đăng ký (04/12/2026)

Commit 7af0573 (đã push, CI #49 xanh, production đã có bản này). Nguồn: `~/.local/share/nihongo-visual-audit/lighthouse/2026-12-04/prod-auth-after/bang-tom-tat.txt`. Số đo local và ảnh: `~/.local/share/nihongo-visual-audit/auth-lcp/2026-12-04/` (local `/dang-nhap` LCP 3942 → 2997 ms).

Thay đổi: khối tiêu đề màn đăng nhập/đăng ký (`AuthShell`, class `auth-in-move`) chỉ trồi bằng transform, không mờ dần từ opacity 0. Trước đó Chrome chỉ tính chữ phụ dưới tiêu đề (phần tử LCP) khi animation bắt đầu, nên LCP trễ sau FCP. Reduced-motion và low-power: tiêu đề đứng yên.

Lighthouse 12.8.2, production, mobile 5 lần, trung vị [dải]. "Trước" là đợt sáng cùng ngày (mục 5.2a):

| Trang | Perf | LCP (ms) | TBT (ms) |
|---|---|---|---|
| `/dang-nhap` | 96 → 98 | 2669 → 2300 [1776–2305] | 66 → 26 |
| `/dang-ky` | 96 → 98 | 2661 → 2436 [2287–2442] | 47 → 44 |
| `/chinh-sach-rieng-tu` (đối chứng, code không đổi) | 99 → 99 | 2132 → 2138 [2107–2234] | 47 → 45 |

Desktop: `/dang-nhap` LCP 519, `/dang-ky` 524, Perf 100.

Ghi chú:
- observedLCP − observedFCP: trước ~100–150 ms ở hai trang auth, sau 0 ms (15/15 lần).
- Trang đối chứng đổi 6 ms, nên nhiễu giữa hai đợt đo rất nhỏ.
- `/dang-ky` đạt nhưng sát ngưỡng 2500 ms (dải trên 2442).
- Kiểm thử: lint, typecheck, 419 unit, e2e cả bộ 326 đạt + 1 skip.

### 5.5 NFR-14, NFR-16, NFR-24 (04/12/2026)

NFR-14 (rà mã): Đạt.
- App không lưu, không ghi log mật khẩu. Mật khẩu chỉ nằm trong state form và chuyển thẳng cho supabase-js.
- Log máy chủ chỉ có mã lỗi.
- Route xóa tài khoản kiểm mật khẩu bằng client anon riêng.
- Route đăng nhập dev trả 404 ngoài development.
- Lỗ đã sửa: form auth không có `method`. Gửi trước khi JS chạy thì trình duyệt dùng GET và đưa email/mật khẩu lên URL (`/dang-ky`, `/quen-mat-khau`, `/kiem-tra-hop-thu`). Nay 6 form (đăng ký, đăng nhập, quên mật khẩu, đặt lại mật khẩu, gửi lại email xác nhận, xác nhận xóa tài khoản) có `method="post"`. POST trước hydrate trả 200, hiện lại trang, URL sạch.
- E2E mới trong `tests/e2e/auth.spec.ts` (tắt JS): đỏ 3/3 với code cũ, xanh sau sửa. `/dang-nhap` skip vì form chỉ render sau hydrate.

NFR-16 (đo trình duyệt): Đạt. Báo cáo `~/.local/share/nihongo-visual-audit/nfr16/2026-12-04/report.md`.
- Khách trên production qua 7 trang: 0 cookie, 0 `localStorage`/`sessionStorage`. Mọi request (491) chỉ tới `nihongo-one-red.vercel.app`. Có service worker, Cache Storage và IndexedDB `serwist-expiration`.
- Đã đăng nhập (local, backend giả): 1 cookie `sb-<ref>-auth-token` (SameSite=Lax, 400 ngày, không httpOnly, mặc định của `@supabase/ssr`); `localStorage` có `nihongo:onboarded:*`, `nihongo:mock-test:*`; IndexedDB `nihongo`. Host chỉ gồm app và Supabase.
- Grep `src` và `package.json`: không có thư viện thống kê, quảng cáo, Sentry.
- Chỗ lệch đã sửa: (a) đăng xuất và xóa tài khoản chưa xóa `nihongo:kaiwa-done:<userId>`; `clearLocalData` nay xóa (hằng `KAIWA_DONE_PREFIX`, có test unit). Tùy chọn thiết bị được giữ có chủ đích. (b) `/chinh-sach-rieng-tu` thêm 4 ý (người dùng đã duyệt): tệp giao diện lưu sẵn không chứa dữ liệu cá nhân; cookie phiên hạn tối đa 400 ngày, xóa khi đăng xuất; email chờ xác nhận giữ tạm trong tab; tùy chọn hiển thị là cài đặt thiết bị, giữ sau đăng xuất.
- Lưu ý: khi cài Sentry (giai đoạn 7) phải cập nhật chính sách (hiện ghi không dùng công cụ phân tích/theo dõi bên thứ ba).

NFR-24: chưa kiểm cấu hình rate limit của Supabase (dashboard cần người dùng đăng nhập). Xử lý 429 ở UI đã có e2e.

Bằng chứng NFR-14: `~/.local/share/nihongo-visual-audit/nfr14/2026-12-04/`.

### 5.6 Độ phủ mã unit (04/12/2026)

Lệnh `corepack pnpm@12.17.0 test:coverage` (Vitest 5.1.0, `@vitest/coverage-v8`; báo cáo HTML ở `coverage/`, đã ignore). Chưa đặt ngưỡng và chưa chạy trong CI: phần giao diện do e2e phủ, unit test chạy môi trường node. Bản đầy đủ: `~/.local/share/nihongo-visual-audit/coverage/2026-12-04/summary.txt`.

Tổng: statements 25,4 %, branches 21,0 %, functions 22,4 %, lines 25,1 % (420 test).

| Thư mục | Statements | Branches |
|---|---|---|
| `src/lib/domain` (FSRS, chuỗi ngày, hàng đợi, outbox lõi) | 97,2 % | 96,9 % |
| `src/lib/account` | 95,3 % | 97,0 % |
| `src/lib/mock-test` | 92,2 % | 80,6 % |
| `src/lib/auth` | 90,2 % | 96,6 % |
| `src/lib/speech` | 86,9 % | 80,6 % |
| `src/lib/learning` | 30,7 % | 18,0 % |
| `src/lib/offline` | 28,0 % | 37,9 % |
| `src/lib/recording` | 7,1 % | 6,0 % |
| `src/ui`, `src/components`, `src/app` | 29,4 %, 7,7 %, 0 % | do e2e phủ |

Chỗ trống đáng chú ý (unit 0–20 %): `learning/grammar.ts`, `learning/quiz.ts`, `learning/outbox.ts`, `learning/reading.ts`, `offline/db.ts`, `recording/*`. Các file này gọi RPC, IndexedDB hoặc MediaRecorder; hiện dựa vào e2e (`grammar`, `quiz`, `offline`, `reading`, `speaking`).

### 5.7 Đổi tài khoản ở tab khác (04/12/2026)

Lỗi có sẵn (ghi nhận 03/12): tab A đang mở với tài khoản X, tab B đăng nhập Y (cookie phiên dùng chung) thì tab A vẫn hiện dữ liệu X nhưng thao tác ghi đi bằng token Y (ví dụ Cài đặt tự lưu ghi hồ sơ X vào Y).

Sửa:
- `AuthGuard`: thấy phiên của người khác (sự kiện Supabase, hoặc kiểm lại khi tab hiện/lấy focus) thì xóa hàng chờ trong bộ nhớ và tải lại cứng về `/`. `getSession` không có phiên nhưng có lỗi (offline lúc token hết hạn) thì giữ nguyên màn (FR-28).
- `ReviewOutbox`: kiểm người dùng trước mỗi lô và ngay trước khi gửi; `clear()` tăng epoch để bỏ lô đã cắt; người dùng "chưa rõ" (lỗi phiên) thì không bỏ, không gửi, chờ backoff.

Kiểm: 4 unit test mới đỏ với code cũ (4/17), xanh sau sửa; e2e hai tab (h, i) đỏ với guard cũ, xanh sau sửa; `auth-guard.spec.ts --repeat-each 5` 65/65; cả bộ 391 đạt + 2 skip; với host Supabase giả như CI `auth-guard` + `auth` 43 đạt + 1 skip. Reviewer đọc auth-js 2.118.0 xác nhận offline + token hết hạn thì `getSession` trả lỗi, không xóa phiên.

Còn lại: một cửa sổ rất nhỏ giữa lần kiểm cuối và lúc request rời trình duyệt (chặn tuyệt đối cần phía máy chủ; RPC dùng `auth.uid()`); request đã bay đúng lúc đổi tài khoản vẫn có thể ghi vào Y; chưa thử Safari.

### 5.8 Kiểm cách đọc furigana của nội dung tự soạn (08/12/2026)

Lý do: giọng đọc (TTS) đọc theo furigana, nên cách đọc sai trong `漢字[かな]` làm máy phát sai.

Lệnh: `corepack pnpm@12.17.0 data:ruby-audit -- --raw <thư mục nguồn thô>`. Script `scripts/data/ruby-audit.mjs`, lõi `scripts/data/lib/ruby-audit.mjs`, 5 unit test `tests/unit/ruby-audit.test.ts`.

Cách làm: đối chiếu mỗi cụm `漢字[かな]` với JMdict (có `re_restr`) và âm on/kun của KANJIDIC2. Cho phép biến âm (rendaku, xúc âm), bảng số đếm (本 杯 匹 分 泊 回 階 個 冊 歳 với 一–十 và 何) và từ ngoại lệ (今日, 一日, 二十日, 大人…). Phân mức:
- A: gần chắc sai.
- B: cần người xem (số đếm).
- C: không tra được.

Không chạy trong CI vì CI không có JMdict thô.

Kết quả lần chạy 08/12/2026: 251 file, 1619 chuỗi ruby, 3378 cụm; 3376 đạt, A 0, B 2, C 0. Hai cụm mức B là `二十[にじゅっ]ぷん` và `何[なん]がい` ở bài nghe n5/18; xem tay, cả hai đều đúng.

Giới hạn: không bắt được cách đọc ghép từ on/kun hợp lệ nhưng không phải từ có thật (ví dụ `友[ゆう]だち` vẫn qua).

Sửa kèm theo: CodeQL (quét mặc định) báo 3 cảnh báo "Overly permissive regular expression range" ở `scripts/data/lib/ruby-audit.mjs`. Lớp ký tự Hán có khoảng thứ ba bắt đầu nhầm ở U+8C48 thay vì U+F900, nên khớp cả Hangul và vùng ký tự riêng. Sửa c22272b bằng `\p{Script=Han}`; kết quả audit không đổi.

### 5.9 Hồi quy toàn bộ và test chập chờn (08/12/2026)

Hồi quy trên `main` f75ed11 (máy dev, `.env.local`):

| Hạng mục | Kết quả |
|---|---|
| Lint, typecheck | Đạt |
| Unit | 474/474, 54 file |
| `data:check` | 60/60 |
| Build | Đạt |
| E2E cả bộ | 424 test: 422 đạt, 2 skip, 0 đỏ; 8,7 phút, 6 worker |

CI #91 (chạy do push tag v0.10 trên commit đã xanh ở #89) đỏ ở `auth-guard.spec.ts` test (j) "đổi trang trong app: guard không kiểm lại hồ sơ mỗi lần": đếm 2 request `profiles` thay vì 1.
- Nguyên nhân là test: sau đăng nhập URL đã là `/` nhưng request `profiles` của trang cũ còn bay lúc test bắt đầu đếm. AuthGuard không gọi thừa (`verifyProfile` có cờ một lần).
- Tái hiện 2/40 với host Supabase giả và 6 worker.
- Sửa cb4ebf6: chờ dấu `nihongo:onboarded:<userId>` (chỉ ghi sau khi guard nhận phản hồi) rồi mới đếm; thêm timeout 15 s cho bước điều hướng. Sau sửa 40/40 đạt.

Thử không giữ: cho `a11y-size.spec.ts` chạy song song trong file. File chạy riêng 176 s → 83 s nhưng cả bộ không nhanh hơn (9,3 phút so với 8,7) vì máy đã bão hòa. Đã hoàn tác, không đáng thêm độ phức tạp. Con số 8,6 phút của file khi chạy cả bộ là do tranh tài nguyên; chạy riêng chỉ 2,9 phút.

### 5.10 Spec e2e thêm sau 08/12/2026 và ca offline (24/12/2026)

Spec thêm mới từ v0.10 tới 24/12/2026 (đối chiếu bằng `git diff --stat --diff-filter=A v0.10..HEAD -- tests/e2e`), mỗi spec một dòng về việc nó kiểm. Helper mới: `clips.ts`, `voices.ts`, `jp-wrap.ts`.

| Spec | Kiểm gì |
|---|---|
| `review-start.spec.ts` | Màn "Hôm nay ôn" trước phiên: số thẻ, chia theo loại, thẻ mẫu không lộ đáp án; phiên khôi phục bỏ qua màn này; gợi ý "Ôn 30 thẻ trước" khi có từ 60 thẻ đến hạn |
| `review-rating-mobile.spec.ts` | Hàng nút chấm điểm dính ở điện thoại |
| `review-hints.spec.ts` | Gợi ý theo tầng khi ôn (nút, phím H, báo "Đã xem N gợi ý") |
| `voice-choice.spec.ts`, `voice-cast.spec.ts` | Chọn giọng máy, kiểu giọng, giọng từng nhân vật; dàn giọng nhân vật dựng sẵn và dự phòng giọng máy |
| `audio-cache.spec.ts` | Đường `/audio` không qua proxy, có Cache-Control cho clip |
| `games.spec.ts` | Luyện từ: Ghép thẻ, Phản xạ (kỷ lục, Tạm dừng/Chơi tiếp, tự dừng khi tab ẩn) |
| `mistakes.spec.ts` | Ôn lỗi sai: ghi câu sai, gỡ khi đúng 2 lần, hiện câu đã điền |
| `saved.spec.ts` | Lưu từ: nút ★, trang `/da-luu`, câu ví dụ, bỏ lưu |
| `lookup.spec.ts` | Bảng tra từ khi chạm furigana ở bài đọc và bài nghe: cách đọc, nghĩa, Hán Việt, "Từ có chữ này", câu ví dụ |
| `stats.spec.ts` | Trang Thống kê: sẵn sàng theo cấp, lịch ôn, thẻ hay quên, lịch sử trắc nghiệm và thi thử |
| `lessons.spec.ts` | Lộ trình theo bài: danh sách, chi tiết bài, "Luyện bài này" |
| `level-up.spec.ts` | Đề nghị chuyển cấp khi hết thẻ mới |
| `comeback.spec.ts` | Quay lại sau khi nghỉ |
| `shell-nav-stats.spec.ts` | Thanh bên và thanh đáy hiện chuỗi ngày, XP, số thẻ đến hạn |

Ca offline và token hết hạn:
- Helper `expireSessionKeepingShell` (`tests/e2e/helpers.ts`): lưu HTML trang khi còn phiên, đặt cookie `expires_at` về quá khứ, cho `auth/v1/token` và `_rsc` lỗi mạng. Không dùng service worker thật.
- `mock-test.spec.ts`: bài thi thử dở mở lại khi token hết hạn không làm mới được; không ghi khóa `:local` (0c507b0).
- `kaiwa.spec.ts`: tiến độ kaiwa lưu theo USER_ID trong cùng điều kiện (0c507b0).
- `speaking.spec.ts`: ghi âm/shadowing với token hết hạn không làm mới được (1380e86).
- Các ca trên đỏ với code trước 6d08063 và xanh với code mới.
- `offline.spec.ts`: trang `/dang-nhap` được precache, và đăng nhập báo lỗi mạng khi offline (2d6d7ba).

Số liệu kiểm gần nhất:

| Hạng mục | Kết quả |
|---|---|
| Unit | 782 |
| E2E offline, speaking, auth-guard, auth (24/12/2026) | 81 đạt + 1 skip |
| `auth.spec.ts` lặp 4 lần sau sửa chờ font (5479427) | 164 đạt + 4 skip |

Chưa có ca e2e riêng cho ghi âm với service worker thật.

### 5.3 Đánh giá theo NFR

| NFR | Ngưỡng | Kết quả | Kết luận |
|---|---|---|---|
| NFR-05 A11y ≥ 95 | 95 | 100 trên mọi trang đã đo; axe 0 lỗi | Đạt (các trang công khai đã đo) |
| NFR-02 Perf ≥ 90 | 90 | 04/12: desktop 99–100, mobile 96–99. 02/12: desktop 98–100, mobile 93–98, riêng `/gioi-thieu` 88 | Đạt mọi trang công khai đã đo (04/12); trang trong app chưa đo production |
| NFR-01 LCP ≤ 2,5s | 2500 ms | 04/12 mobile: `/gioi-thieu` 2309, `/nguon-du-lieu` 2139, `/chinh-sach-rieng-tu` 2132 (đạt); `/dang-nhap` 2669 và `/dang-ky` 2661 (trượt, đợt sáng); sau sửa 7af0573 (mục 5.2c): `/dang-nhap` 2300, `/dang-ky` 2436 (đạt). Desktop đạt. 02/12: `/dang-nhap` 2780, `/dang-ky` 3045 | Đạt mọi trang công khai đã đo (mobile, desktop); `/dang-ky` sát ngưỡng |
| NFR-01 trang chính và phiên ôn | 2500 ms | 4,7–6,0 s, đo local bản build, mobile, 02/12/2026 (`lighthouse/2026-12-02/after/`); số tuyệt đối local chậm hơn production. Thử 4 phương án 04/12 (mục 5.2b): `/` 3164–3468 ms, `/on-tap` 3712–3740 ms, không phương án nào đạt | Trượt; giới hạn kiến trúc, đã quyết định chấp nhận (04/12/2026); xem lại khi có số đo điện thoại thật |
| NFR-03 chấm thẻ | ≤ 200 ms (SRS) | 02/12/2026, bản build, CPU chậm 4 lần (CDP), 176 lần chấm (375 và 1440px, chuột và phím 1–4), `submit_reviews` giả trễ 2 s: thẻ kế hiện p50 ~20 ms, p95 48–60 ms, max 99–117 ms (3 lần chấm đầu phiên chậm nhất) | Đạt; chưa đo trên điện thoại thật và chế độ máy yếu |

Ngưỡng nghiệm thu NFR-03 là 200 ms như SRS và `docs/03-design.md`. Con số 160 ms là giới hạn thời lượng chuyển động của luồng học, không phải ngưỡng NFR-03.

Phân tích:
- `/dang-nhap`, `/dang-ky`: phần tử LCP là chữ phụ trong thẻ (`div.mt-2 text-base`); độ trễ hiển thị phần tử 674–740 ms, TTFB 172–186 ms. Có cơ hội còn lại: CSS không dùng và CSS chặn render (báo cáo ghi 100–150 ms).
- `/gioi-thieu` mobile: TBT 421 ms kéo Perf xuống 88; LCP 2344 ms đạt. Đo lại 04/12: TBT 149 ms, Perf 96.
- TBT `/gioi-thieu` do font Nhật: đã điều tra (thư mục `tbt/` cạnh báo cáo, các biến thể `before`, `after`, `noloader`, `weights`); nguyên nhân là mỗi lát font Nhật (unicode-range) về muộn lại làm trình duyệt dàn trang lại toàn trang. Bỏ class trên `<html>` hay bớt độ đậm đều không giảm (Noto 400/500/700 đều đang dùng). Quyết định 02/12/2026: chấp nhận đánh đổi vì LCP/FCP tốt hơn và việc dàn trang lại xảy ra sau khi trang đã hiện. Ghi đây là ngoại lệ đã biết của NFR-02 ở `/gioi-thieu` mobile, không hạ NFR-02 chung. (Đo lại 04/12 đạt Perf 96, ngoại lệ không còn.) Hướng còn lại `font-display: optional` đổi cách hiển thị lần đầu, chưa làm.

### 5.4 Giới hạn của bằng chứng

- LCP trang trong app, đo local 03/12/2026 (`lcp-trace.cjs`, CPU chậm 4 lần, RTT 150 ms, 1,6 Mbps, backend giả trễ 300 ms, trung vị 3 lần), gốc / có dấu "đã qua Khởi đầu" / không dấu: `/` 3,92 / 3,69 / 3,96 s; `/on-tap` 4,76 / 4,19 / 4,47 s. Vẫn trượt 2,5 s; chưa đo production.
- Bước 2 (Noto Sans JP bản biến thiên, sửa font câu đọc), đo local 03/12/2026, trung vị 6 lần xen kẽ, A0 trước / B1 sau, FCP và LCP: `/` 3,31 / 2,78 s và 3,88 / 3,32 s; `/on-tap` 3,36 / 2,83 s và 4,45 / 3,88 s; `/doc/[id]` 3,40 / 2,77 s và 4,43 / 3,77 s. CSS font Nhật chặn render 132 → 66 KB gzip. Ảnh và số đo: `~/.local/share/nihongo-visual-audit/font-compare/`. Vẫn trượt 2,5 s; chưa đo production, Safari, Android.
- Nguyên nhân LCP trong app (số đo trước bước 2): CSS `@font-face` font Nhật (khoảng 136 KB gzip) chặn render; request nối tiếp (hồ sơ rồi mới tới dữ liệu trang); JS đầu trang khoảng 233 KB gzip (framework + `supabase-js`). Gỡ request nối tiếp đã làm (hồ sơ và hàng đợi chạy song song; người đã qua Khởi đầu thấy nội dung trước khi máy chủ trả hồ sơ). Người chưa có dấu ở `/` không nhanh hơn (chênh trong sai số). FCP vẫn 3,1–3,5 s, nên phần còn lại chủ yếu ở CSS và JS. Sau bước 2 còn JS đầu trang và CSS font Nhật 66 KB (một nửa là Klee One).
- Thử phương án LCP trong app 04/12/2026 (mục 5.2b) cũng đo local với backend giả; chưa đo trên điện thoại thật.
- Lighthouse chỉ chạy tay trên trang công khai đã liệt kê; các trang sau đăng nhập (`/`, `/on-tap`, `/hoc`, `/kana`, `/ngu-phap`, `/doc`, `/nghe`, `/noi`, `/kaiwa`, `/thi-thu`) chưa đo trên production.
- NFR-03 đo trên CPU giả lập và dữ liệu giả (48 thẻ đến hạn), chưa đo trên điện thoại thật, chế độ máy yếu, thẻ mới hay bước sang trang tổng kết.
- Chưa có kiểm bảo mật ngoài RLS và quét service role.

---

## 6. Tiêu chí vào/ra và kiểm thủ công

### 6.1 Tiêu chí

Vào giai đoạn 7 (ra mắt) khi:
- CI xanh trên `main` (job `check` và `e2e`); Vercel Deployment Checks đạt;
- 8 file SQL trong `supabase/tests/` đạt trên project dev, và đạt lại trên `nihongo-prod` sau khi áp migration;
- không còn test chập chờn chưa giải thích;
- NFR-03 đã được đo và có kết quả ghi lại;
- nội dung dùng cho beta đã duyệt (`trang_thai=duyet`), vì prod chỉ hiển thị mục đã duyệt (FR-34);
- checklist 6.2 đã chạy xong ít nhất một lượt trên iOS Safari và Android Chrome.

Ra mắt (hoặc mở beta) khi thêm:
- không có lỗi chặn (mất dữ liệu ôn, lộ dữ liệu người khác, không đăng nhập được);
- Lighthouse production: A11y ≥ 95 trên mọi trang đã đo; Perf và LCP có kết quả ghi lại, trang trượt có ngoại lệ được duyệt;
- Sentry hoạt động và không gửi dữ liệu cá nhân (NFR-25), đã kiểm nội dung gửi đi;
- xóa tài khoản đã chạy thật với tài khoản email và tài khoản Google.

### 6.2 Checklist kiểm thủ công trên điện thoại

Ghi kết quả bằng ngày, thiết bị, phiên bản hệ điều hành và trình duyệt. Mục nào lỗi thì tạo issue.

| # | Việc | Thiết bị | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| 1 | Đăng ký bằng email thật, nhận email xác nhận, bấm liên kết | iOS, Android | Vào được màn Khởi đầu | Chưa kiểm |
| 2 | Quên mật khẩu, đặt lại qua liên kết | iOS, Android | Đăng nhập được bằng mật khẩu mới | Chưa kiểm |
| 3 | Đăng nhập Google (app OAuth đang ở chế độ Testing: dùng tài khoản trong Test users) | iOS Safari, Android Chrome | Về app, có phiên | Đã thử trên máy tính ngày 01/12/2026; điện thoại chưa kiểm |
| 4 | Giọng đọc: phát một thẻ, một câu bài đọc, cả bài nghe nhiều người nói | iOS Safari, Android Chrome | Có tiếng; chuỗi không dừng giữa chừng (rủi ro Safari không bắn `onend`) | Chưa kiểm |
| 5 | Thiết bị không có giọng `ja-JP` | Android không cài giọng | Báo "Thiết bị chưa có giọng tiếng Nhật", ẩn nút phát (FR-44) | Chưa kiểm |
| 6 | Ghi âm shadowing: xin micro, ghi, nghe lại, xóa | iOS Safari (audio/mp4), Android Chrome | Ghi và nghe lại được; bản ghi nằm trên máy | Chưa kiểm |
| 7 | Cài PWA: Android hiện lời mời cài; iOS làm theo `/cai-app` | iOS, Android | Biểu tượng trên màn hình chính, mở toàn màn hình | Chưa kiểm |
| 8 | Offline: mở phiên ôn, chấm vài thẻ, tắt mạng, chấm tiếp, bật mạng | iOS, Android | Không mất lượt; log trên máy chủ đủ (NFR-18) | Chưa kiểm |
| 9 | Mở lại app khi vẫn offline (đã đăng nhập) | iOS, Android | Vỏ app mở; tiếp tục phiên đã lưu (FR-28) | Chưa kiểm (cần kiểm chứng ở ADR-0004) |
| 10 | Thi thử: tối đa 2 lần phát nghe, hết giờ tự nộp, tải lại giữ bài | iOS, Android | Đúng như FR-50 | Chưa kiểm |
| 11 | Xóa tài khoản đăng ký bằng email | Android hoặc iOS | Mật khẩu được hỏi; dữ liệu mất, đăng xuất | Chưa kiểm |
| 12 | Xóa tài khoản đăng nhập Google | Android hoặc iOS | Gõ XÓA, đăng nhập lại trong 10 phút, xóa xong | Chưa kiểm |
| 13 | Màn hình 360px: không cuộn ngang; chữ ≥ 14px; vùng bấm 44px | Android nhỏ | Đúng NFR-07, NFR-08, NFR-20 | Một phần: có e2e `overflow.spec.ts`; máy thật chưa kiểm |
| 14 | Trình đọc màn hình (VoiceOver, TalkBack) qua đăng nhập, phiên ôn, trắc nghiệm | iOS, Android | Đọc đúng tiếng Việt và Nhật; thao tác được | Chưa kiểm |
| 15 | Giảm chuyển động (reduced-motion) và chế độ tiết kiệm pin | iOS, Android | Chuyển động tắt hoặc giảm | Chưa kiểm (đã ghi nhận trong "Đang làm" là chưa thử trên trình duyệt thật) |
| 16 | Kiểm trình duyệt máy tính: Chrome, Edge (2 phiên bản gần nhất) và Safari, Firefox nếu mục 2.4 SRS yêu cầu | Máy tính | Không lỗi hiển thị | Chưa kiểm ngoài Chromium |

---

## 7. Rủi ro và việc còn lại

### 7.1 Rủi ro

| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| E2E dùng RPC giả nên không bắt lỗi giao ước với Supabase thật | Lỗi chỉ lộ trên dev/prod | Chạy `supabase/tests/*.sql` sau mỗi migration; kiểm tay luồng chính trên dev |
| Test SQL chỉ chạy tay | Dễ quên | Ghi ngày chạy vào "Đang làm"; thêm vào tiêu chí ra mắt (6.1) |
| Safari có thể không bắn `onend` của TTS, chuỗi nghe dừng | Bài nghe và thi thử hỏng trên iOS | Kiểm mục 4, 10 của 6.2; cân nhắc hết giờ dự phòng |
| Ghi âm trên Safari iOS (audio/mp4) chưa thử | FR-47 có thể không chạy | Mục 6 của 6.2 |
| Offline: mở app khi mất mạng với phiên đăng nhập, Serwist với bundler Next.js chưa kiểm chứng ở giai đoạn 4 | NFR-18, FR-28 | Mục 8, 9 của 6.2 |
| Test chập chờn khi chạy cả bộ nhiều worker | Mất tin cậy CI | Chạy tuần tự; `--repeat-each` khi sửa; giữ `retries: 1` trên CI |
| LCP mobile trượt trong app (màn đăng nhập/đăng ký đã đạt sau 7af0573, mục 5.2c; `/dang-ky` sát ngưỡng) | Không đạt NFR-01 ở trang trong app | Trong app: chấp nhận (04/12/2026), cần render phía máy chủ mới đạt; xem 5.2b, 7.2 |
| Nội dung nháp chưa duyệt, chưa có người bản ngữ soát | Sai tiếng Nhật/Việt khi beta | Duyệt qua `/dev/duyet`; tìm người bản ngữ |
| App OAuth Google ở chế độ Testing | Người dùng ngoài danh sách không đăng nhập Google được | Chuyển sang production trước beta |
| Chưa có project `nihongo-prod` | Chưa kiểm RLS và RPC trên môi trường ra mắt | Tạo prod rồi chạy lại 8 file SQL |

### 7.2 Việc còn lại

Ưu tiên cao:
1. Thử cảm giác chấm thẻ trên điện thoại thật (NFR-03 đã đạt trên CPU giả lập chậm 4 lần).
2. Đo Lighthouse trên production cho các trang sau đăng nhập (cần tài khoản thử; không dùng tài khoản thật). Tối ưu LCP trong app đã dừng theo quyết định 04/12/2026 (mục 5.2b); xem lại khi có số đo trên điện thoại thật.
3. Giảm LCP `/dang-nhap`, `/dang-ky` mobile xuống ≤ 2500 ms: đã xong (7af0573, 04/12/2026; 2300 và 2436 ms, mục 5.2c). Theo dõi `/dang-ky` vì sát ngưỡng.
4. Chạy checklist 6.2 trên điện thoại thật.

Ưu tiên vừa:
5. Ghi trạng thái CI mỗi lần push vào "Đang làm".
6. NFR-14 và NFR-16 đã xong (04/12/2026, mục 5.5). NFR-24 còn phần cấu hình rate limit trên Supabase (cần dashboard).
7. ~~Rà soát vùng bấm 44px và cỡ chữ 14px trên mọi màn bằng test tự động.~~ Xong 04/12/2026 (`a11y-size.spec.ts`, 0 vi phạm).
8. Thử email thật (SMTP riêng) và đặt mẫu email.

Ưu tiên thấp:
9. ~~Thêm báo cáo độ phủ mã.~~ Xong 04/12/2026 (`test:coverage`, mục 5.6). Còn cân nhắc: ngưỡng tối thiểu cho `src/lib/domain`, `auth`, `account` trong CI.
10. Cân nhắc chạy `supabase/tests/*.sql` tự động (cần môi trường thử riêng, hiện chỉ có `nihongo-dev`).

---

## 8. Lịch sử thay đổi

| Phiên bản | Ngày | Nội dung |
|---|---|---|
| 0.1 | 02/12/2026 | Bản nháp đầu |
| 0.2 | 04/12/2026 | Thêm Lighthouse production 04/12 (5.2a), thử giảm LCP trong app và quyết định (5.2b); cập nhật trạng thái NFR-01, NFR-02; ghi sửa test chập chờn (f1585a3) |
| 0.3 | 04/12/2026 | Thêm 5.2c (sửa LCP màn đăng nhập/đăng ký, 7af0573): `/dang-nhap` 2300 ms, `/dang-ky` 2436 ms; NFR-01 đạt mọi trang công khai đã đo, còn trượt ở trang trong app (đã chấp nhận); cập nhật 4.6, 5.3, 7.1, 7.2 việc 3 |
| 0.4 | 04/12/2026 | Thêm 5.5 (NFR-14 Đạt, sửa `method="post"` cho 6 form auth; NFR-16 Đạt, sửa `clearLocalData` và chính sách riêng tư; NFR-24 còn cấu hình); cập nhật 4.1, 4.6, 5.1 (420 unit, e2e 329 + 2 skip), 7.2 việc 6 |
| 0.5 | 04/12/2026 | Thêm `a11y-size.spec.ts` rà NFR-07, NFR-08 trên 27 màn (0 vi phạm); cập nhật 4.6 và 7.2 việc 7 |
| 0.6 | 04/12/2026 | Thêm 5.6 độ phủ mã unit (`test:coverage`); 7.2 việc 9 xong |
| 0.7 | 04/12/2026 | Thêm 5.7 sửa lỗi đổi tài khoản ở tab khác (AuthGuard, ReviewOutbox) |
| 0.8 | 08/12/2026 | Thêm 5.8 (kiểm furigana `data:ruby-audit`, sửa cảnh báo CodeQL c22272b), 5.9 (hồi quy 08/12: unit 474, e2e 422 + 2 skip; sửa test chập chờn `auth-guard` (j) cb4ebf6; thử song song `a11y-size` đã hoàn tác); thêm lệnh vào 3.1 |
| 0.9 | 24/12/2026 | Thêm 5.10: spec e2e thêm sau 08/12, ca offline và token hết hạn (`expireSessionKeepingShell`: thi thử, kaiwa, shadowing; precache `/dang-nhap`), số liệu 24/12 (782 unit; e2e liên quan 81 + 1 skip; `auth.spec` lặp 4 lần 164 + 4 skip) |
