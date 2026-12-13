import { expect, test } from "@playwright/test";
import { loggedInState } from "./helpers/auth.ts";
import { createArticle, signInAsNewUser } from "./helpers/data.ts";
import { waitForAuthState } from "./helpers/debug.ts";

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("記事を作成すると記事の詳細に移る", async ({ page }) => {
    await page.goto("/editor");
    await waitForAuthState(page, "authenticated");

    await page.fill('input[name="title"]', "My New Article");
    await page.fill('input[name="description"]', "about this article");
    await page.fill('textarea[name="body"]', "article body here");
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/article\//);
    await expect(page.locator(".article-page .banner h1")).toHaveText(
      "My New Article",
    );
  });

  test("記事を編集して保存すると記事の詳細に移り内容が変わる", async ({
    page,
    baseURL,
  }) => {
    const article = await createArticle(page.request, baseURL!, {
      title: "Original Title",
      description: "original desc",
      body: "original body",
      tagList: ["keep-tag", "remove-tag"],
    });

    await page.goto(`/editor/${article.slug}`);
    await waitForAuthState(page, "authenticated");

    await expect(page.locator('input[name="title"]')).toHaveValue(
      "Original Title",
    );

    await page.fill('input[name="title"]', "Updated Title");
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/article\//);
    await expect(page.locator(".article-page .banner h1")).toHaveText(
      "Updated Title",
    );
  });

  test("エディターでタグを削除して保存すると記事からタグが消える", async ({
    page,
    baseURL,
  }) => {
    const article = await createArticle(page.request, baseURL!, {
      tagList: ["keep-tag", "remove-tag"],
    });

    await page.goto(`/editor/${article.slug}`);
    await waitForAuthState(page, "authenticated");

    await page
      .locator(".tag-list .tag-pill", { hasText: "remove-tag" })
      .locator("i")
      .click();
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/article\//);
    const tagList = page.locator(".article-content .tag-list");
    await expect(tagList.locator("li", { hasText: "keep-tag" })).toBeVisible();
    await expect(tagList.locator("li", { hasText: "remove-tag" })).toHaveCount(
      0,
    );
  });

  test("著者として記事を削除するとホームに移る", async ({ page, baseURL }) => {
    const article = await createArticle(page.request, baseURL!);

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");

    await page.click('button:has-text("Delete Article")');

    await expect(page).toHaveURL("/");
  });

  test("ログイン済みの非著者には編集・削除のボタンが出ない", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");

    await expect(page.locator('a:has-text("Edit Article")')).toHaveCount(0);
    await expect(page.locator('button:has-text("Delete Article")')).toHaveCount(
      0,
    );
  });

  test("非著者が /editor/:slug を開くと記事の詳細へ移る", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();

    await page.goto(`/editor/${article.slug}`);
    await waitForAuthState(page, "authenticated");

    await expect(page).toHaveURL(`/article/${article.slug}`);
  });
});

test("著者以外には編集・削除のボタンが出ない", async ({
  page,
  browser,
  baseURL,
}) => {
  const author = await signInAsNewUser(browser, baseURL!);
  const article = await createArticle(author.request, baseURL!);
  await author.close();

  await page.goto(`/article/${article.slug}`);
  await waitForAuthState(page, "unauthenticated");

  await expect(page.locator('a:has-text("Edit Article")')).toHaveCount(0);
  await expect(page.locator('button:has-text("Delete Article")')).toHaveCount(
    0,
  );
});
