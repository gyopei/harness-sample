import { expect, test, type Page } from "@playwright/test";
import { loggedInState } from "./helpers/auth.ts";
import {
  createArticles,
  follow,
  signInAsNewUser,
  uniqueTag,
  type CreatedArticle,
} from "./helpers/data.ts";
import { waitForAuthState } from "./helpers/debug.ts";

const tab = (page: Page, name: string) =>
  page.locator(".feed-toggle .nav-link", { hasText: name });
const previews = (page: Page) => page.locator(".article-preview");
const pageLink = (page: Page, n: number) =>
  page.locator(".pagination .page-item", {
    has: page.locator(".page-link", { hasText: new RegExp(`^${n}$`) }),
  });

test.describe("未ログイン", () => {
  test("/ は Global Feed で、新しい記事のプレビューに著者、日付、題、説明、タグ、♡の数が出る", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const [article] = await createArticles(author.request, baseURL!, 1, [
      "b-tag",
      "a-tag",
    ]);
    await author.close();

    await page.goto("/");
    await waitForAuthState(page, "unauthenticated");

    await expect(tab(page, "Global Feed")).toHaveClass(/\bactive\b/);
    await expect(tab(page, "Global Feed")).toHaveAttribute("href", "/");
    await expect(tab(page, "Your Feed")).toHaveCount(0);
    const preview = previews(page).first();
    await expect(preview.locator("h1")).toHaveText(article!.title);
    await expect(preview.locator(".preview-link p")).toHaveText(
      article!.description,
    );
    await expect(preview.locator(".preview-link")).toHaveAttribute(
      "href",
      `/article/${article!.slug}`,
    );
    await expect(preview.locator(".author")).toHaveText(author.username);
    await expect(preview.locator(".author")).toHaveAttribute(
      "href",
      `/profile/${author.username}`,
    );
    await expect(preview.locator(".tag-list li")).toHaveText([
      "b-tag",
      "a-tag",
    ]);
    await expect(preview.locator(".date")).toHaveText(
      new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date(article!.createdAt)),
    );
    await expect(preview.locator(".preview-link span")).toHaveText(
      "Read more...",
    );
    await expect(preview.locator("button")).toHaveText("0");
  });

  test("Popular Tags に GET /api/tags の先頭の20件を出し、押すとそのタグの一覧に移る", async ({
    page,
    request,
    browser,
    baseURL,
  }) => {
    // 20件を超えるタグを作る。名前の順で最後になるタグを、いちばん多くの記事で使う。
    // 名前の順に並べ直したり、件数を絞らなかったりすると、GET /api/tags の先頭の20件と合わなくなる
    const prefix = uniqueTag();
    const author = await signInAsNewUser(browser, baseURL!);
    for (const group of [0, 1, 2]) {
      const tagList = [
        `${prefix}-z`,
        ...Array.from({ length: 9 }, (_, i) => `${prefix}-${group}${i}`),
      ];
      await createArticles(author.request, baseURL!, 1, tagList);
    }
    await author.close();
    const { tags } = (await (await request.get("/api/tags")).json()) as {
      tags: string[];
    };
    expect(tags.length).toBeGreaterThan(20);

    await page.goto("/");

    const pills = page.locator(".sidebar .tag-list .tag-pill");
    await expect(pills).toHaveText(tags.slice(0, 20));
    const first = tags[0]!;
    await pills.first().click();
    await expect(page).toHaveURL(`/tag/${encodeURIComponent(first)}`);
    await expect(tab(page, first)).toHaveClass(/\bactive\b/);
    await expect(tab(page, "Global Feed")).not.toHaveClass(/\bactive\b/);
  });

  test("/?page=N を開くと、Global Feed の N ページ目を出す", async ({
    page,
    request,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    await createArticles(author.request, baseURL!, 11);
    await author.close();
    const { articles } = (await (
      await request.get("/api/articles?offset=10&limit=10")
    ).json()) as { articles: { title: string }[] };

    await page.goto("/?page=2");

    await expect(tab(page, "Global Feed")).toHaveClass(/\bactive\b/);
    await expect(pageLink(page, 2)).toHaveClass(/\bactive\b/);
    await expect(previews(page).locator("h1")).toHaveText(
      articles.map((a) => a.title),
    );
  });

  test("記事のないタグを開くと、記事がないことを出す", async ({ page }) => {
    await page.goto(`/tag/${uniqueTag()}`);

    await expect(page.locator(".empty-feed-message")).toHaveText(
      "No articles are here... yet.",
    );
    await expect(previews(page)).toHaveCount(0);
    await expect(page.locator(".pagination")).toHaveCount(0);
  });
});

