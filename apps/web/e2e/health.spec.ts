import { expect, test } from "@playwright/test";
import { idpSignInUrl } from "./helpers/auth.ts";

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

test("web の配信元の /api は api に届き、Origin をそのまま渡す", async ({
  request,
  baseURL,
}) => {
  // 正しい Origin なら CSRF の検査を通り、セッションがないので 401。Origin が届かなければ 403 になる
  const sameOrigin = await request.post("/api/articles", {
    headers: { origin: new URL(baseURL!).origin },
    data: {},
  });
  const otherOrigin = await request.post("/api/articles", {
    headers: { origin: "http://example.com" },
    data: {},
  });

  expect(sameOrigin.status()).toBe(401);
  expect(otherOrigin.status()).toBe(403);
});

test("ログインの画面を開くと、fetch ではなく画面ごと模擬の IdP の画面に移る", async ({
  page,
}) => {
  const startLogin: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/auth/login") {
      startLogin.push(request.resourceType());
    }
  });

  await page.goto("/login");

  await expect(page).toHaveURL(idpSignInUrl);
  await expect(page.locator('input[name="username"]')).toBeVisible();
  expect(startLogin).toEqual(["document"]);
});
