import { expect, test } from "@playwright/test";

test("アプリの画面を開くと、読み込みに失敗せず、エラーも出ない", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const failedRequests: string[] = [];
  page.on("requestfailed", (request) => failedRequests.push(request.url()));
  page.on("response", (response) => {
    if (!response.ok()) failedRequests.push(response.url());
  });

  const response = await page.goto("/");
  await page.waitForLoadState("networkidle");

  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle("Conduit");
  expect(failedRequests).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("ルートの外のパスを直接開いても、アプリの画面を返す", async ({ page }) => {
  const response = await page.goto("/settings");

  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle("Conduit");
});

test("web の配信元から、api を通って DB まで届く", async ({ request }) => {
  const response = await request.get("/healthz");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
