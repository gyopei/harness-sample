import { defineConfig, devices } from "@playwright/test";

const browser = {
  ...devices["Desktop Chrome"],
  launchOptions: {
    // api は Compose の中から模擬の IdP を mock-oauth2-server:8080 で呼ぶので、ブラウザを送る IdP の URL もそのホスト名になる。ブラウザからは公開したポートに向ける
    args: ["--host-resolver-rules=MAP mock-oauth2-server 127.0.0.1"],
  },
};

export default defineConfig({
  testDir: "./e2e",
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
  projects: [
    { name: "setup", testMatch: /\.setup\.ts$/, use: browser },
    { name: "chromium", dependencies: ["setup"], use: browser },
  ],
});
