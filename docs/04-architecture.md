# Kiến trúc kỹ thuật — Nihongo MVP

Trạng thái: Đã chốt quyết định — 18/11/2026

Tài liệu này thuộc giai đoạn 3 (Kiến trúc kỹ thuật) của `docs/00-plan.md`.

## 1. Mục đích và phạm vi

Tài liệu mô tả cách xây Nihongo MVP: thành phần, dữ liệu, API, luồng chính, bảo mật, kiểm thử. Phạm vi là MVP JLPT N5–N4, giao diện tiếng Việt.

Liên kết:

- Yêu cầu: `docs/02-srs.md` (mã FR, NFR, mục 9 "Quyết định chi tiết").
- Tầm nhìn và quyết định giai đoạn 0: `docs/01-vision.md` mục 10.
- Màn hình và khung điều hướng: `docs/03-design.md`.
- Lý do của từng quyết định lớn: `docs/adr/` (ADR-0001 đến ADR-0007).

Cách đọc: mục 2–6 là bức tranh tĩnh (thành phần, dữ liệu, API). Mục 7–15 là hành vi và chất lượng. Mục 16 là lộ trình học cho chủ dự án. Mục 17 là vấn đề mở.

## 2. Tổng quan hệ thống

```mermaid
flowchart LR
    subgraph Browser["Trình duyệt / PWA"]
        UI["Next.js client"]
        IDB[("IndexedDB: hàng đợi, outbox")]
        SW["Service worker (Serwist)"]
        UI --- IDB
        UI --- SW
    end

    subgraph Vercel["Vercel"]
        Pages["Next.js: trang"]
        RH["Route Handler: auth/confirm, api/account/delete"]
    end

    subgraph Supabase["Supabase cloud"]
        Auth["Auth"]
        PG[("Postgres + RLS")]
        RPC["RPC: submit_reviews, get_today_queue, get_dashboard, submit_quiz"]
        RPC --- PG
    end

    Sentry["Sentry"]
    Script["Script dữ liệu (máy của chủ dự án)"]

    UI -->|"HTTPS: tải trang"| Pages
    UI -->|"supabase-js: đọc bảng, gọi RPC"| PG
    UI -->|"supabase-js: đăng nhập"| Auth
    UI -->|"POST xóa tài khoản"| RH
    RH -->|"service role: deleteUser"| Auth
    RH -->|"verifyOtp"| Auth
    UI -.->|"báo lỗi"| Sentry
    Pages -.->|"báo lỗi"| Sentry
    Script -->|"service role: upsert nội dung"| PG
```

Giải thích ngắn:

- **Next.js** là framework React. Nó chạy cả trên máy chủ (Vercel) lẫn trong trình duyệt. Một dự án Next.js chứa cả trang giao diện và vài điểm cuối API nhỏ.
- **App Router** là cách Next.js đặt route theo thư mục: thư mục `src/app/xyz/page.tsx` thành đường dẫn `/xyz`.
- **Route Handler** là file `route.ts` trong `src/app/`. Nó là một hàm chạy trên máy chủ, trả lời HTTP (giống một endpoint Express nhỏ).
- Trình duyệt nói chuyện thẳng với Supabase cho phần lớn việc đọc/ghi. Bảo vệ dữ liệu bằng RLS và RPC (mục 5, 6). Vercel chỉ lo hai việc cần khóa bí mật hoặc cần cookie phía máy chủ: xác nhận email và xóa tài khoản.
- Không có backend riêng (ADR-0001).

### 2.1 Bảng công nghệ

| Phần | Công nghệ | Ghi chú |
|---|---|---|
| Framework | Next.js (App Router) | Trang, Route Handler, build cho Vercel |
| Ngôn ngữ | TypeScript | Kiểu tĩnh, bắt lỗi sớm |
| Giao diện | Tailwind CSS | Token theo `docs/03-design.md` mục 5 |
| Supabase client | `@supabase/ssr` + `@supabase/supabase-js` | `@supabase/ssr` giữ phiên đăng nhập trong cookie, dùng được ở cả máy chủ lẫn trình duyệt |
| FSRS | `ts-fsrs` | Ghim phiên bản chính xác (không dùng `^` hay `~`) |
| Service worker | Serwist, gói `@serwist/turbopack` (Next.js 16 mặc định Turbopack; `@serwist/next` chỉ chạy với webpack) | Precache vỏ ứng dụng; phục vụ tại `/serwist/sw.js`, scope `/` |
| IndexedDB | `idb` | Bọc IndexedDB bằng Promise |
| Unit test | Vitest | |
| E2E | Playwright, chỉ Chromium | |
| Deploy | Vercel | |
| Giám sát lỗi | Sentry | Cấu hình ở mục 12 |
| Quản lý gói | pnpm | |
| CSDL, đăng nhập | Supabase cloud (Postgres, Auth) | Không chạy Supabase trên máy |

## 3. Môi trường

Hai project Supabase cloud (ADR-0007):

| Project | Dùng cho |
|---|---|
| `nihongo-dev` | Phát triển, test tích hợp, E2E, tài khoản test |
| `nihongo-prod` | Người dùng thật, chỉ ra mắt từ giai đoạn 7 |

- Không Docker, không Supabase local.
- Migration viết bằng SQL trong `supabase/migrations/`. Dự kiến ban đầu áp bằng Supabase CLI (`supabase link` rồi `supabase db push`); thực tế từ sprint 1 áp tay bằng SQL editor của dashboard vì máy không cài Supabase chạy cục bộ. Quy trình: áp lên `nihongo-dev`, kiểm thử (CI chạy mọi migration và `supabase/tests/*.sql` trên Supabase local, workflow `sql-tests.yml`), sau đó áp lên `nihongo-prod` theo `docs/10-prod-setup.md`.
- Vercel có hai nhóm biến môi trường: Preview/Development trỏ `nihongo-dev`, Production trỏ `nihongo-prod`.

### 3.1 Biến môi trường

| Biến | Công khai? | Dùng ở đâu |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Có | Trình duyệt và máy chủ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Có (khóa publishable/anon, an toàn khi công khai vì có RLS) | Trình duyệt và máy chủ |
| `SUPABASE_SERVICE_ROLE_KEY` | Không. Chỉ máy chủ | Route Handler xóa tài khoản và script dữ liệu. Không bao giờ đặt tên có tiền tố `NEXT_PUBLIC_` |
| `SENTRY_DSN` | Không công khai trong repo | Máy chủ và client |

Quy tắc:

- Next.js chỉ đưa biến có tiền tố `NEXT_PUBLIC_` vào gói gửi cho trình duyệt. Đây là lý do khóa service role không được có tiền tố này.
- Lưu ở `.env.local` (đã ignore) khi làm việc trên máy, và ở biến môi trường của Vercel khi deploy. Không commit khóa.
- NFR-13: CI quét gói build tìm chuỗi của khóa service role; thấy là CI thất bại.

## 4. Cấu trúc thư mục

Một app Next.js, không monorepo.

```text
nihongo/
├─ src/
│  ├─ app/
│  │  ├─ (public)/             đăng nhập, đăng ký, quên mật khẩu, nguon-du-lieu
│  │  ├─ (app)/                trang chính, ôn, kana, trắc nghiệm, ngữ pháp, đọc (/doc, /doc/[id]), nghe (/nghe, /nghe/[id]), nói (/noi, /noi/[id]), kaiwa (/kaiwa, /kaiwa/[id]), cài đặt, khởi đầu
│  │  ├─ auth/confirm/route.ts
│  │  └─ api/account/delete/route.ts
│  ├─ lib/
│  │  ├─ domain/               hàm thuần, có unit test
│  │  │  ├─ study-day.ts
│  │  │  ├─ fsrs.ts
│  │  │  ├─ queue.ts
│  │  │  ├─ streak.ts
│  │  │  ├─ xp.ts
│  │  │  ├─ quiz.ts
│  │  │  └─ estimate.ts
│  │  ├─ supabase/             client trình duyệt, client máy chủ, middleware làm mới phiên
│  │  ├─ offline/              IndexedDB, outbox gửi lại
│  │  └─ recording/            ghi âm MediaRecorder, lưu IndexedDB (ADR-0012)
│  ├─ components/
│  └─ sw.ts                    service worker
├─ supabase/migrations/        SQL migration
├─ scripts/data/               pipeline dữ liệu (TypeScript chạy bằng Node)
├─ data/                       dữ liệu dẫn xuất đã commit
│  ├─ build/                   JSON xuất ra, nạp vào Supabase
│  ├─ vi/                      nghĩa tiếng Việt tự biên soạn (CSV)
│  ├─ raw/                     bản tải gốc (ignore, không commit)
│  └─ LICENSE.md               nguồn và giấy phép dữ liệu
└─ tests/e2e/                  Playwright
```

