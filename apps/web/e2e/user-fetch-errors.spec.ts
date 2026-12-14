import { expect, test, type Page, type Route } from "@playwright/test";
import { createArticle, signInAsNewUser } from "./helpers/data.ts";
import { getAuthState, waitForAuthState } from "./helpers/debug.ts";

function json(status: number, body: string) {
  return (route: Route) =>
    route.fulfill({ status, contentType: "application/json", body });
}

interface Probe {
  __userReleased: boolean;
  __renderedBeforeUser: boolean;
}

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

test.describe("応答を待つ間", () => {
  let username: string;
  let slug: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    username = author.username;
    slug = (await createArticle(author.request, baseURL!)).slug;
    await author.close();
  });

  const screens = [
    {
      name: "ホーム",
      path: () => "/",
      loads: () => ["/api/tags", "/api/articles"],
      ready: ".home-page",
    },
    {
      name: "記事の詳細",
      path: () => `/article/${slug}`,
      loads: () => [`/api/articles/${slug}`, `/api/articles/${slug}/comments`],
      ready: ".article-page",
    },
    {
      name: "プロフィール",
      path: () => `/profile/${username}`,
      loads: () => [`/api/profiles/${username}`, "/api/articles"],
      ready: ".profile-page",
    },
  ];

  for (const screen of screens) {
    test(`${screen.name}は、画面のデータを読み終えても、認証状態が決まるまで何も出さない`, async ({
      page,
    }) => {
      // GET /api/user の応答を返す前に #root へ描画されたら記録する
      await page.addInitScript(() => {
        const w = window as unknown as Probe;
        w.__userReleased = false;
        w.__renderedBeforeUser = false;
        new MutationObserver(() => {
          const root = document.getElementById("root");
          if (
            !w.__userReleased &&
            root !== null &&
            root.childElementCount > 0
          ) {
            w.__renderedBeforeUser = true;
          }
        }).observe(document, { childList: true, subtree: true });
      });
      let releaseUser: () => void = () => {};
      await routeUser(page, (route) => {
        releaseUser = () =>
          void route.fulfill({
            status: 401,
            contentType: "application/json",
            body: '{"errors":{"credentials":["invalid"]}}',
          });
      });
      const loaded = screen
        .loads()
        .map((pathname) =>
          page.waitForResponse(
            (response) => new URL(response.url()).pathname === pathname,
          ),
        );

      await page.goto(screen.path());
      await Promise.all(loaded);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      expect(await getAuthState(page)).toBe("loading");
      await page.evaluate(() => {
        (window as unknown as Probe).__userReleased = true;
      });
      releaseUser();

      await expect(page.locator(screen.ready)).toBeVisible();
      expect(
        await page.evaluate(
          () => (window as unknown as Probe).__renderedBeforeUser,
        ),
      ).toBe(false);
    });
  }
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
