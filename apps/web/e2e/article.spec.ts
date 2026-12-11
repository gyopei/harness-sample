import { expect, test, type Locator, type Page } from "@playwright/test";
import { loggedInState } from "./helpers/auth.ts";
import {
  createArticle,
  createComment,
  signInAsNewUser,
} from "./helpers/data.ts";
import { getCurrentUser, waitForAuthState } from "./helpers/debug.ts";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

/** 投稿済みのコメントのカード。投稿のフォームも .card なので除く。 */
const comments = (page: Page) => page.locator(".card:not(.comment-form)");
const commentWith = (page: Page, body: string) =>
  comments(page).filter({
    has: page.locator(".card-text", { hasText: body }),
  });
const commentForm = (page: Page) =>
  page.locator('textarea[placeholder="Write a comment..."]');
const trash = (card: Locator) => card.locator(".mod-options .ion-trash-a");

test.describe("未ログイン", () => {
  test("記事の題、著者、日付、タグと、Markdown を描画した本文を出す", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!, {
      body: "# Heading\n\nSome **bold** and a [link](https://example.com/x).",
      tagList: ["b-tag", "a-tag"],
    });
    await author.close();

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "unauthenticated");

    const banner = page.locator(".article-page .banner");
    await expect(banner.locator("h1")).toHaveText(article.title);
    await expect(banner.locator(".author")).toHaveText(author.username);
    await expect(banner.locator(".author")).toHaveAttribute(
      "href",
      `/profile/${author.username}`,
    );
    await expect(banner.locator(".date")).toHaveText(
      dateFormat.format(new Date(article.createdAt)),
    );
    await expect(banner.locator(".article-meta img")).toHaveAttribute(
      "src",
      /default-avatar\.svg/,
    );

    const content = page.locator(".article-content");
    await expect(content.locator("h1")).toHaveText("Heading");
    await expect(content.locator("strong")).toHaveText("bold");
    await expect(content.locator("a")).toHaveAttribute(
      "href",
      "https://example.com/x",
    );
    await expect(content.locator(".tag-list li")).toHaveText([
      "b-tag",
      "a-tag",
    ]);
  });

  test("GFM の拡張（表、取り消し線）と、無害なものも含めて生の HTML は描画しない", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!, {
      body: '| a | b |\n|---|---|\n| 1 | 2 |\n\n~~struck~~\n\n<b>raw</b> <a href="https://example.com/raw">raw link</a>',
    });
    await author.close();

    await page.goto(`/article/${article.slug}`);

    const content = page.locator(".article-content");
    await expect(content).toContainText("~~struck~~");
    await expect(content.locator("table")).toHaveCount(0);
    await expect(content.locator("del")).toHaveCount(0);
    await expect(content).toContainText("raw link");
    await expect(content.locator("b, a")).toHaveCount(0);
  });

  test("コメントを新しい順に出し、投稿のフォームの代わりに Sign in へのリンクを出す", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    const older = await createComment(
      author.request,
      baseURL!,
      article.slug,
      "older comment",
    );
    await createComment(
      author.request,
      baseURL!,
      article.slug,
      "newer comment",
    );
    await author.close();

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "unauthenticated");

    await expect(comments(page).locator(".card-text")).toHaveText([
      "newer comment",
      "older comment",
    ]);
    const card = commentWith(page, "older comment");
    await expect(card.locator(".comment-author").last()).toHaveText(
      author.username,
    );
    await expect(card.locator(".date-posted")).toHaveText(
      dateFormat.format(new Date(older.createdAt)),
    );
    await expect(trash(card)).toHaveCount(0);
    await expect(commentForm(page)).toHaveCount(0);
    await expect(
      page.locator('.article-page a[href="/login"]', { hasText: "Sign in" }),
    ).toBeVisible();
  });
});

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("コメントを投稿すると先頭に出てフォームが空に戻り、自分のコメントにだけ削除のアイコンが出て、押すと消える", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await createComment(author.request, baseURL!, article.slug, "by author");
    await author.close();

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");
    const me = await getCurrentUser(page);

    await expect(
      page.locator(".comment-form .comment-author-img"),
    ).toHaveAttribute("src", /default-avatar\.svg/);
    await commentForm(page).fill("my comment");
    await page.click('button:has-text("Post Comment")');

    await expect(comments(page).locator(".card-text")).toHaveText([
      "my comment",
      "by author",
    ]);
    await expect(commentForm(page)).toHaveValue("");
    const mine = commentWith(page, "my comment");
    await expect(mine.locator(".comment-author").last()).toHaveText(
      me!.username,
    );
    await expect(trash(mine)).toBeVisible();
    await expect(trash(commentWith(page, "by author"))).toHaveCount(0);

    await page.reload();
    await expect(comments(page).locator(".card-text")).toHaveText([
      "my comment",
      "by author",
    ]);

    await trash(commentWith(page, "my comment")).click();

    await expect(comments(page).locator(".card-text")).toHaveText([
      "by author",
    ]);
    await page.reload();
    await expect(comments(page).locator(".card-text")).toHaveText([
      "by author",
    ]);
  });

  test("自分の記事でも、他人のコメントには削除のアイコンを出さない", async ({
    page,
    browser,
    baseURL,
  }) => {
    const article = await createArticle(page.request, baseURL!);
    const commenter = await signInAsNewUser(browser, baseURL!);
    await createComment(
      commenter.request,
      baseURL!,
      article.slug,
      "by someone else",
    );
    await commenter.close();

    await page.goto(`/article/${article.slug}`);
    await waitForAuthState(page, "authenticated");

    const card = commentWith(page, "by someone else");
    await expect(card).toBeVisible();
    await expect(trash(card)).toHaveCount(0);
  });

  test("ホームのプレビューを押すと、その記事の詳細に移る", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!);
    await author.close();

    await page.goto("/");
    await page
      .locator(".article-preview", { hasText: article.title })
      .locator(".preview-link")
      .click();

    await expect(page).toHaveURL(`/article/${article.slug}`);
    await expect(page.locator(".article-page .banner h1")).toHaveText(
      article.title,
    );
  });
});
