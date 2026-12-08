import { defineConfig, devices } from "@playwright/test";

// 送り先は、Compose の full プロファイルで起動する web のコンテナ（just e2e が起動する）
export default defineConfig({
  testDir: "./e2e",
  // テストどうしが同じ api と DB を使うので、1つずつ流す
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  reporter: "list",
  timeout: 15_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:4173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    actionTimeout: 5_000,
    navigationTimeout: 10_000,
  },
  expect: { timeout: 5_000 },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
