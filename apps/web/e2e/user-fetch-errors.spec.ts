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

const errorPage = (page: Page) => page.locator(".error-page");
const reloadButton = (page: Page) =>
  page.getByRole("button", { name: "Reload" });

test("4xx なら unauthenticated で、ヘッダーに Sign in を出す", async ({
  page,
}) => {
  await routeUser(page, json(401, '{"errors":{"session":["is missing"]}}'));

  await page.goto("/");

  await waitForAuthState(page, "unauthenticated");
  await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
  await expect(errorPage(page)).toHaveCount(0);
});

test("5xx なら unavailable で、URL を変えずにエラー画面と再読み込みのボタンを出す", async ({
  page,
}) => {
  await routeUser(page, json(500, '{"errors":{"server":["is unavailable"]}}'));

  await page.goto("/settings");

  await waitForAuthState(page, "unavailable");
  await expect(errorPage(page)).toBeVisible();
  await expect(reloadButton(page)).toBeVisible();
  await expect(page).toHaveURL("/settings");
  await expect(page.locator("nav.navbar")).toBeVisible();
  await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
});

test("200 でも user のない本文なら、エラー画面を出す", async ({ page }) => {
  await routeUser(page, json(200, "{}"));

  await page.goto("/");

  await waitForAuthState(page, "unavailable");
  await expect(errorPage(page)).toBeVisible();
});

test("エラー画面の再読み込みのボタンで問い合わせ直し、成功すれば抜ける", async ({
  page,
}) => {
  await routeUser(page, json(500, ""));
  await page.goto("/");
  await expect(errorPage(page)).toBeVisible();

  await page.unroute("**/api/user");
  await reloadButton(page).click();

  await waitForAuthState(page, "unauthenticated");
  await expect(errorPage(page)).toHaveCount(0);
  await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
});

test("応答を待つ間は loading で、Sign in もエラー画面も出さない", async ({
  page,
}) => {
  await routeUser(page, neverRespond);

  await page.goto("/");

  await page.waitForFunction(() => window.__conduit_debug__ !== undefined);
  expect(await getAuthState(page)).toBe("loading");
  await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
  await expect(errorPage(page)).toHaveCount(0);
});
