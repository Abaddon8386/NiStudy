import { defineConfig, devices } from "@playwright/test";

const port = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    // Chặn service worker: SW precache mọi trang và video ở mỗi context làm nghẽn máy chủ test khi chạy song song.
    // Spec cần SW (offline, đăng ký SW) tự bật bằng test.use({ serviceWorkers: "allow" }).
    serviceWorkers: "block",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Chạy bản build thật: cần `pnpm build` trước.
  webServer: {
    command: `node ./node_modules/next/dist/bin/next start -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
