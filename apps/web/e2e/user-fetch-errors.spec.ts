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
const backToHome = (page: Page) =>
  page.getByRole("link", { name: "Back to home" });

test("4xx なら unauthenticated で、ヘッダーに Sign in を出す", async ({
  page,
}) => {
  await routeUser(page, json(401, '{"errors":{"session":["is missing"]}}'));

  await page.goto("/");

  await waitForAuthState(page, "unauthenticated");
  await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
  await expect(errorPage(page)).toHaveCount(0);
});

test("5xx なら unavailable で、ヘッダーのないエラー画面（/error）に移る", async ({
  page,
}) => {
  await routeUser(page, json(500, '{"errors":{"server":["is unavailable"]}}'));

  await page.goto("/settings");

  await expect(page).toHaveURL("/error");
  expect(await getAuthState(page)).toBe("unavailable");
  await expect(errorPage(page)).toBeVisible();
  await expect(backToHome(page)).toBeVisible();
  await expect(page.locator("nav.navbar")).toHaveCount(0);

  await page.goBack();
  expect(page.url()).toBe("about:blank");
});

test("200 でも user のない本文なら、エラー画面に移る", async ({ page }) => {
  await routeUser(page, json(200, "{}"));

  await page.goto("/");

  await expect(page).toHaveURL("/error");
  await expect(errorPage(page)).toBeVisible();
});

test("エラー画面の Back to home でアプリを読み込み直し、成功すればホームに戻る", async ({
  page,
}) => {
  await routeUser(page, json(500, ""));
  await page.goto("/");
  await expect(page).toHaveURL("/error");

  await page.unroute("**/api/user");
  await backToHome(page).click();

  await expect(page).toHaveURL("/");
  await waitForAuthState(page, "unauthenticated");
  await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
  await expect(errorPage(page)).toHaveCount(0);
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

test("/error は、開いても再読み込みしても api への通信を出さない", async ({
  page,
}) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/") || pathname === "/healthz") {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/error");
  await expect(errorPage(page)).toBeVisible();
  await page.reload();
  await expect(errorPage(page)).toBeVisible();

  expect(apiRequests).toEqual([]);
});