Ghi chú:

- Thư mục có ngoặc như `(public)` và `(app)` là **route group**: dùng để gom trang và dùng chung layout, tên trong ngoặc không xuất hiện trong URL. `(public)` gồm trang không cần đăng nhập, kể cả `/nguon-du-lieu` (FR-29). `(app)` gồm trang cần đăng nhập và xác nhận email.
- `src/lib/domain/` chỉ chứa hàm thuần (nhận vào dữ liệu, trả ra kết quả, không gọi mạng, không đọc giờ hệ thống trực tiếp). Nhờ vậy test bằng Vitest dễ (NFR-21).
- Next.js 16 gọi middleware là `proxy` (`src/proxy.ts`), gọi `updateSession` trong `src/lib/supabase/middleware.ts`; chạy trước mỗi yêu cầu trang để làm mới phiên đăng nhập trong cookie (mẫu chuẩn của `@supabase/ssr`).

## 5. Mô hình dữ liệu

### 5.1 ERD

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "có"
    AUTH_USERS ||--o{ CARD_STATES : "có"
    AUTH_USERS ||--o{ REVIEW_LOGS : "có"
    AUTH_USERS ||--o{ QUIZ_ATTEMPTS : "có"
    AUTH_USERS ||--o{ DAILY_BONUS : "có"
    CARDS ||--o| KANA_DETAILS : "chi tiết"
    CARDS ||--o| VOCAB_DETAILS : "chi tiết"
    CARDS ||--o| KANJI_DETAILS : "chi tiết"
    CARDS ||--o| GRAMMAR_DETAILS : "chi tiết"
    CARDS ||--o{ CARD_STATES : "trạng thái"
    CARDS ||--o{ REVIEW_LOGS : "lượt ôn"

    CARDS {
        text id PK
        text kind
        text level
        int sort_order
        bool published
    }
    KANA_DETAILS {
        text card_id PK
        text script
        text kana
        text romaji
        text grp
    }
    VOCAB_DETAILS {
        text card_id PK
        int jmdict_seq
        text word
        text reading
        text meaning_vi
        text example_ja
        text example_vi
        int tatoeba_id
    }
    KANJI_DETAILS {
        text card_id PK
        text kanji
        text han_viet_main
        text_array han_viet_other
        text han_viet_source
        text meaning_vi
        text_array on_readings
        text_array kun_readings
    }
    GRAMMAR_DETAILS {
        text card_id PK
        text point_id
        text level
        int sort
        text title
        text pattern
        text meaning_vi
        jsonb explanation
        jsonb notes
        jsonb examples
        jsonb exercises
    }
    DATA_SOURCES {
        int id PK
        text name
        text author
        text license
        text url
        date downloaded_on
        text note
    }
    PROFILES {
        uuid user_id PK
        text level
        bool knows_kana
        int new_per_day
        int review_limit
        date exam_date
        timestamptz onboarded_at
        timestamptz created_at
    }
    CARD_STATES {
        uuid user_id PK
        text card_id PK
        timestamptz due
        float stability
        float difficulty
        int elapsed_days
        int scheduled_days
        int learning_steps
        int reps
        int lapses
        smallint state
        timestamptz last_review
    }
    REVIEW_LOGS {
        uuid user_id PK
        uuid review_id PK
        text card_id
        smallint rating
        timestamptz reviewed_at
        date study_date
        uuid session_id
        bool is_new
        jsonb state_before
        jsonb state_after
        timestamptz received_at
    }
    QUIZ_ATTEMPTS {
        uuid user_id PK
        uuid quiz_id PK
        date study_date
        smallint correct
        timestamptz finished_at
    }
    DAILY_BONUS {
        uuid user_id PK
        date study_date PK
    }
```

`DATA_SOURCES` không có quan hệ với bảng nào, nó chỉ phục vụ trang FR-29.

### 5.2 Bảng nội dung (chỉ đọc)

RLS cho `anon` và `authenticated` chỉ có `SELECT`. Không ai ghi được từ trình duyệt. Chỉ script dữ liệu ghi, bằng service role (service role bỏ qua RLS).

**`cards`**

| Cột | Kiểu | Mô tả |
|---|---|---|
| `id` | text PK | Mã ổn định: `kana:hira:ka`, `vocab:<jmdict_seq>`, `kanji:学` |
| `kind` | text | `check in ('kana','vocab','kanji','grammar')` (`grammar` thêm 28/11/2026) |
| `level` | text null | `check in ('N5','N4')`; kana để null |
| `sort_order` | int | Thứ tự trong danh sách nguồn |
| `published` | bool | Chỉ thẻ đã đủ nghĩa tiếng Việt mới vào hàng đợi thẻ mới |

**`kana_details`**: `card_id` PK + FK; `script` (`'hira'` hoặc `'kata'`); `kana`; `romaji`; `grp` (`'basic'`, `'dakuten'`, `'yoon'`).

**`vocab_details`**: `card_id` PK + FK; `jmdict_seq` int; `word`; `reading`; `meaning_vi`; `example_ja` null; `example_vi` null; `tatoeba_id` int null.

**`kanji_details`**: `card_id` PK + FK; `kanji`; `han_viet_main` text null; `han_viet_other` text[]; `han_viet_source` (`'kanjidic2'` hoặc `'manual'`); `meaning_vi`; `on_readings` text[]; `kun_readings` text[].

**`grammar_details`** (thêm 28/11/2026, ADR-0009): `card_id` PK + FK tới `cards`; `point_id` text unique; `level`; `sort` int; `title`; `pattern`; `meaning_vi`; `explanation` jsonb (mảng `{heading?, body}`); `notes` jsonb (mảng chuỗi); `examples` jsonb (mảng `{ja, ruby, vi}`, `ruby` dùng cú pháp `漢字[かな]`); `exercises` jsonb (mảng `{type:'cloze', prompt_ja, answer, choices[4], vi}`). RLS `SELECT` cho `anon` và `authenticated`, `service_role` ghi. Nguồn là file `data/vi/grammar/<level>/<NN>-<slug>.json`, pipeline build ra `data/build/grammar_details.json` và thêm thẻ `kind = 'grammar'`, `card_id = grammar:<id>` vào `cards.json`. Cột `cards.kind` mở rộng thêm `'grammar'`; trạng thái `nhap`/`duyet` ánh xạ vào `cards.published` như vocab và kanji (nháp chỉ import lên dev).

**`reading_passages`** (thêm 29/11/2026, ADR-0010): `id` text PK (bằng `id` trong file nguồn, dạng `n5-jikoshoukai`); `level` text `check in ('N5','N4')`; `sort` int; `title`; `title_ja`; `title_ruby`; `topic`; `paragraphs` jsonb (mảng đoạn, mỗi đoạn là mảng câu `{ja, ruby, vi}`); `glossary` jsonb (mảng `{word, reading, vi}`); `questions` jsonb (đúng 3 câu `{prompt_ja, prompt_ruby, prompt_vi, choices[4], choices_vi[4], answer, explain_vi}`); `published` bool not null default false. Không có dòng `cards` vì bài đọc không vào FSRS. RLS: `SELECT` cho `anon` và `authenticated` với điều kiện `published`; `revoke all` rồi cấp `select` cho `anon`, `authenticated` và toàn quyền bảng cho `service_role` (project tắt tự cấp quyền). Nguồn là file `data/vi/reading/<level>/<NN>-<slug>.json`; pipeline build ra `data/build/reading_passages.json`, `published` = `trang_thai = 'duyet'` (hoặc `--include-drafts` khi import lên dev).

**Cột thêm cho bài nghe** (30/11/2026, ADR-0011, migration `20261130000001_listening.sql`): `kind` text not null default `'reading'` `check (kind in ('reading','listening'))`; `scene_vi` text null (bối cảnh một câu, chỉ bài nghe); `speakers` jsonb not null default `'[]'` `check (jsonb_typeof(speakers) = 'array')` (mảng `{id, name, name_vi}`, chỉ bài nghe); chỉ mục `(kind, level, sort)`. Câu trong `paragraphs` của bài nghe có thêm `speaker` (một `id` trong `speakers`). `id` bài nghe dạng `nghe-n5-konbini`, duy nhất chung với bài đọc. Không đổi policy, grant hay RPC. Nguồn `data/vi/listening/<level>/<NN>-<slug>.json`; pipeline (`scripts/data/lib/listening.mjs`, tham số `--listening-dir`) ghi cả hai loại vào `data/build/reading_passages.json`, bài đọc build với `kind:'reading'`, `scene_vi:null`, `speakers:[]`.

**`kaiwa_scripts`** (thêm 30/11/2026, ADR-0012, migration `20261201000001_kaiwa.sql`): `id` text PK (dạng `kaiwa-n5-konbini`, bằng `id` trong file nguồn); `level` text `check in ('N5','N4')`; `sort` int; `title`; `title_ja`; `title_ruby`; `scene_vi` text not null; `role_vi` text not null; `speakers` jsonb (đúng 2 phần tử `{id, name, name_vi}`, `id` là `p` hoặc `u`); `turns` jsonb (mảng lượt: lượt `p` là `{speaker, ja, ruby, vi}`; lượt `u` là `{speaker, options}` với đúng 3 `options` `{ja, ruby, vi, correct, feedback_vi}`); `published` bool not null default false; chỉ mục `(level, sort)`. RLS: `SELECT` cho `anon` và `authenticated` với điều kiện `published`; `revoke all` rồi cấp `select` cho `anon`, `authenticated` và toàn quyền cho `service_role`. Không RPC, không bảng người dùng (kaiwa không XP, tiến độ ở `localStorage`). Test `supabase/tests/kaiwa.sql`: dòng published thấy được, nháp không; `anon` và `authenticated` không ghi được. Nguồn `data/vi/kaiwa/<level>/<NN>-<slug>.json`; pipeline (`scripts/data/lib/kaiwa.mjs`, tham số `--kaiwa-dir`, mặc định `data/vi/kaiwa`) ghi `data/build/kaiwa_scripts.json`; `check.mjs` và `import.mjs` cập nhật theo.

**Dữ liệu trên thiết bị cho luyện nói** (ADR-0012, không phải bảng máy chủ): IndexedDB `nihongo` nâng `DB_VERSION` từ 1 lên 2 trong `src/lib/offline/db.ts`, thêm object store `recordings` (bước nâng cấp giữ `outbox` và `session`). Khóa `${userId}|${source}|${itemId}|${lineIndex}` (`source` là `noi` hoặc `kaiwa`); giá trị `{blob, mimeType, createdAt, durationMs}`; mỗi khóa giữ bản mới nhất, tổng tối đa 60 bản (vượt thì xóa bản cũ nhất), mỗi bản tối đa 20 giây. Dấu "đã luyện" và "đã hoàn thành" ở `localStorage` theo `userId`.

- Từ ví dụ của kanji suy ra bằng truy vấn trên `vocab_details` có chứa chữ đó (FR-14), không lưu riêng.
- `han_viet_main` null thì giao diện hiện "Đang bổ sung" (FR-14).

**`data_sources`**: `id`, `name`, `author`, `license`, `url`, `downloaded_on` date, `note`. Nguồn cho trang FR-29.

### 5.3 Bảng người dùng

Mọi bảng có `user_id uuid references auth.users on delete cascade` và bật RLS. Xóa một dòng `auth.users` kéo theo xóa hết dữ liệu (FR-05).

**`profiles`**

| Cột | Kiểu | Mô tả |
|---|---|---|
| `user_id` | uuid PK | |
| `level` | text, default `'N5'` | Cấp học |
| `knows_kana` | bool, default false | |
| `new_per_day` | int, check 5..30, default 10 | FR-08 |
| `review_limit` | int, check 50..500, default 100 | FR-08 |
| `exam_date` | date null | FR-07 |
| `onboarded_at` | timestamptz null | Null nghĩa là chưa xong màn Khởi đầu |
| `created_at` | timestamptz | |

- Tạo tự động bằng trigger khi có bản ghi mới trong `auth.users`.
- Policy SELECT và UPDATE: `USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())`.
- Người dùng cập nhật cài đặt trực tiếp qua bảng này (supabase-js). Các `check` ở cột bảo đảm khoảng giá trị ở mức CSDL.

**`card_states`**: `user_id`, `card_id` FK `cards`, `due`, `stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `learning_steps`, `reps`, `lapses`, `state` smallint, `last_review` timestamptz. PK (`user_id`, `card_id`). Index (`user_id`, `due`). Các cột khớp với đối tượng thẻ của `ts-fsrs`.

**`review_logs`**

| Cột | Kiểu | Mô tả |
|---|---|---|
| `user_id`, `review_id` | uuid | PK (`user_id`, `review_id`). `review_id` do thiết bị tạo |
| `card_id` | text | |
| `rating` | smallint, check 1..4 | Lại, Khó, Được, Dễ |
| `reviewed_at` | timestamptz | UTC |
| `study_date` | date | Ngày học tính trên thiết bị lúc chấm (FR-09) |
| `session_id` | uuid | Đo thời gian phiên |
| `is_new` | bool | Lượt đầu tiên của thẻ |
| `state_before`, `state_after` | jsonb | Trạng thái FSRS trước và sau |
| `received_at` | timestamptz, default `now()` | Lúc máy chủ nhận |

Index (`user_id`, `study_date`).

**`quiz_attempts`**: `user_id`, `quiz_id` uuid, `study_date`, `correct` smallint check 0..10, `finished_at`. PK (`user_id`, `quiz_id`).

**`reading_attempts`** (thêm 29/11/2026, ADR-0010): `user_id` uuid FK `auth.users` on delete cascade; `passage_id` text FK `reading_passages` on delete cascade; `study_date` date; `answers` smallint[] not null; `correct` smallint; `total` smallint; `finished_at` timestamptz default `now()`. PK (`user_id`, `passage_id`, `study_date`): mỗi bài tối đa một lượt tính điểm mỗi ngày học. RLS: chỉ SELECT dòng của mình; không ghi trực tiếp.

**`daily_bonus`**: `user_id`, `study_date`. PK (`user_id`, `study_date`). Mốc +5 XP đã nhận (FR-23).

### 5.4 Quyền ghi

- `card_states`, `review_logs`, `quiz_attempts`, `reading_attempts`, `daily_bonus`: chỉ có policy SELECT theo `user_id = auth.uid()`. KHÔNG cấp INSERT/UPDATE/DELETE cho `authenticated` (dùng `revoke`). Mọi ghi đi qua RPC ở mục 6 (ADR-0003).
- `profiles`: người dùng đọc và sửa dòng của mình. Không có INSERT/DELETE từ trình duyệt (INSERT do trigger).

### 5.5 Ghi chú NFR-15 và số tính khi đọc

Các bảng ở mục 5.3 là toàn bộ dữ liệu người dùng (cộng email trong `auth.users`). XP, chuỗi ngày và tổng ngày học được TÍNH khi đọc, không lưu cột riêng, để tránh số lệch nhau:

- XP = số cặp (`card_id`, `study_date`) khác nhau trong `review_logs` (từ 25/12/2026, migration `20261225000001_xp_per_card_day.sql`; trước đó là số dòng; `xp_today` đếm `card_id` khác nhau của ngày) + tổng `correct` của `quiz_attempts` + tổng `correct` của `reading_attempts` (thêm 29/11/2026, ADR-0010) + 5 × số dòng `daily_bonus`. `get_dashboard` tính cả `xp_total` và `xp_today` theo công thức này (`xp_today` lọc theo `study_date`).
- Bài đọc không tính vào tổng ngày học và chuỗi: hai số này chỉ lấy từ `review_logs` (giống trắc nghiệm).
- Tổng ngày học = số `study_date` khác nhau trong `review_logs`.
- Chuỗi tính theo FR-22 từ các `study_date` khác nhau.

## 6. API

### 6.1 Đọc trực tiếp

Đọc nội dung (`cards` và bảng chi tiết), `profiles`, `card_states` bằng supabase-js từ trình duyệt. RLS bảo vệ.

### 6.2 RPC Postgres

RPC (remote procedure call) ở đây là hàm Postgres do client gọi qua supabase-js: `supabase.rpc('ten_ham', {...})`.

Quy tắc chung cho mọi RPC:

- `SECURITY DEFINER`, `set search_path = ''` (viết tên bảng đầy đủ schema, ví dụ `public.review_logs`).
- Đầu hàm: từ chối nếu `auth.uid()` là null.
- `revoke execute ... from public, anon`; chỉ `grant execute ... to authenticated`.
- `user_id` luôn lấy từ `auth.uid()`, không nhận từ tham số.

**`submit_reviews(p_reviews jsonb) returns table(review_id uuid, status text)`**

- Lô tối đa 200 lượt. `status` là `'accepted'`, `'duplicate'` hoặc `'rejected'`.
- Với từng lượt:
  1. Từ chối (`rejected`) nếu thẻ không tồn tại hoặc không còn xuất bản (migration 20261214000001), hoặc `study_date` lệch quá 2 ngày so với ngày UTC của `reviewed_at` (kiểm tra hợp lý). `reviewed_at` ở tương lai được kẹp về `now()` (migration 20261207000001).
  2. Insert vào `review_logs` với `ON CONFLICT (user_id, review_id) DO NOTHING`. Nếu trùng thì `duplicate` và không làm gì thêm (NFR-19).
  3. Nếu ghi mới: upsert `card_states`, chỉ khi `reviewed_at` mới hơn `last_review` hiện có (FR-27, lượt mới hơn thắng).
  - `is_new` do máy chủ suy ra, bỏ qua giá trị client gửi: lượt là "mới" khi trước nó chưa có dòng `card_states` cho thẻ đó. Trong một lô, xử lý các lượt theo `reviewed_at` tăng dần để suy đúng.
- Sau cả lô, với mỗi `study_date` bị ảnh hưởng: nếu số lượt `is_new` trong ngày đó ≥ `profiles.new_per_day` hiện tại thì insert `daily_bonus` `on conflict do nothing`.
- Toàn bộ trong một transaction.

**`get_today_queue(p_study_date date, p_day_end timestamptz) returns jsonb`**

- `due`: thẻ có `due < p_day_end`, sắp `due` tăng dần (quá hạn lâu nhất trước), giới hạn `review_limit`, kèm nội dung thẻ và trạng thái.
- `new_done_today`: số lượt `is_new` trong `p_study_date`.
- `new_candidates`: tối đa `new_per_day` thẻ chưa học cho mỗi loại: kana (nếu chưa biết kana); kanji, vocab và grammar theo `level` và `sort_order`, chỉ thẻ `published`.
- `card_payload` (hàm dựng nội dung thẻ cho `due` và `new_candidates`) có thêm loại `grammar` (28/11/2026, ADR-0009): trả `details` lấy từ `grammar_details` (tiêu đề, mẫu câu, nghĩa, một ví dụ, và kho `exercises`). Client chọn ngẫu nhiên một bài tập mỗi lần ôn; việc chọn không đổi dữ liệu máy chủ.
- Thứ tự thẻ mới theo FR-13 (sửa 19/11/2026, thêm ngữ pháp 28/11/2026) làm ở client trong `queue.ts` (hàm thuần, test được). Chưa biết kana: giai đoạn đầu chỉ lấy hiragana cơ bản (46 thẻ) cho đến khi học hết; sau đó lặp vòng 1 kana : 1 kanji : 2 từ vựng : 1 ngữ pháp. Đã biết kana: 1 kanji : 2 từ vựng : 1 ngữ pháp. Loại nào hết thì bỏ qua và lấy các loại còn lại. Ngữ pháp theo `level` của người học và `sort`. Client nhận ra giai đoạn đầu qua `details.script = 'hira'` và `details.grp = 'basic'` của thẻ kana đầu tiên trong `new_candidates` (cột có sẵn trong `kana_details`, `card_payload` đã trả về). Client cũng cắt số thẻ mới còn lại = `new_per_day` − `new_done_today`.
- `p_study_date` và `p_day_end` do client tính theo giờ thiết bị (FR-09). Máy chủ không biết múi giờ người dùng.

**`get_dashboard(p_study_date date, p_day_end timestamptz) returns jsonb`** (chữ ký mới 19/11/2026)

Trả: `due_count`, `new_done_today`, `new_per_day`, `review_limit`, `studied_today`, `streak`, `total_days`, `xp_total`, `xp_today`, `median_seconds_7d`, `exam_date`.

- `due_count`: số thẻ có `due < p_day_end`, không cắt theo `review_limit` (client tự so với `review_limit` khi cần).
- `studied_today`: hôm nay (`p_study_date`) đã có ít nhất một lượt ôn.
- `median_seconds_7d`: trung vị chênh lệch `reviewed_at` giữa hai lượt liên tiếp trong cùng `session_id`, trên 7 ngày học gần nhất. Bỏ các khoảng > 300 giây. Null khi có ít hơn 10 khoảng; khi đó client dùng 20 giây (FR-21).
- Chuỗi và tổng ngày tính từ `study_date` khác nhau của `review_logs` theo FR-22: hôm nay chưa học nhưng hôm qua có học thì chuỗi giữ. Chỉ ngày có lượt ôn mới tính; trắc nghiệm không tính vào chuỗi.

**`submit_quiz(p_quiz_id uuid, p_study_date date, p_correct int) returns text`**

Trả `'accepted'` hoặc `'duplicate'`. `p_correct` trong khoảng 0..10. `p_study_date` lệch không quá 2 ngày so với ngày UTC hiện tại, ngoài khoảng đó bị từ chối. Idempotent theo (`user_id`, `quiz_id`). Không chạm `card_states` hay `review_logs` (FR-20). Trắc nghiệm cần mạng ở MVP: khi offline, màn trắc nghiệm hiện thông báo FR-26 và không mở bài mới.

**`submit_reading(p_passage_id text, p_study_date date, p_answers int[]) returns jsonb`** (thêm 29/11/2026, ADR-0010)

Trả `{status, correct, total}` với `status` là `'accepted'` hoặc `'duplicate'`.

- `auth.uid()` null: lỗi `28000`. Tham số null: `22023`. `p_study_date` lệch quá 2 ngày so với ngày UTC hiện tại: `22023` (như `submit_quiz`).
- Bài phải tồn tại và `published`, nếu không: `P0002`.
- `array_length(p_answers)` phải bằng `jsonb_array_length(questions)` và mỗi phần tử trong 0..3, nếu không: `22023`.
- Chấm ở máy chủ: so từng phần tử với `questions[i].answer`. Insert `reading_attempts` với `on conflict (user_id, passage_id, study_date) do nothing`. Trùng thì `duplicate` và trả điểm đã lưu của lượt đầu.
- Không chạm `card_states` hay `review_logs`. Cần mạng; client hiện kết quả chấm ở máy trước rồi gọi RPC nền, lỗi thì hiện nút thử lại, không có outbox (ADR-0010).
- Chạy cho cả bài đọc và bài nghe (`kind`) vì chấm theo `id` (ADR-0011); không thêm RPC cho bài nghe.
- `revoke execute ... from public, anon`; `grant execute ... to authenticated`.

`get_dashboard` đổi hai biểu thức XP như mục 5.5; các phần khác giữ nguyên.

### 6.3 Route Handler (chạy trên Vercel)

**`GET /auth/confirm`** và **`POST /auth/confirm`**: xác nhận email và đặt lại mật khẩu. Liên kết trong email (`token_hash` + `type`) chỉ chuyển hướng 303 tới trang trung gian `/xac-nhan-email`, không verify (trình quét link trong hộp thư có thể mở trước và tiêu token dùng một lần). Nút trên trang đó gửi `POST /auth/confirm` (kiểm Origin cùng nguồn) và `verifyOtp` chạy ở đây, rồi chuyển hướng 303. Nhánh `code` (PKCE/OAuth) vẫn xử lý ở GET.

**`POST /api/account/delete`** (ADR-0006)

- Body: mật khẩu.
- Lấy người dùng từ phiên cookie.
- Xác minh lại mật khẩu bằng `signInWithPassword` (client anon, chịu giới hạn tần suất của Supabase Auth).
- Gọi `auth.admin.deleteUser(uid)` bằng service role. Khóa ngoại `on delete cascade` xóa hết dữ liệu (FR-05).
- Client sau đó xóa IndexedDB và Cache Storage, rồi đăng xuất.

### 6.4 Ánh xạ FR sang bảng, RPC, route

| FR | Thực hiện bằng |
|---|---|
| FR-01, FR-02, FR-04 | Supabase Auth; `GET /auth/confirm` |
| FR-03 | `signOut` + xóa dữ liệu cục bộ (FR-30) |
| FR-05 | `POST /api/account/delete`; cascade từ `auth.users` |
| FR-06, FR-07, FR-08 | Bảng `profiles` (cập nhật trực tiếp) |
| FR-09 | `study-day.ts`; cột `study_date`; tham số của RPC |
| FR-10, FR-11 | `cards`, `kana_details`; `profiles.knows_kana`; `get_today_queue` |
| FR-12 | `vocab_details` |
| FR-13 | `get_today_queue` + `queue.ts` (vòng thẻ mới gồm cả ngữ pháp) |
| FR-14 | `kanji_details` + truy vấn `vocab_details` |
| FR-15 | `fsrs.ts` (`ts-fsrs`); `card_states` |
| FR-16 | `get_today_queue` |
| FR-17 | `review_logs`; `submit_reviews` |
| FR-18 | Client (màn phiên ôn) |
| FR-19, FR-20 | `quiz.ts`; `submit_quiz` |
| FR-21 | `get_dashboard`; `estimate.ts` |
| FR-22 | `get_dashboard`; `streak.ts` |
| FR-23 | `xp.ts`; `daily_bonus`; `submit_reviews`; `submit_quiz`; `submit_reading` |
| FR-24 | `profiles.exam_date` |
| FR-25 | Manifest, Serwist, HTTPS của Vercel |
| FR-26, FR-27, FR-28 | `src/lib/offline/`; `submit_reviews` |
| FR-29 | `data_sources`; trang `/nguon-du-lieu` |
| FR-30 | `src/lib/offline/` (gắn `user_id`, xóa khi đăng xuất) |
| FR-31 | `grammar_details`; trang `/ngu-phap`, `/ngu-phap/[id]` |
| FR-32 | `grammar_details.exercises`; client (không ghi `card_states`, `review_logs`) |
| FR-33 | `cards` (`kind='grammar'`) + `card_payload`, `get_today_queue`, `queue.ts` |
| FR-34 | `cards.published` (nháp chỉ import lên dev) |
| FR-35 | `data/LICENSE.md`, `data_sources` (trang FR-29) |
| FR-36 | `reading_passages`, `reading_attempts` (`myReadingResults`); trang `/doc` |
| FR-37 | `reading_passages`; trang `/doc/[id]`; `src/lib/speech/`; `localStorage` (furigana, bản dịch) |
| FR-38 | `reading_passages.questions`; client chấm ngay (không ghi `card_states`, `review_logs`) |
| FR-39 | `reading_attempts`; `submit_reading`; `get_dashboard` (XP) |
| FR-40 | `data/vi/reading/`, `data/vi/listening/`; `scripts/data/lib/reading.mjs`, `scripts/data/lib/listening.mjs` (validator); `reading_passages.published` (nháp chỉ import lên dev); `data/LICENSE.md`, `data_sources` |
| FR-41 | `reading_passages` (`kind = 'listening'`), `reading_attempts` (`myReadingResults`); trang `/nghe`; `listReading(level, kind)` |
| FR-42 | `reading_passages` (`scene_vi`, `speakers`); trang `/nghe/[id]`; `src/lib/speech/` (`speak` có `pitch`, `rate`; `speakSequence`; `stopSpeaking`); `localStorage` (tốc độ, hiện lời thoại, furigana, bản dịch) |
| FR-43 | `reading_passages.questions`; client chấm ngay; `reading_attempts`; `submit_reading`; `get_dashboard` (XP) |
| FR-44 | `src/lib/speech/` (trạng thái giọng `ja`); trang `/nghe/[id]` |
| FR-45 | `reading_passages` (`kind = 'listening'`); `kaiwa_scripts` (liên kết); trang `/noi`; `localStorage` (số câu đã luyện) |
| FR-46 | `reading_passages`; trang `/noi/[id]`; `src/lib/speech/`; `src/lib/recording/`; `localStorage` (tốc độ, furigana, bản dịch, câu đã luyện) |
| FR-47 | `src/lib/recording/` (`canRecord`, `startRecording`); IndexedDB `nihongo` store `recordings` (`DB_VERSION` 2); `clearLocalData()` (đăng xuất, xóa tài khoản); mục Cài đặt "Xóa mọi bản ghi âm" |
| FR-48 | `kaiwa_scripts`; trang `/kaiwa`, `/kaiwa/[id]`; `src/lib/speech/`; `src/lib/recording/`; `localStorage` (đã hoàn thành theo `userId`) |
| FR-49 | `data/vi/kaiwa/`; `scripts/data/lib/kaiwa.mjs` (validator); `kaiwa_scripts.published` (nháp chỉ import lên dev); `data/LICENSE.md`, `data_sources` |

## 7. Luồng chính

### 7.1 Phiên ôn

```mermaid
sequenceDiagram
    participant U as Người học
    participant C as Client (Next.js)
    participant DB as IndexedDB
    participant S as Supabase RPC

    U->>C: Bấm "Ôn hôm nay"
    C->>C: Tính study_date và day_end theo giờ thiết bị
    C->>S: get_today_queue(study_date, day_end)
    S-->>C: due, new_done_today, new_candidates
    C->>C: queue.ts xen kẽ thẻ mới, sắp hàng đợi
    C->>DB: Lưu hàng đợi (gắn user_id, study_date)
    loop Mỗi thẻ
        U->>C: Lật thẻ, chấm 1 đến 4
        C->>C: ts-fsrs tính trạng thái mới (không chờ mạng)
        C->>DB: Ghi lượt ôn vào outbox (review_id = crypto.randomUUID())
        C-->>U: Hiện thẻ kế tiếp (NFR-03, 200 ms)
    end
    C->>S: submit_reviews(lô lượt ôn trong outbox)
    S-->>C: accepted, duplicate hoặc rejected cho từng lượt
    C->>DB: Xóa khỏi outbox các lượt đã xử lý
```

- Outbox gửi theo lô (tối đa 200 lượt mỗi lần), không cần đợi hết phiên: gửi định kỳ khi có lượt chưa gửi và có mạng.
- Lượt `rejected` bị xóa khỏi outbox và ghi lỗi ra Sentry (không kèm nội dung thẻ). Lượt `duplicate` coi như đã gửi xong.
- Hàng đợi lưu trong IndexedDB gắn `user_id` và `study_date`. Mở lại app cùng tài khoản và cùng ngày học thì tiếp tục phiên (FR-28).

### 7.2 Mất mạng và gửi lại

```mermaid
sequenceDiagram
    participant U as Người học
    participant C as Client
    participant DB as IndexedDB
    participant S as Supabase RPC

    Note over C: Phát hiện offline: navigator.onLine là false, hoặc yêu cầu quá 10 giây (FR-26)
    C-->>U: Hiện thông báo mất mạng
    U->>C: Tiếp tục chấm thẻ
    C->>DB: Ghi lượt ôn vào outbox
    Note over C: Mạng trở lại
    C-->>U: Ẩn thông báo
    loop Thử lại, chờ 1s, 2s, 4s ... tối đa 60s
        C->>DB: Lấy lượt có user_id khớp phiên hiện tại (FR-30)
        C->>S: submit_reviews(lô)
        alt Thành công
            S-->>C: Kết quả từng lượt
            C->>DB: Xóa khỏi outbox
        else Lỗi mạng
            C->>C: Tăng khoảng chờ
        end
    end
```

Outbox thử gửi khi:

- có sự kiện `online`;
- người dùng mở app;
- bộ hẹn giờ đến hạn (khoảng chờ tăng dần).

Không dựa vào Background Sync vì Safari iOS không hỗ trợ (ADR-0004). Outbox chỉ gửi bản ghi có `user_id` khớp phiên hiện tại. Bản ghi của tài khoản khác nằm yên cho đến khi đúng tài khoản đăng nhập lại, hoặc bị xóa khi đăng xuất (7.3).

### 7.3 Đăng xuất và xóa tài khoản

```mermaid
sequenceDiagram
    participant U as Người học
    participant C as Client
    participant DB as IndexedDB và Cache Storage
    participant S as Supabase
    participant RH as Route Handler

    U->>C: Chọn đăng xuất
    alt Còn lượt chưa gửi
        C-->>U: Cảnh báo
        opt Có mạng
            C->>S: submit_reviews (gửi nốt)
        end
    end
    C->>S: signOut
    C->>DB: Xóa IndexedDB và Cache Storage (FR-30)
    C-->>U: Về trang đăng nhập

    U->>C: Chọn xóa tài khoản, nhập mật khẩu
    C->>RH: POST /api/account/delete (mật khẩu)
    RH->>S: signInWithPassword (xác minh lại mật khẩu)
    S-->>RH: Hợp lệ
    RH->>S: auth.admin.deleteUser(uid) bằng service role
    S-->>RH: Xóa xong (cascade xóa mọi dữ liệu)
    RH-->>C: 200
    C->>DB: Xóa IndexedDB và Cache Storage
    C-->>U: Thông báo đã xóa
```

- Bản ghi âm luyện nói (store `recordings`, ADR-0012) nằm trong cùng DB `nihongo` nên `clearLocalData()` xóa hẳn DB là xóa luôn bản ghi khi đăng xuất và xóa tài khoản; không cần đường xóa riêng.
- Đăng xuất khi offline mà vẫn còn lượt chưa gửi: sau cảnh báo, nếu người dùng vẫn đăng xuất thì xóa dữ liệu cục bộ, chấp nhận mất lượt chưa gửi (FR-30, ưu tiên riêng tư máy dùng chung).
- Mật khẩu sai: Route Handler trả lỗi, không xóa gì (UC-06 3b). Lỗi xóa giữa chừng: trả lỗi, không báo "đã xóa" (UC-06 4a).

### 7.4 Đăng ký và xác nhận email

```mermaid
sequenceDiagram
    participant U as Người học
    participant C as Client
    participant S as Supabase Auth
    participant M as Hộp thư
    participant RH as /auth/confirm

    U->>C: Nhập email, mật khẩu (tối thiểu 8 ký tự)
    C->>S: signUp
    S->>M: Gửi email xác nhận (liên kết hết hạn sau 1 giờ)
    C-->>U: "Hãy kiểm tra hộp thư" (cùng thông báo dù email đã tồn tại, FR-01)
    U->>M: Bấm liên kết
    M->>RH: GET /auth/confirm?token_hash=...&type=...
    RH-->>U: 303 tới trang trung gian /xac-nhan-email (chưa verify)
    U->>RH: Bấm nút: POST /auth/confirm
    RH->>S: verifyOtp(token_hash, type)
    S-->>RH: Phiên đăng nhập
    RH-->>U: Chuyển hướng tới màn Khởi đầu (S-05)
```

Luồng đặt lại mật khẩu dùng cùng route `/auth/confirm` với `type` khác, rồi chuyển tới bước 2 của S-03.

## 8. Offline và PWA

- **Serwist** precache vỏ ứng dụng (HTML/JS/CSS/font/biểu tượng) và các trang công khai. Service worker là file `src/sw.ts`, bundle bằng route `src/app/serwist/[path]/route.ts` và phục vụ tại `/serwist/sw.js`. Không dùng `defaultCache` của Serwist; runtime cache chỉ cho tài nguyên tĩnh cùng origin.
- Service worker KHÔNG cache phản hồi API/Supabase hay dữ liệu cá nhân. Dữ liệu cá nhân chỉ nằm ở IndexedDB. Vì vậy đăng xuất xóa IndexedDB là đủ; vẫn xóa Cache Storage khi đăng xuất cho chắc (FR-30).
- Manifest, biểu tượng và HTTPS (Vercel) đáp ứng FR-25.
- Safari iOS không có nút cài tự động: hướng dẫn "Thêm vào màn hình chính" nằm trong Cài đặt (FR-25).
- MVP không ôn offline hoàn toàn (SRS mục 8): chỉ ôn tiếp phiên đã tải và gửi lại sau.

## 9. Tính thời gian (FR-09)

- `study-day.ts` dùng giờ địa phương của thiết bị, ranh giới 4:00. Ví dụ: 02:00 ngày 19 thì `study_date` là ngày 18.
- `day_end` là 4:00 sáng hôm sau (theo giờ thiết bị) của ngày học hiện tại, đổi sang UTC để gửi lên máy chủ.
- Máy chủ lưu `reviewed_at` (UTC) và `study_date` do client gửi. Không tính lại dữ liệu quá khứ khi đổi múi giờ.
- Hàm nhận thời điểm và múi giờ làm tham số (không đọc `Date.now()` bên trong) để unit test được các trường hợp biên: 03:59, 04:00, đổi giờ mùa hè, đổi múi giờ.

## 10. FSRS (ADR-0002)

- Dùng `ts-fsrs` 6.0.0 (ghim chính xác) qua API `DefaultScheduler({ version: "FSRS-6" })` với tham số mặc định của FSRS-6. Không dùng FSRS-7 (mặc định của ts-fsrs 6) vì cần thêm trường `stabilityFast`. `fsrs.ts` ánh xạ trường camelCase của thư viện sang cột `card_states`; `elapsed_days` tự tính (số ngày nguyên từ `last_review`) vì thư viện không còn trả. `grade` là hàm async nhưng không gọi mạng. Đổi phiên bản là một thay đổi có chủ ý, vì kết quả lên lịch có thể đổi.
- Client tính trạng thái mới bằng `fsrs.ts` ngay khi chấm. Máy chủ lưu và tin trạng thái client gửi.
- Chấp nhận rủi ro: người dùng sửa được lịch của chính mình. Không ảnh hưởng người khác, không có bảng xếp hạng.

## 11. Pipeline dữ liệu (ADR-0005)

```mermaid
flowchart LR
    A["Tải KANJIDIC2, JMdict, danh sách tanos N5/N4 (qua mirror)"] --> B["data/raw/ (ignore)"]
    B --> C["scripts/data/: lọc N5-N4"]
    V["data/vi/vocab.csv, data/vi/kanji.csv"] --> C
    C --> D["data/build/*.json (commit)"]
    D --> E["Script import: upsert vào Supabase bằng service role"]
```

1. Tải KANJIDIC2 và JMdict (EDRDG) và danh sách tanos N5/N4 vào `data/raw/` (ignore). Danh sách tanos lấy qua repo mirror, ghi rõ nguồn thứ cấp.
2. `scripts/data/` lọc N5–N4 và ghép nghĩa tiếng Việt từ `data/vi/vocab.csv`, `data/vi/kanji.csv`. Cột: `card_id`, `meaning_vi`, ghi chú, người biên soạn.
3. Xuất `data/build/*.json` (commit, giấy phép CC BY-SA). `data/LICENSE.md` ghi nguồn.
4. Script import upsert vào Supabase bằng service role, chạy tay trên máy của chủ dự án.

Ghi chú:

- Nghĩa tiếng Việt biên soạn dần theo sprint. Thẻ chưa có nghĩa thì `published = false` và chưa vào hàng đợi thẻ mới.
- Độ phủ âm Hán Việt (`r_type="vietnam"`): Đo ngày 18/11/2026 (KANJIDIC2 database_version 2026-322; danh sách tanos qua mirror Bluskyo/JLPT_Vocabulary commit d29a678): N5 79/79 và N4 166/166 kanji có âm Hán Việt (100%); 75 chữ có từ 2 âm trở lên. KANJIDIC2 xếp các âm theo bảng chữ cái, không theo mức phổ biến (山: San, Sơn; 国: Quốc, Cuốc), và lưu dạng chữ hoa đầu, nhiều âm chưa chuẩn hóa NFC. Pipeline phải chuẩn hóa NFC mọi chuỗi Hán Việt; `han_viet_main` chọn tay trong `data/vi/kanji.csv` (cột `han_viet_main`; 75 kanji nhiều âm đã được duyệt 18/11/2026), kanji chỉ có một âm thì lấy âm đó, kanji nhiều âm chưa chọn thì `published = false`; hiển thị viết HOA ở giao diện, lưu dạng gốc đã NFC. Kanji thiếu thì bổ sung tay, `han_viet_source = 'manual'`.
- Bản gốc không commit; dữ liệu dẫn xuất giữ CC BY-SA, tách khỏi giấy phép MIT của mã nguồn.

### 11.1 Nhập `data_sources`

Script import cũng upsert `data_sources` (tên, tác giả, giấy phép, url, ngày tải) từ `data/LICENSE.md` hoặc một file cấu hình trong `scripts/data/`. Trang `/nguon-du-lieu` chỉ đọc bảng này, nên không có nguồn nào hiện trên trang mà không có trong dữ liệu (FR-29, NFR-23).

## 12. Bảo mật

Bảng kiểm, ánh xạ NFR-12, 13, 14, 24, 25:

| Hạng mục | Cách làm | NFR |
|---|---|---|
| RLS mọi bảng | Bảng người dùng: theo `user_id = auth.uid()`. Bảng nội dung: chỉ SELECT | NFR-12 |
| RPC | `SECURITY DEFINER`, `search_path = ''`, từ chối khi `auth.uid()` null, chỉ `authenticated` được gọi | NFR-12, NFR-19 |
| Ghi trực tiếp | `revoke` INSERT/UPDATE/DELETE trên `card_states`, `review_logs`, `quiz_attempts`, `reading_attempts`, `daily_bonus` | NFR-12 |
| Service role | Chỉ ở máy chủ (Route Handler, script dữ liệu). CI quét gói build | NFR-13 |
| Mật khẩu | Do Supabase Auth quản lý, ứng dụng không lưu hay ghi log | NFR-14 |
| Rate limit | Giới hạn của Supabase Auth cho đăng ký, đăng nhập, gửi lại email, quên mật khẩu, và cho `signInWithPassword` ở bước xóa tài khoản | NFR-24 |
| Sentry | `sendDefaultPii: false`; `beforeSend` xóa body và request data; không session replay; không gửi nội dung thẻ | NFR-25 |
| Cookie | Chỉ cookie đăng nhập; không cookie theo dõi | NFR-16 |

Giới hạn đã biết:

- Sau khi xóa tài khoản, JWT truy cập đã cấp còn hạn đến khi hết hạn (mặc định 1 giờ), nhưng không còn dữ liệu nào để đọc. Refresh token bị thu hồi.
- Bản sao lưu của Supabase còn giữ dữ liệu theo chu kỳ của nhà cung cấp (NFR-17).

Rủi ro đã chấp nhận:

- Client gửi `p_correct` sai để tự tăng XP. Chấp nhận vì không có bảng xếp hạng.

## 13. Email

SMTP mặc định của Supabase giới hạn rất thấp, chỉ đủ khi phát triển. Trước khi ra mắt phải cấu hình SMTP riêng (ví dụ Resend gói miễn phí). Đây là việc của giai đoạn 7. Mẫu email (xác nhận, đặt lại mật khẩu) viết bằng tiếng Việt.

## 14. Kiểm thử (NFR-21, NFR-22)

| Loại | Công cụ | Phạm vi |
|---|---|---|
| Unit | Vitest | `src/lib/domain/*`: lịch FSRS 4 mức, chuỗi ngày, XP, ranh giới 4:00, hàng đợi, trắc nghiệm, ước tính thời gian |
| Tích hợp RLS/RPC | Vitest chạy với `nihongo-dev`, hai tài khoản test | A không đọc/ghi được dữ liệu B; gửi trùng `review_id` chỉ một bản ghi; `user_id` giả mạo bị bỏ qua |
| E2E | Playwright Chromium | Đăng ký/đăng nhập, chọn cấp, phiên ôn, trắc nghiệm, mất mạng rồi gửi lại, xóa tài khoản. Mất mạng mô phỏng bằng `context.setOffline` |

CI (GitHub Actions) chạy cho mỗi lần push, mọi nhánh: lint, typecheck, unit test, build, quét khóa trong gói build. Test tích hợp và E2E chạy khi có secret của project dev (secret nằm trong GitHub Actions secrets, không trong repo).

## 15. Hiệu năng (NFR-01..03)

- Trang công khai render phía máy chủ.
- Màn học là client component (component chạy trong trình duyệt) để chạy được khi offline.
- Font tự host qua `next/font`. Chỉ nạp tập con cần thiết của Noto Sans JP và Klee One nếu khả thi. Cần đo kích thước và LCP thực tế trước khi chốt.
- NFR-03 (chấm thẻ ≤ 200 ms): không có lệnh gọi mạng trên đường chấm thẻ. Ghi IndexedDB chạy không đồng bộ, không chặn việc hiện thẻ kế tiếp.

## 16. Lộ trình học cho chủ dự án trước sprint 1

Thứ tự đề xuất, theo cái dự án thật sự dùng:

- React cơ bản: component, props, state, `useEffect`, danh sách và sự kiện.
- TypeScript cơ bản: kiểu, interface, kiểu union, generic ở mức đọc hiểu.
- Next.js App Router: cấu trúc thư mục `app/`, server component và client component (`"use client"`), layout, route group, Route Handler.
- `@supabase/ssr`: tạo client cho trình duyệt và máy chủ, middleware làm mới phiên, luồng `verifyOtp`.
- Làm một bài tập nhỏ end to end: đăng ký, đăng nhập, đọc một bảng có RLS.
- Đọc tài liệu chính thức của từng công cụ ở trên khi bắt tay vào làm.

## 17. Vấn đề mở

Đã chốt 18/11/2026 (SRS đã sửa theo): điểm 1, 2, 3, 4 cập nhật chữ trong SRS (NFR-12, FR-27, NFR-15, mục 1.3); điểm 5 dùng bộ dữ liệu mẫu chung `tests/fixtures/streak-xp.json` chạy cho cả unit test (`streak.ts`, `xp.ts`) và test tích hợp `get_dashboard`, `get_dashboard` là nguồn chính, client chỉ cộng tạm +1 XP cho lượt còn trong outbox; điểm 6 trắc nghiệm cần mạng ở MVP; điểm 9 máy chủ suy `is_new` (mục 6.2), `p_correct` vẫn là rủi ro chấp nhận. Giai đoạn 4 (18/11/2026) đã kiểm chứng: điểm 8 dùng `@serwist/turbopack`, build Turbopack sinh `sw.js`, service worker đăng ký và kích hoạt (E2E); điểm 11 ts-fsrs 6.0.0 dùng FSRS-6 (mục 10). Điểm 7 và 10 còn mở, cần project `nihongo-dev`.

Các điểm gốc:

1. **NFR-12 và bảng chỉ đọc.** NFR-12 viết "mọi bảng dữ liệu người dùng bật RLS với chính sách có cả `USING` và `WITH CHECK`". Ở thiết kế này chỉ `profiles` có cả hai. Bốn bảng còn lại chỉ có policy SELECT (không có WITH CHECK vì không cho ghi trực tiếp). Bảo vệ mạnh hơn, nhưng chữ của NFR-12 nên được chỉnh cho khớp.
2. **FR-27 và kiểm tra `study_date`.** Ban đầu SRS yêu cầu từ chối `reviewed_at` muộn quá 5 phút; nay máy chủ kẹp về `now()` (SRS v0.8). Thiết kế thêm kiểm tra `study_date` lệch quá 2 ngày so với ngày UTC của `reviewed_at`. Đây là bổ sung, không mâu thuẫn. Có thể thêm vào FR-27.
3. **NFR-15 và cột phụ.** Thiết kế có thêm `onboarded_at`, `created_at`, `received_at`, `state_before`/`state_after` và `quiz_attempts.correct`. Chúng thuộc nhóm cài đặt, log ôn và XP đã liệt kê, nhưng NFR-15 nên kể tên rõ hơn (ví dụ "kết quả trắc nghiệm").
4. **Định nghĩa "đến hạn".** SRS mục 1.3 định nghĩa đến hạn là `due` ≤ hiện tại. Hàng đợi (FR-16) dùng `due < day_end` (cuối ngày học). Hai điều này cùng đúng nhưng nên ghi rõ trong SRS: "đến hạn hôm nay" nghĩa là đến hạn trước cuối ngày học.
5. **Streak và XP có hai nơi tính.** `streak.ts` và `xp.ts` (client, unit test cho NFR-21, hiển thị tức thì khi offline) và `get_dashboard` (SQL, nguồn chính khi online). Hai nơi phải cho cùng kết quả. Cách chống lệch (ví dụ test chung bộ dữ liệu mẫu) chưa chốt.
6. **Trắc nghiệm khi offline.**

   > CẦN QUYẾT: Trắc nghiệm có chạy khi mất mạng không? SRS không nói. Hiện `submit_quiz` cần mạng. Phương án gợi ý: trắc nghiệm cần mạng ở MVP, hiển thị thông báo FR-26; hoặc thêm kết quả trắc nghiệm vào outbox.

7. **Mở app khi offline và phiên đăng nhập.** FR-28 yêu cầu mở lại app offline vẫn tiếp tục phiên. Nếu trang trong `(app)` phụ thuộc middleware làm mới phiên trên Vercel thì khi offline không có phản hồi. Cần kiểm chứng khi dựng khung rằng vỏ ứng dụng precache khởi động được và kiểm tra đăng nhập ở client dùng phiên cục bộ. Cần thử thật trước sprint có phiên ôn.
   Kết quả 18/11/2026 (bản build production, Chromium, `context.setOffline`): service worker kiểm soát trang, nhưng precache chỉ có biểu tượng và `/nguon-du-lieu`, không có `/`. Tải lại `/` khi offline lỗi `ERR_INTERNET_DISCONNECTED`; `/nguon-du-lieu` lỗi `ERR_ABORTED` do `SerwistProvider` mặc định `reloadOnOnline` gọi `location.reload()` chen ngang điều hướng.
   Đã sửa cùng ngày: precache `/` (trang tĩnh, không có `Set-Cookie` hay dữ liệu người dùng); route điều hướng `NetworkOnly` + `fallbacks` trả vỏ `/` khi offline; `reloadOnOnline={false}` và `cacheOnNavigation={false}` (không tự cache trang vừa xem, giữ ADR-0004). Test e2e "offline: mở lại vỏ ứng dụng…" đạt. **Vỏ ứng dụng: đạt.** Còn lại: khi `/` thành trang theo người dùng phải tách vỏ ra route tĩnh riêng; phần phiên đăng nhập offline chưa thử vì chưa có tài khoản đã xác nhận; chưa thử Safari iOS.
8. **Serwist và bundler của Next.js.** Chưa xác minh `@serwist/next` chạy với bundler mặc định của phiên bản Next.js sẽ dùng. Kiểm tra ở giai đoạn 4 (dựng repo) và ghi kết quả vào ADR-0004 nếu phải đổi cấu hình.
9. **Cờ `is_new` và `p_correct` do client gửi.** Máy chủ không kiểm tra được thẻ có thật sự mới. Cùng loại rủi ro với XP, chấp nhận (mục 12). Nếu muốn chặt hơn, RPC có thể suy `is_new` từ việc `card_states` chưa có dòng cho thẻ đó.
10. **Hành vi đăng ký email trùng (FR-01).** Việc Supabase Auth trả cùng phản hồi cho email đã tồn tại phụ thuộc cấu hình project. Cần kiểm tra thực tế trên `nihongo-dev` khi dựng màn đăng ký.
   Kết quả 18/11/2026: `nihongo-dev` (vùng Singapore) bật xác nhận email (`mailer_autoconfirm: false`), chỉ bật nhà cung cấp email. Đăng ký thử bằng địa chỉ `@example.com` bị từ chối `email_address_invalid` nên chưa đo được phản hồi email trùng. SMTP mặc định của Supabase chỉ gửi tới địa chỉ thành viên tổ chức và giới hạn số thư mỗi giờ, nên trước khi có người dùng thật cần SMTP riêng. **Chưa kết luận.**
11. **Tham số `ts-fsrs` và tên cột.** Cột `learning_steps` khớp phiên bản `ts-fsrs` có trường này. Khi ghim phiên bản phải đối chiếu tên trường của đối tượng thẻ với cột `card_states`.
12. **Lược đồ dữ liệu cho ngữ pháp và bài đọc (thêm 19/11/2026).** Giai đoạn D–F (`docs/00-plan.md` mục "Mở rộng phạm vi") cần bảng/nguồn nội dung cho điểm ngữ pháp, bài tập, đoạn đọc, kịch bản nghe, và loại thẻ mới trong `card_states`/log ôn (hiện thiết kế cho kana, kanji, từ vựng). Chưa thiết kế. Cần quyết định trước giai đoạn D: nội dung nằm trong CSDL hay file tĩnh trong repo, và cách ghi trạng thái "nháp/đã duyệt".
    - **Đã quyết cho ngữ pháp (giai đoạn D) 28/11/2026, ADR-0009:** nguồn là file JSON tự soạn trong `data/vi/grammar/`, lưu bảng `grammar_details` (mục 5.2), một thẻ FSRS cho mỗi điểm (`cards.kind = 'grammar'`), trạng thái `nhap`/`duyet` như vocab/kanji. 
    - **Đã quyết cho bài đọc (giai đoạn E) 29/11/2026, ADR-0010:** nguồn là file JSON tự soạn trong `data/vi/reading/`, lưu bảng `reading_passages` (mục 5.2) và kết quả ở `reading_attempts` (mục 5.3); không phải thẻ FSRS; chấm ở máy chủ bằng `submit_reading` (mục 6.2). **Đã quyết cho bài nghe (giai đoạn F) 30/11/2026, ADR-0011:** bài nghe là dòng của `reading_passages` với `kind = 'listening'` (mục 5.2), dùng chung `reading_attempts` và `submit_reading`; phát bằng `speakSequence` với cao độ theo người nói; không thu âm, không AI. **Đã quyết cho nói/kaiwa (giai đoạn G) 30/11/2026, ADR-0012:** shadowing dùng lại bài nghe; ghi âm chỉ lưu IndexedDB (store `recordings`), không tải lên; kaiwa là bảng riêng `kaiwa_scripts` chỉ đọc, không XP, không lưu tiến độ máy chủ.
13. **Giọng `ja-JP` trên các nền tảng (thêm 19/11/2026).** ADR-0008 dựa vào giọng `ja-JP` có sẵn của hệ điều hành. Chưa kiểm giọng này có sẵn và chất lượng chấp nhận được trên Windows, Android, iOS (Safari), kể cả hành vi phát âm cần thao tác bấm và danh sách giọng nạp chậm. Cần thử trên máy thật trước giai đoạn C.
    - Kết quả 23/11/2026: giai đoạn C đã triển khai (`src/lib/speech/`, `src/ui/SpeakButton.tsx`), có xử lý giọng nạp chậm (chờ `voiceschanged` tối đa 1,5 giây) và giọng không cục bộ (xem ADR-0008, mục "Cập nhật 23/11/2026"). Việc kiểm giọng trên Windows, Android, iOS (Safari) bằng máy thật vẫn còn mở; e2e chỉ dùng `speechSynthesis` giả.
