import { expect, test, type Page, type Route } from "@playwright/test";
import { idpSignInUrl } from "./helpers/auth.ts";
import { getAuthState, waitForAuthState } from "./helpers/debug.ts";

// 起動時の GET /api/user の結果で認証状態を分ける: docs/concepts/auth.md#起動時の認証状態の決定

function json(status: number, body: string) {
  return (route: Route) =>
    route.fulfill({ status, contentType: "application/json", body });
}

async function routeUser(page: Page, handler: (route: Route) => unknown) {
  await page.route("**/api/user", handler);
}

const unauthenticatedCases = [
  {
    name: "400",
    handler: json(400, '{"errors":{"request":["is malformed"]}}'),
  },
  { name: "401", handler: json(401, '{"errors":{"session":["is missing"]}}') },
  { name: "403", handler: json(403, '{"errors":{"origin":["is invalid"]}}') },
  { name: "404", handler: json(404, '{"errors":{"user":["not found"]}}') },
];

const unavailableCases = [
  {
    name: "500",
    handler: json(500, '{"errors":{"server":["is unavailable"]}}'),
  },
  { name: "503 で本文が空", handler: json(503, "") },
  {
    name: "通信のタイムアウト",
    handler: (route: Route) => route.abort("timedout"),
  },
  {
    name: "接続の拒否",
    handler: (route: Route) => route.abort("connectionrefused"),
  },
  { name: "200 で本文が空", handler: json(200, "") },
  { name: "200 で不正な JSON", handler: json(200, "{ not valid json }}}}") },
  { name: "200 で本文が null", handler: json(200, "null") },
  { name: "200 で user がない", handler: json(200, "{}") },
];

test.describe("4xx なら unauthenticated", () => {
  for (const { name, handler } of unauthenticatedCases) {
    test(name, async ({ page }) => {
      await routeUser(page, handler);

      await page.goto("/");

      await waitForAuthState(page, "unauthenticated");
      await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
      await expect(page.getByText("Connecting")).toHaveCount(0);
    });
  }
});

test.describe("5xx、通信エラー、空の応答、不正な JSON なら unavailable", () => {
  for (const { name, handler } of unavailableCases) {
    test(name, async ({ page }) => {
      await routeUser(page, handler);

      await page.goto("/");

      await waitForAuthState(page, "unavailable");
      await expect(page.locator("nav.navbar")).toBeVisible();
      await expect(page.getByText("Connecting")).toBeVisible();
      await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
    });
  }

  test("再読み込みすると問い合わせ直し、成功すれば unavailable から抜ける", async ({
    page,
  }) => {
    await routeUser(page, json(500, ""));
    await page.goto("/");
    await waitForAuthState(page, "unavailable");

    await page.unroute("**/api/user");
    await page.reload();

    await waitForAuthState(page, "unauthenticated");
    await expect(page.getByText("Connecting")).toHaveCount(0);
  });
});

test("応答を待つ間は loading", async ({ page }) => {
  await routeUser(page, () => {
    // 応答しない
  });

  await page.goto("/");

  await page.waitForFunction(() => window.__conduit_debug__ !== undefined);
  expect(await getAuthState(page)).toBe("loading");
  await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
  await expect(page.getByText("Connecting")).toHaveCount(0);
});

test.describe("保護された画面", () => {
  test("401 なら /settings からログインの画面を経て IdP の画面に移る", async ({
    page,
  }) => {
    await routeUser(page, json(401, '{"errors":{"session":["is missing"]}}'));

    await page.goto("/settings");

    await expect(page).toHaveURL(idpSignInUrl);
  });

  for (const { name, handler } of unavailableCases.slice(0, 3)) {
    test(`${name} なら /settings に留まり、Connecting を出す`, async ({
      page,
    }) => {
      await routeUser(page, handler);

      await page.goto("/settings");

      await waitForAuthState(page, "unavailable");
      await expect(page.getByText("Connecting")).toBeVisible();
      await expect(page).toHaveURL("/settings");
    });
  }

  for (const path of ["/editor", "/?feed=following"]) {
    test(`500 なら ${path} に留まる`, async ({ page }) => {
      await routeUser(page, json(500, ""));

      await page.goto(path);

      await waitForAuthState(page, "unavailable");
      await expect(page).toHaveURL(path);
    });
  }
});
