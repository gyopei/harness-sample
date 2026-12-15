import { expect, test } from "@playwright/test";
import {
  idpSignInUrl,
  loggedInState,
  signInAtIdp,
  uniqueIdpUser,
} from "./helpers/auth.ts";
import {
  getAuthState,
  getCurrentUser,
  waitForAuthState,
} from "./helpers/debug.ts";

test("Sign in を押して IdP の画面に移った後、ブラウザバックするとホームに戻る", async ({
  page,
}) => {
  await page.goto("/");
  await waitForAuthState(page, "unauthenticated");

  await page.click('nav.navbar a[href="/login"]');
  await expect(page).toHaveURL(idpSignInUrl);

  await page.goBack();

  await expect(page).toHaveURL("/");
});

test.describe("ログイン", () => {
  test("ヘッダーの Sign in から模擬の IdP でログインすると、ホームに戻り、ヘッダーに自分のプロフィールが出る", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForAuthState(page, "unauthenticated");

    await page.click('nav.navbar a[href="/login"]');
    await signInAtIdp(page, uniqueIdpUser());

    await expect(page).toHaveURL("/");
    await waitForAuthState(page, "authenticated");
    const user = await getCurrentUser(page);
    expect(user).not.toBeNull();
    const profile = page.locator(
      `nav.navbar a[href="/profile/${user!.username}"]`,
    );
    await expect(profile).toContainText(user!.username);
    await expect(profile.locator("img.user-pic")).toHaveAttribute(
      "src",
      /default-avatar\.svg/,
    );
    await expect(page.locator('nav.navbar a[href="/editor"]')).toBeVisible();
    await expect(page.locator('nav.navbar a[href="/settings"]')).toBeVisible();
    await expect(page.locator('nav.navbar a[href="/login"]')).toHaveCount(0);
    await expect(page.locator(".error-page")).toHaveCount(0);
  });

  test("IdP がメールアドレスを返さないとログインできず、ログインの画面にエラーと Sign in が出る", async ({
    page,
  }) => {
    await page.goto("/login");
    await signInAtIdp(page, { sub: uniqueIdpUser().sub });

    await expect(page).toHaveURL("/login?error=login_failed");
    await expect(page.locator("ul.error-messages")).toBeVisible();
    await expect(page.locator('a[href="/api/auth/login"]')).toHaveText(
      "Sign in",
    );
    expect(await getAuthState(page)).toBe("unauthenticated");
  });

  test("ログインの画面の Sign in から、もう一度 IdP の画面に移る", async ({
    page,
  }) => {
    await page.goto("/login?error=login_failed");

    await page.click('a[href="/api/auth/login"]');

    await expect(page).toHaveURL(idpSignInUrl);
  });
});

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("再読み込みしてもログインしたまま", async ({ page }) => {
    await page.goto("/");
    await waitForAuthState(page, "authenticated");

    await page.reload();

    await waitForAuthState(page, "authenticated");
    const user = await getCurrentUser(page);
    await expect(
      page.locator(`nav.navbar a[href="/profile/${user!.username}"]`),
    ).toBeVisible();
  });

  for (const path of ["/settings", "/editor", "/?feed=following"]) {
    test(`${path} を開ける`, async ({ page }) => {
      await page.goto(path);
      await waitForAuthState(page, "authenticated");

      await expect(page.locator("nav.navbar")).toBeVisible();
      await expect(page).toHaveURL(path);
    });
  }

  test("ヘッダーで表示中のページのリンクに active が付く", async ({ page }) => {
    await page.goto("/settings");
    await waitForAuthState(page, "authenticated");

    await expect(page.locator('nav.navbar a[href="/settings"]')).toHaveClass(
      /\bactive\b/,
    );
    await expect(
      page.locator('nav.navbar a.nav-link[href="/"]'),
    ).not.toHaveClass(/\bactive\b/);
  });
});

test.describe("未ログイン", () => {
  for (const path of ["/settings", "/editor", "/?feed=following"]) {
    test(`${path} を開くと、ログインの画面から IdP の画面に移る`, async ({
      page,
    }) => {
      await page.goto(path);

      await expect(page).toHaveURL(idpSignInUrl);
    });
  }

  test("ホームのヘッダーは Home と Sign in で、Home に active が付く。ロゴはホームへのリンク", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForAuthState(page, "unauthenticated");

    await expect(page.locator("nav.navbar a.navbar-brand")).toHaveAttribute(
      "href",
      "/",
    );

    const links = page.locator("nav.navbar a.nav-link");
    await expect(links).toHaveText(["Home", "Sign in"]);
    await expect(page.locator('nav.navbar a.nav-link[href="/"]')).toHaveClass(
      /\bactive\b/,
    );
  });
});
