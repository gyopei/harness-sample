import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { idpSignInUrl, loggedInState } from "./helpers/auth.ts";
import { createArticle, favorite, signInAsNewUser } from "./helpers/data.ts";
import {
  getAuthState,
  getCurrentUser,
  waitForAuthState,
} from "./helpers/debug.ts";

const tab = (page: Page, name: string) =>
  page.locator(".articles-toggle .nav-link", { hasText: name });
const previews = (page: Page) => page.locator(".article-preview");
const userInfo = (page: Page) => page.locator(".user-info");

async function following(
  request: APIRequestContext,
  username: string,
): Promise<boolean> {
  const response = await request.get(
    `/api/profiles/${encodeURIComponent(username)}`,
  );
  const { profile } = (await response.json()) as {
    profile: { following: boolean };
  };
  return profile.following;
}

async function favorites(
  request: APIRequestContext,
  slug: string,
): Promise<{ favorited: boolean; favoritesCount: number }> {
  const response = await request.get(
    `/api/articles/${encodeURIComponent(slug)}`,
  );
  const { article } = (await response.json()) as {
    article: { favorited: boolean; favoritesCount: number };
  };
  return {
    favorited: article.favorited,
    favoritesCount: article.favoritesCount,
  };
}

test.describe("未ログイン", () => {
  test("他人のプロフィールに、ユーザー名、その人の記事、Follow のボタンを出す。Favorited Articles を押すと /profile/:username/favorites に移り、その人がお気に入りにした記事を出す", async ({
    page,
    browser,
    baseURL,
  }) => {
    const other = await signInAsNewUser(browser, baseURL!);
    const favoritedArticle = await createArticle(other.request, baseURL!);
    await other.close();
    const user = await signInAsNewUser(browser, baseURL!);
    const own = await createArticle(user.request, baseURL!);
    await favorite(user.request, baseURL!, favoritedArticle.slug);
    await user.close();

    await page.goto(`/profile/${user.username}`);
    await waitForAuthState(page, "unauthenticated");

    await expect(userInfo(page).locator("h4")).toHaveText(user.username);
    await expect(
      userInfo(page).locator("button", { hasText: `Follow ${user.username}` }),
    ).toBeVisible();
    await expect(userInfo(page).locator('a[href="/settings"]')).toHaveCount(0);
    await expect(tab(page, "My Articles")).toHaveClass(/\bactive\b/);
    await expect(previews(page).locator("h1")).toHaveText([own.title]);

    await tab(page, "Favorited Articles").click();

    await expect(page).toHaveURL(`/profile/${user.username}/favorites`);
    await expect(tab(page, "Favorited Articles")).toHaveClass(/\bactive\b/);
    await expect(tab(page, "My Articles")).not.toHaveClass(/\bactive\b/);
    await expect(previews(page).locator("h1")).toHaveText([
      favoritedArticle.title,
    ]);

    await tab(page, "My Articles").click();

    await expect(page).toHaveURL(`/profile/${user.username}`);
    await expect(previews(page).locator("h1")).toHaveText([own.title]);
  });

  test("ホームで記事の♡を押すと、ログインに移る", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    await createArticle(author.request, baseURL!);
    await author.close();

    await page.goto("/");
    await waitForAuthState(page, "unauthenticated");
    await previews(page).first().locator("button").click();

    await expect(page).toHaveURL(idpSignInUrl);
  });
});

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("認証状態が決まるまでは、♡を押せず、記事の詳細に Follow、Favorite、Edit Article のボタンを、自分のプロフィールに Follow と Edit Profile Settings を出さない", async ({
    page,
    baseURL,
  }) => {
    const article = await createArticle(page.request, baseURL!);
    const { user } = (await (await page.request.get("/api/user")).json()) as {
      user: { username: string };
    };
    await page.route("**/api/user", () => {});

    await page.goto("/");
    await page.waitForFunction(() => window.__conduit_debug__ !== undefined);
    expect(await getAuthState(page)).toBe("loading");

    await expect(
      previews(page)
        .filter({ has: page.locator("h1", { hasText: article.title }) })
        .locator("button"),
    ).toBeDisabled();

    await page.goto(`/article/${article.slug}`);
    await expect(page.locator(".article-page .banner h1")).toHaveText(
      article.title,
    );
    expect(await getAuthState(page)).toBe("loading");

    await expect(page.locator(".article-page .banner button")).toHaveCount(0);
    await expect(
      page.locator(".article-page .banner a", { hasText: "Edit Article" }),
    ).toHaveCount(0);

    await page.goto(`/profile/${user.username}`);
    await expect(userInfo(page).locator("h4")).toHaveText(user.username);
    expect(await getAuthState(page)).toBe("loading");

    await expect(userInfo(page).locator("button")).toHaveCount(0);
    await expect(userInfo(page).locator('a[href="/settings"]')).toHaveCount(0);
  });

  test("自分のプロフィールには、Follow のボタンの代わりに Edit Profile Settings を出す", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForAuthState(page, "authenticated");
    const me = await getCurrentUser(page);

    await page.click(`nav a[href="/profile/${me!.username}"]`);

    await expect(userInfo(page).locator("h4")).toHaveText(me!.username);
    await expect(
      userInfo(page).locator('a[href="/settings"]', {
        hasText: "Edit Profile Settings",
      }),
    ).toBeVisible();
    await expect(userInfo(page).locator("button")).toHaveCount(0);
  });

  test("プロフィールで Follow を押すと Unfollow に変わり、Unfollow を押すと戻る。どちらも API に届く", async ({
    page,
    browser,
    baseURL,
  }) => {
    const other = await signInAsNewUser(browser, baseURL!);
    await other.close();
    const button = userInfo(page).locator("button");

    await page.goto(`/profile/${other.username}`);
    await waitForAuthState(page, "authenticated");
    await expect(button).toHaveText(`Follow ${other.username}`);

    await button.click();

    await expect(button).toHaveText(`Unfollow ${other.username}`);
    expect(await following(page.request, other.username)).toBe(true);

    await button.click();

    await expect(button).toHaveText(`Follow ${other.username}`);
    expect(await following(page.request, other.username)).toBe(false);
  });

  test("記事の詳細で著者の Follow を押すと Unfollow に変わり、API に届く", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();
    const button = page.locator(".article-page .banner button", {
      hasText: author.username,
    });

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");
    await expect(button).toHaveText(`Follow ${author.username}`);

    await button.click();

    await expect(button).toHaveText(`Unfollow ${author.username}`);
    expect(await following(page.request, author.username)).toBe(true);
  });

  test("記事の詳細で Favorite を押すと Unfavorite と件数 1 に変わり、Unfavorite を押すと戻る。どちらも API に届く", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();
    const button = page.locator(".article-page .banner button", {
      hasText: "Favorite",
    });

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");
    await expect(button).toHaveText("Favorite Article (0)");

    await button.click();

    await expect(button).toHaveText("Unfavorite Article (1)");
    expect(await favorites(page.request, article.slug)).toEqual({
      favorited: true,
      favoritesCount: 1,
    });

    await button.click();

    await expect(button).toHaveText("Favorite Article (0)");
    expect(await favorites(page.request, article.slug)).toEqual({
      favorited: false,
      favoritesCount: 0,
    });
  });

  test("ホームで記事の♡を押すと件数が 1 になり、もう一度押すと 0 に戻る。どちらも API に届く", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();
    const button = previews(page)
      .filter({ has: page.locator("h1", { hasText: article.title }) })
      .locator("button");

    await page.goto("/");
    await waitForAuthState(page, "authenticated");
    await expect(button).toHaveText("0");

    await button.click();

    await expect(button).toHaveText("1");
    await expect(button).toHaveClass(/\bbtn-primary\b/);
    expect(await favorites(page.request, article.slug)).toEqual({
      favorited: true,
      favoritesCount: 1,
    });

    await button.click();

    await expect(button).toHaveText("0");
    await expect(button).toHaveClass(/\bbtn-outline-primary\b/);
    expect(await favorites(page.request, article.slug)).toEqual({
      favorited: false,
      favoritesCount: 0,
    });
  });
});
