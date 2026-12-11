import { expect, test, type Page } from "@playwright/test";
import { loggedInState } from "./helpers/auth.ts";
import {
  createArticle,
  createComment,
  signInAsNewUser,
} from "./helpers/data.ts";
import { getCurrentUser, waitForAuthState } from "./helpers/debug.ts";

/** 投稿済みのコメントのカード。投稿のフォームも .card なので除く。 */
const comments = (page: Page) => page.locator(".card:not(.comment-form)");
const commentForm = (page: Page) =>
  page.locator('textarea[placeholder="Write a comment..."]');

test("未ログインで開くと、記事の題、著者、Markdown の本文、タグ、コメントを出し、投稿のフォームの代わりに Sign in へのリンクを出す", async ({
  page,
  browser,
  baseURL,
}) => {
  const author = await signInAsNewUser(browser, baseURL!);
  const article = await createArticle(author.request, baseURL!, {
    body: "# Heading",
    tagList: ["b-tag", "a-tag"],
  });
  await createComment(author.request, baseURL!, article.slug, "a comment");
  await author.close();

  await page.goto(`/article/${article.slug}`);
  await waitForAuthState(page, "unauthenticated");

  const banner = page.locator(".article-page .banner");
  await expect(banner.locator("h1")).toHaveText(article.title);
  await expect(banner.locator(".author")).toHaveText(author.username);
  const content = page.locator(".article-content");
  await expect(content.locator("h1")).toHaveText("Heading");
  await expect(content.locator(".tag-list li")).toHaveText(["b-tag", "a-tag"]);
  const comment = comments(page);
  await expect(comment.locator(".card-text")).toHaveText(["a comment"]);
  await expect(comment.locator(".comment-author").last()).toHaveText(
    author.username,
  );
  await expect(commentForm(page)).toHaveCount(0);
  await expect(
    page.locator('.article-page a[href="/login"]', { hasText: "Sign in" }),
  ).toBeVisible();
});

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("コメントを投稿すると一覧に出てフォームが空に戻り、自分のコメントの削除のアイコンを押すと消える", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");
    const me = await getCurrentUser(page);

    await commentForm(page).fill("my comment");
    await page.click('button:has-text("Post Comment")');

    await expect(comments(page).locator(".card-text")).toHaveText([
      "my comment",
    ]);
    await expect(commentForm(page)).toHaveValue("");
    await expect(comments(page).locator(".comment-author").last()).toHaveText(
      me!.username,
    );

    await comments(page).locator(".mod-options .ion-trash-a").click();

    await expect(comments(page)).toHaveCount(0);
  });
});