test.describe("タグとページング", () => {
  let tag: string;
  let articles: CreatedArticle[];

  test.beforeAll(async ({ browser, baseURL }) => {
    tag = uniqueTag();
    const author = await signInAsNewUser(browser, baseURL!);
    articles = await createArticles(author.request, baseURL!, 15, [tag]);
    await author.close();
  });

  test("タグの一覧は、そのタグの記事を新しい順に1ページ10件出し、ページを押すと URL に ?page=N が付き、1を押すと page が消える", async ({
    page,
  }) => {
    await page.goto(`/tag/${tag}`);

    await expect(tab(page, tag)).toHaveClass(/\bactive\b/);
    await expect(tab(page, tag)).toHaveAttribute("href", `/tag/${tag}`);
    await expect(previews(page).locator("h1")).toHaveText(
      articles
        .slice(5)
        .reverse()
        .map((a) => a.title),
    );
    await expect(page.locator(".pagination .page-item")).toHaveCount(2);
    await expect(pageLink(page, 1)).toHaveClass(/\bactive\b/);

    await pageLink(page, 2).locator(".page-link").click();

    await expect(page).toHaveURL(`/tag/${tag}?page=2`);
    await expect(pageLink(page, 2)).toHaveClass(/\bactive\b/);
    await expect(pageLink(page, 1)).not.toHaveClass(/\bactive\b/);
    await expect(previews(page).locator("h1")).toHaveText(
      articles
        .slice(0, 5)
        .reverse()
        .map((a) => a.title),
    );

    await pageLink(page, 1).locator(".page-link").click();

    await expect(page).toHaveURL(`/tag/${tag}`);
    await expect(pageLink(page, 1)).toHaveClass(/\bactive\b/);
    await expect(previews(page).locator("h1")).toHaveText(
      articles
        .slice(5)
        .reverse()
        .map((a) => a.title),
    );
  });

  test("?page=N の URL を直接開くと、そのページを出す", async ({ page }) => {
    await page.goto(`/tag/${tag}?page=2`);

    await expect(pageLink(page, 2)).toHaveClass(/\bactive\b/);
    await expect(previews(page)).toHaveCount(5);
  });

  test("2ページ目から Global Feed に切り替えると、URL は / になり、1ページ目に戻る", async ({
    page,
  }) => {
    await page.goto(`/tag/${tag}?page=2`);
    await expect(pageLink(page, 2)).toHaveClass(/\bactive\b/);

    await tab(page, "Global Feed").click();

    await expect(page).toHaveURL("/");
    await expect(tab(page, "Global Feed")).toHaveClass(/\bactive\b/);
    await expect(tab(page, tag)).toHaveCount(0);
    await expect(pageLink(page, 1)).toHaveClass(/\bactive\b/);
  });
});

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("Your Feed を押すと /?feed=following に移り、フォローした人の記事を出す。ページを押しても feed は残る", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const articles = await createArticles(author.request, baseURL!, 11);
    await author.close();
    await follow(page.request, baseURL!, author.username);

    await page.goto("/");
    await waitForAuthState(page, "authenticated");
    await expect(tab(page, "Your Feed")).toHaveAttribute(
      "href",
      "/?feed=following",
    );

    await tab(page, "Your Feed").click();

    await expect(page).toHaveURL("/?feed=following");
    await expect(tab(page, "Your Feed")).toHaveClass(/\bactive\b/);
    await expect(tab(page, "Global Feed")).not.toHaveClass(/\bactive\b/);
    await expect(previews(page).locator("h1")).toHaveText(
      articles
        .slice(1)
        .reverse()
        .map((a) => a.title),
    );

    await pageLink(page, 2).locator(".page-link").click();

    await expect(page).toHaveURL("/?feed=following&page=2");
    await expect(tab(page, "Your Feed")).toHaveClass(/\bactive\b/);
    await expect(pageLink(page, 2)).toHaveClass(/\bactive\b/);
    await expect(previews(page).first().locator("h1")).toHaveText(
      articles[0]!.title,
    );
  });

  test("2ページ目から Global Feed と Your Feed を切り替えると、page のない URL に移り、1ページ目に戻る", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    await createArticles(author.request, baseURL!, 11);
    await author.close();
    await follow(page.request, baseURL!, author.username);

    await page.goto("/?page=2");
    await waitForAuthState(page, "authenticated");
    await expect(pageLink(page, 2)).toHaveClass(/\bactive\b/);

    await tab(page, "Your Feed").click();

    await expect(page).toHaveURL("/?feed=following");
    await expect(tab(page, "Your Feed")).toHaveClass(/\bactive\b/);
    await expect(pageLink(page, 1)).toHaveClass(/\bactive\b/);

    await pageLink(page, 2).locator(".page-link").click();
    await expect(page).toHaveURL("/?feed=following&page=2");

    await tab(page, "Global Feed").click();

    await expect(page).toHaveURL("/");
    await expect(tab(page, "Global Feed")).toHaveClass(/\bactive\b/);
    await expect(tab(page, "Your Feed")).not.toHaveClass(/\bactive\b/);
    await expect(pageLink(page, 1)).toHaveClass(/\bactive\b/);
  });
});

test("誰もフォローしていなければ、Your Feed に空であることと Global Feed へのリンクを出す", async ({
  browser,
  baseURL,
}) => {
  const { page, close } = await signInAsNewUser(browser, baseURL!);

  await page.goto("/?feed=following");

  const empty = page.locator(".empty-feed-message");
  await expect(empty).toContainText("Your feed is empty");
  await expect(empty.locator('a[href="/"]')).toBeVisible();
  await expect(previews(page)).toHaveCount(0);
  await expect(page.locator(".pagination")).toHaveCount(0);
  await close();
});
