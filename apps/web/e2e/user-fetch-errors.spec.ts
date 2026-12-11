import { expect, test, type Page, type Route } from "@playwright/test";
import { getAuthState, waitForAuthState } from "./helpers/debug.ts";

function json(status: number, body: string) {
  return (route: Route) =>
    route.fulfill({ status, contentType: "application/json", body });
}

const neverRespond = () => {};

async function routeUser(page: Page, handler: (route: Route) => unknown) {
  await page.route("**/api/user", handler);
}

test("4xx なら unauthenticated で、ヘッダーに Sign in を出す", async ({
  page,
}) => {
  await routeUser(page, json(401, '{"errors":{"session":["is missing"]}}'));

  await page.goto("/");

  await waitForAuthState(page, "unauthenticated");
  await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
  await expect(page.getByText("Connecting")).toHaveCount(0);
});

test("5xx なら unavailable で、ヘッダーに Connecting を出す", async ({
  page,
}) => {
  await routeUser(page, json(500, '{"errors":{"server":["is unavailable"]}}'));

  await page.goto("/");

  await waitForAuthState(page, "unavailable");
  await expect(page.getByText("Connecting")).toBeVisible();
  await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
});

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

test("応答を待つ間は loading で、Sign in も Connecting も出さない", async ({
  page,
}) => {
  await routeUser(page, neverRespond);

  await page.goto("/");

  await page.waitForFunction(() => window.__conduit_debug__ !== undefined);
  expect(await getAuthState(page)).toBe("loading");
  await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
  await expect(page.getByText("Connecting")).toHaveCount(0);
});

test("unavailable なら、ログインが要る画面に留まる", async ({ page }) => {
  await routeUser(page, json(500, ""));

  await page.goto("/settings");

  await waitForAuthState(page, "unavailable");
  await expect(page.getByText("Connecting")).toBeVisible();
  await expect(page).toHaveURL("/settings");
});
