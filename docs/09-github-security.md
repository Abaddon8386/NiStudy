# Bật bảo mật trên GitHub (checklist)

Các bước bấm trong Settings của repo `Abaddon8386/NiStudy` (chủ repo tự làm). Đường dẫn gốc: repo, tab **Settings**. Giao diện GitHub có thể đổi tên mục; nếu không thấy thì tìm trong **Settings > Advanced Security**.

## 1. Private vulnerability reporting

- Bấm: Settings > Advanced Security > "Private vulnerability reporting" > **Enable**.
- Vì sao: `SECURITY.md` hướng dẫn người báo lỗi dùng "Report a vulnerability"; nút chỉ hiện khi bật.
- Kiểm: mở tab Security (hoặc trang Advisories) khi chưa đăng nhập hoặc bằng tài khoản khác, thấy nút **Report a vulnerability**.

## 2. Dependency graph

- Bấm: Settings > Advanced Security > Dependency graph > **Enable** (repo public thường đã bật sẵn).
- Vì sao: là nền cho Dependabot alerts.
- Kiểm: tab Insights > Dependency graph liệt kê gói từ `pnpm-lock.yaml`.

## 3. Dependabot alerts

- Bấm: Settings > Advanced Security > Dependabot alerts > **Enable**. (Tài liệu GitHub còn nêu cách bật mặc định cho mọi repo ở Settings tài khoản > Advanced Security.)
- Vì sao: báo khi một gói đang dùng có lỗ hổng đã công bố.
- Kiểm: mục Dependabot alerts hiện "Enabled"; tab Security > Dependabot có trang danh sách.

## 4. Dependabot security updates

- Bấm: Settings > Advanced Security > Dependabot security updates > **Enable** (bật alerts trước).
- Vì sao: tự mở PR nâng gói có lỗ hổng. `.github/dependabot.yml` đặt `open-pull-requests-limit: 0` cho npm nên không có PR nâng phiên bản thường lệ, chỉ có PR bảo mật (giới hạn riêng, không bị limit 0 chặn).
- Kiểm: mục hiện "Enabled".

## 5. Secret scanning và Push protection

- Bấm: Settings > Advanced Security > Secret Protection (nếu cần bấm **Enable**) > Secret scanning **Enable**, rồi **Push protection** **Enable**.
- Vì sao: repo public; chặn đẩy nhầm khóa (Supabase service role, token) lên GitHub.
- Kiểm: cả hai hiện "Enabled"; thử đẩy một chuỗi khóa mẫu của nhà cung cấp trên nhánh thử sẽ bị chặn (không dùng khóa thật).

## 6. Code scanning (CodeQL, default setup)

- Bấm: Settings > Advanced Security > "CodeQL analysis" > **Set up** > **Default** > **Enable CodeQL**.
- Vì sao: tìm lỗi bảo mật trong TypeScript/JavaScript và workflow. Tài liệu GitHub nêu code scanning có cho mọi repo public; chi phí xem trang giá của GitHub.
- Đánh đổi: chạy thêm một workflow khi push/PR và theo lịch; mỗi lần vài phút, chạy song song CI nên không kéo dài CI hiện có nhưng cộng thêm phút Actions (repo public không bị tính). Cảnh báo giả có thể xuất hiện, cần xem và đóng.
- Kiểm: tab Actions có workflow "CodeQL"; tab Security > Code scanning có kết quả.

## 7. Ruleset cho `main` (không cản push thẳng)

- Bấm: Settings > Rules > **Rulesets** > **New ruleset** > **New branch ruleset**. Tên: `main-an-toan`; Enforcement: Active; Target branches > Add a target > Include default branch.
- Chỉ chọn các rule chặn xóa nhánh và chặn force-push (trong danh sách "Branch protections"). KHÔNG chọn "Require a pull request" hay "Require status checks", vì dự án push thẳng `main`.
- Vì sao: tránh lỡ tay xóa `main` hoặc ghi đè lịch sử.
- Kiểm: `git push --force origin main` bị từ chối (chỉ thử khi cần, trên nhánh thử thì tạo ruleset riêng); trang Rulesets hiện Active.
- Chưa kiểm tên chính xác của hai rule trên giao diện (trang tài liệu đã đọc không nêu); chọn rule có nghĩa tương ứng.

## 8. Actions: quyền mặc định

- Bấm: Settings > Actions > General > Workflow permissions: chọn **Read repository contents and packages permissions**; bỏ chọn **Allow GitHub Actions to create and approve pull requests**; **Save**.
- Vì sao: token mặc định chỉ đọc; workflow cũng đã khai `permissions: contents: read`.
- Kiểm: tải lại trang, hai lựa chọn giữ nguyên.

## Xử lý PR của Dependabot

1. Xem tab Pull requests; chờ CI (`ci.yml`, và `sql-tests.yml` nếu đụng `supabase/`) xanh trên trang Actions.
2. Xanh thì merge trên GitHub (Squash hoặc Rebase and merge), hoặc `git fetch` và merge fast-forward về `main` rồi push. Đỏ thì đọc log, không merge.
3. Sau merge: `git pull` ở máy, `pnpm install --frozen-lockfile` nếu lockfile đổi.
4. Với nhóm action (PR gom): đọc release notes về thay đổi lớn (breaking) trước khi merge.

## Nguồn đã đọc (07/12/2026)

- Dependabot options reference: docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference (limit 0, bảo mật có giới hạn riêng 10, pnpm dùng ecosystem `npm` v7–v12).
- Configuring private vulnerability reporting: docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository
- Quickstart for securing your repository: docs.github.com/en/code-security/getting-started/quickstart-for-securing-your-repository
- Creating rulesets for a repository: docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository
- Managing GitHub Actions settings for a repository: docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
