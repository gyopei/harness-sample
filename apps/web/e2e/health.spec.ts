import { expect, test } from "@playwright/test";

test("web の配信元からアプリの画面が返る", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Conduit");
});

test("web の配信元から、api を通って DB まで届く", async ({ request }) => {
  const response = await request.get("/healthz");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
