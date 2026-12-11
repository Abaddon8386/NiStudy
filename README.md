# NiStudy

NiStudy là web học tiếng Nhật toàn diện cho người Việt, phạm vi JLPT N5–N4. Có kana, từ vựng, kanji, ngữ pháp, đọc hiểu, nghe, nói (shadowing), kaiwa và thi thử JLPT. Thẻ ôn theo thuật toán FSRS. Cài được như ứng dụng (PWA) và vẫn học được khi mất mạng.

Kanji có kèm âm Hán Việt, vì người Việt có sẵn âm này để nhớ chữ. Đó là một điểm mạnh, không phải toàn bộ ứng dụng.

## Trạng thái

- Bản 0.10, chưa ra mắt chính thức (1.0 dành cho ra mắt). Xem [CHANGELOG.md](CHANGELOG.md).
- Bản thử: https://nihongo-one-red.vercel.app
- Nội dung học (nghĩa tiếng Việt, ngữ pháp, bài đọc, bài nghe, kịch bản kaiwa) N5–N4 đã được duyệt theo ủy quyền của tác giả (07–08/12/2026) qua nhiều lượt rà soát, nhưng chưa có người bản ngữ soát. Có thể sai. Đừng dùng làm nguồn duy nhất để ôn thi.
- Nhiều thứ chưa thử trên máy thật: giọng đọc, ghi âm, cài PWA, Safari iOS, Android, trình đọc màn hình.

## Tính năng hiện có

- Tài khoản: đăng ký, đăng nhập bằng email hoặc Google, quên mật khẩu, xóa tài khoản.
- Khởi đầu: chọn cấp, ngày thi, mục tiêu học.
- Kana: bảng hiragana, katakana, phát âm.
- Ôn tập theo FSRS: thẻ kana, kanji, từ vựng, ngữ pháp. FSRS tính ngay trên thiết bị.
- Kanji N5–N4 kèm âm Hán Việt (lấy từ KANJIDIC2).
- Từ vựng N5–N4.
- Ngữ pháp N5–N4, mỗi điểm có bài điền chỗ trống.
- Đọc hiểu: bài đọc có furigana, bản dịch, câu hỏi chấm ngay.
- Nghe hội thoại: nhiều người nói, đổi tốc độ, ẩn hoặc hiện lời thoại.
- Nói: shadowing và ghi âm lưu trên máy của bạn.
- Kaiwa: kịch bản hội thoại để luyện theo.
- Trắc nghiệm 10 câu, hai chế độ: Đọc (xem chữ, chọn nghĩa) và Nghe (nghe cách đọc, chọn nghĩa).
- Thi thử JLPT (N5 hoặc N4): đề 40 phút, 4 phần, kết quả theo phần.
- Trang chính: chuỗi ngày, XP, dải 35 ngày học, đếm ngược ngày thi.
- PWA: cài được, vẫn ôn được khi mất mạng; kết quả gửi lại khi có mạng.
- Giao diện máy tính và điện thoại, chuyển động có tôn trọng tùy chọn giảm chuyển động.

## Sắp có

- Duyệt nội dung và người bản ngữ soát.
- Cấp N3.
- Nhận dạng giọng nói để chấm phần nói.
- Ra mắt chính thức (bản 1.0).

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4 |
| Backend và CSDL | Supabase bản cloud: Auth, Postgres, Row Level Security, RPC |
| Ôn tập | FSRS qua thư viện `ts-fsrs` |
| PWA, offline | Serwist, IndexedDB |
| Kiểm thử | Vitest (unit), Playwright (E2E, chỉ Chromium) |
| Triển khai | Vercel, GitHub Actions (CI) |

Quản lý gói: `pnpm`, chạy qua corepack.

## Chạy trên máy

Yêu cầu: Node 20.9 trở lên. Không cần cài pnpm toàn cục: dùng corepack theo phiên bản ghim trong `package.json`.

1. Cài gói:

   ```bash
   corepack pnpm@12.17.0 install
   ```

2. Tạo một project Supabase riêng của bạn (bản cloud). Áp lần lượt các file trong `supabase/migrations/*.sql` theo thứ tự tên file, ví dụ bằng SQL editor của Supabase. Tùy chọn: chạy các file trong `supabase/tests/*.sql` để kiểm RLS và RPC. Một số test có lệnh xóa; chạy trên project thử, không chạy trên dữ liệu thật.

