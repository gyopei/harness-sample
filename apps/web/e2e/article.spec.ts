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

  test("コメントを投稿すると一覧に出てフォームが空に戻り、自分のコメントにだけ出る削除のアイコンを押すと消える。どちらも API に届く", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await createComment(author.request, baseURL!, article.slug, "by author");
    await author.close();
    const savedComments = async () => {
      const response = await page.request.get(
        `/api/articles/${article.slug}/comments`,
      );
      const { comments } = (await response.json()) as {
        comments: { body: string }[];
      };
      return comments.map((c) => c.body);
    };
    const card = (body: string) =>
      comments(page).filter({
        has: page.locator(".card-text", { hasText: body }),
      });
    const trash = (body: string) =>
      card(body).locator(".mod-options .ion-trash-a");

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");
    const me = await getCurrentUser(page);

    await commentForm(page).fill("my comment");
    await page.click('button:has-text("Post Comment")');

    await expect(card("my comment")).toBeVisible();
    await expect(commentForm(page)).toHaveValue("");
    await expect(
      card("my comment").locator(".comment-author").last(),
    ).toHaveText(me!.username);
    expect(await savedComments()).toEqual(["my comment", "by author"]);
    await expect(trash("by author")).toHaveCount(0);

    await trash("my comment").click();

    await expect(card("my comment")).toHaveCount(0);
    expect(await savedComments()).toEqual(["by author"]);
  });
});