3. Sao chép `.env.example` thành `.env.local` rồi điền. Không commit `.env.local`.

   | Biến | Ý nghĩa |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase. Công khai. |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Khóa publishable/anon. Công khai, RLS bảo vệ dữ liệu. |
   | `NEXT_PUBLIC_AUTH_GOOGLE` | Đặt `1` để hiện nút đăng nhập Google, sau khi đã bật provider Google trong Supabase. Giá trị nhúng lúc build. |
   | `SUPABASE_SERVICE_ROLE_KEY` | Bí mật. Chỉ dùng phía máy chủ cho xóa tài khoản và cho `data:import`. Không đặt tiền tố `NEXT_PUBLIC_`. |
   | `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN` | Tùy chọn. DSN Sentry để báo lỗi (không tracing, không replay, không dữ liệu cá nhân). Trống = tắt. Biến public nhúng lúc build; `SENTRY_DSN` cho máy chủ, bỏ trống thì máy chủ dùng biến public. |
   | `DEV_LOGIN_EMAIL`, `DEV_LOGIN_PASSWORD` | Chỉ cho `pnpm dev`: nút "Đăng nhập nhanh (dev)" với tài khoản thử. Không đặt trên Vercel hay CI; bản production luôn tắt. |

   Thiếu `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` thì app và build không khởi tạo được. CI đặt giá trị giả cho hai biến này (xem [.github/workflows/ci.yml](.github/workflows/ci.yml)); đó chỉ để build và chạy E2E, không để dùng thật.

4. Nạp dữ liệu học vào Supabase của bạn (cần `SUPABASE_SERVICE_ROLE_KEY`):

   ```bash
   corepack pnpm@12.17.0 data:import
   ```

   `data/build/` là bản đã build, chứa toàn bộ nội dung N5–N4 đã duyệt (không còn bản nháp). Nội dung tự soạn nằm trong `data/vi/`; dựng lại bằng `data:build` (cần tải nguồn JMdict, KANJIDIC2, danh sách tanos; xem `scripts/data/` và [data/LICENSE.md](data/LICENSE.md)), kiểm bằng `data:check`. Âm thanh giọng nhân vật cho bài Nghe và Kaiwa nằm ở `public/audio/vv/`, dựng lại bằng `audio:build` (cần VOICEVOX engine chạy trên máy); xem `scripts/audio/README.md`.

5. Các lệnh thường dùng:

   ```bash
   corepack pnpm@12.17.0 dev             # chạy dev tại http://localhost:3000
   corepack pnpm@12.17.0 lint            # ESLint
   corepack pnpm@12.17.0 typecheck       # tsc --noEmit
   corepack pnpm@12.17.0 test            # Vitest (unit)
   corepack pnpm@12.17.0 test:coverage   # unit kèm độ phủ
   corepack pnpm@12.17.0 build           # build production
   corepack pnpm@12.17.0 exec playwright install chromium   # một lần
   corepack pnpm@12.17.0 test:e2e        # Playwright, chạy bản build (`next start`)
   ```

   E2E chạy với phản hồi Supabase giả, không gọi tới Supabase thật. Cần `build` trước.

## Tài liệu

- [docs/00-plan.md](docs/00-plan.md): kế hoạch dự án.
- [docs/01-vision.md](docs/01-vision.md): tầm nhìn, người dùng, phạm vi.
- [docs/02-srs.md](docs/02-srs.md): đặc tả yêu cầu (FR, NFR, use case, user story).
- [docs/03-design.md](docs/03-design.md): thiết kế UX/UI, design token.
- [docs/04-architecture.md](docs/04-architecture.md): kiến trúc kỹ thuật.
- [docs/05-test-plan.md](docs/05-test-plan.md): kế hoạch và kết quả kiểm thử.
- [docs/adr/](docs/adr/README.md): các quyết định kiến trúc.
- [CHANGELOG.md](CHANGELOG.md): nhật ký thay đổi theo phiên bản.
- [CONTRIBUTING.md](CONTRIBUTING.md): cách đóng góp.
- [SECURITY.md](SECURITY.md): báo lỗ hổng bảo mật.

## Giấy phép và ghi nguồn

- Mã nguồn: MIT, xem [LICENSE](LICENSE).
- Dữ liệu trong `data/`: theo [data/LICENSE.md](data/LICENSE.md), không theo MIT.
- JMdict và KANJIDIC2: của EDRDG, giấy phép CC BY-SA. Xem https://www.edrdg.org/edrdg/licence.html.
- Danh sách từ vựng và kanji theo cấp JLPT: của tanos.co.uk (Jonathan Waller), CC BY.
- Nghĩa tiếng Việt, ngữ pháp, bài đọc, bài nghe, kịch bản kaiwa: do dự án tự soạn, CC BY-SA 4.0.
- Ảnh và video: theo `public/media/credits.json`.
- Font Be Vietnam Pro, Noto Sans JP, Klee One: SIL Open Font License 1.1, nạp qua Google Fonts.
- Giọng nhân vật: dựng bằng phần mềm VOICEVOX (https://voicevox.hiroshiba.jp/) với 6 giọng: VOICEVOX:春日部つむぎ, VOICEVOX:玄野武宏, VOICEVOX:ずんだもん, VOICEVOX:青山龍星, VOICEVOX:冥鳴ひまり, VOICEVOX:四国めたん. Dùng theo điều khoản của từng nhân vật. File âm thanh chỉ dùng trong app, không phát hành lại thành gói.
- Không dùng đề JLPT thật.

Trang [/nguon-du-lieu](https://nihongo-one-red.vercel.app/nguon-du-lieu) trong ứng dụng cũng ghi các nguồn này.
