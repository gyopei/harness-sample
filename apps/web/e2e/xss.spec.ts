import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  changeUsername,
  createArticle,
  createComment,
  signInAsNewUser,
  uniqueTag,
} from "./helpers/data.ts";

/**
 * 利用者が入力した文字列に入れたスクリプトが、画面で実行されないことを確かめる。
 * 攻撃の文字列は API で直接入れる。画面の入力欄の検証を通らない経路で入れられるため。
 * すべての攻撃の手口を確かめるものではない。網羅するのではなく、HTML の文字列を差し込む経路ができたことに気づくためのもの。
 */

/** HTML として描画されると、スクリプトを実行する文字列。 */
const htmlPayloads = [
  "<script>alert(1)</script>",
  '<img src=x onerror="alert(1)">',
  '<svg onload="alert(1)">',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<a href="javascript:alert(1)">click me</a>',
  '<div onmouseover="alert(1)">hover me</div>',
];

/** ダイアログ（alert など）が開いたかを記録する。開いたものは閉じる。 */
function watchDialogs(page: Page): { opened: () => boolean } {
  let opened = false;
  page.on("dialog", async (dialog) => {
    opened = true;
    await dialog.dismiss();
  });
  return { opened: () => opened };
}

/** root の中に、攻撃の文字列から作られうる要素と属性がないことを確かめる。 */
async function expectNoInjectedElements(root: Locator): Promise<void> {
  await expect(
    root.locator("script, img:not([src$='default-avatar.svg']), svg, iframe"),
  ).toHaveCount(0);
  for (const handler of ["onerror", "onload", "onmouseover", "onclick"]) {
    await expect(root.locator(`[${handler}]`)).toHaveCount(0);
  }
  await expect(root.locator('[href^="javascript:" i]')).toHaveCount(0);
}

test.describe("記事の本文", () => {
  for (const payload of htmlPayloads) {
    test(`本文の生の HTML（${payload}）を描画しない`, async ({
      page,
      browser,
      baseURL,
    }) => {
      const author = await signInAsNewUser(browser, baseURL!);
      const article = await createArticle(author.request, baseURL!, {
        body: `Before payload: ${payload} After payload`,
      });
      await author.close();
      const dialogs = watchDialogs(page);

      await page.goto(`/article/${article.slug}`);

      const content = page.locator(".article-content");
      await expect(content).toContainText("Before payload:");
      await expect(content).toContainText("After payload");
      await expectNoInjectedElements(page.locator(".article-page"));
      expect(dialogs.opened()).toBe(false);
    });
  }

  for (const url of [
    "javascript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
  ]) {
    test(`Markdown のリンクの URL（${url}）を、リンク先にしない`, async ({
      page,
      browser,
      baseURL,
    }) => {
      const author = await signInAsNewUser(browser, baseURL!);
      const article = await createArticle(author.request, baseURL!, {
        body: `[click me](<${url}>)`,
      });
      await author.close();
      const dialogs = watchDialogs(page);

      await page.goto(`/article/${article.slug}`);

      const link = page.locator(".article-content a", { hasText: "click me" });
      await expect(link).toHaveAttribute("href", "");
      await expectNoInjectedElements(page.locator(".article-page"));
      await link.click();
      expect(dialogs.opened()).toBe(false);
    });
  }

  test("Markdown の画像は読み込まず、alt の文字（空なら URL）のリンクにする", async ({
    page,
    browser,
    baseURL,
  }) => {
    const author = await signInAsNewUser(browser, baseURL!);
    const article = await createArticle(author.request, baseURL!, {
      body: [
        "![tracker](https://tracker.example/p.gif)",
        "![](https://tracker.example/empty-alt.gif)",
        "![script](javascript:alert(1))",
      ].join("\n\n"),
    });
    await author.close();
    const requested: string[] = [];
    await page.route("https://tracker.example/**", (route) => {
      requested.push(route.request().url());
      return route.abort();
    });

    await page.goto(`/article/${article.slug}`);

    const links = page.locator(".article-content a");
    await expect(links).toHaveText([
      "tracker",
      "https://tracker.example/empty-alt.gif",
      "script",
    ]);
    await expect(links.nth(0)).toHaveAttribute(
      "href",
      "https://tracker.example/p.gif",
    );
    await expect(links.nth(1)).toHaveAttribute(
      "href",
      "https://tracker.example/empty-alt.gif",
    );
    await expect(links.nth(2)).toHaveAttribute("href", "");
    await expect(page.locator(".article-content img")).toHaveCount(0);
    await expectNoInjectedElements(page.locator(".article-page"));
    expect(requested).toEqual([]);
  });
});

test("記事の題とコメントの HTML を、文字のまま出す", async ({
  page,
  browser,
  baseURL,
}) => {
  const payload = '<img src=x onerror="alert(1)">';
  const author = await signInAsNewUser(browser, baseURL!);
  const article = await createArticle(author.request, baseURL!, {
    title: `title ${payload}`,
  });
  await createComment(author.request, baseURL!, article.slug, payload);
  await author.close();
  const dialogs = watchDialogs(page);

  await page.goto(`/article/${article.slug}`);

  await expect(page.locator(".article-page .banner h1")).toHaveText(
    `title ${payload}`,
  );
  await expect(page.locator(".card:not(.comment-form) .card-text")).toHaveText(
    payload,
  );
  await expectNoInjectedElements(page.locator(".article-page"));
  expect(dialogs.opened()).toBe(false);
});

test("プロフィールのユーザー名の HTML を、記事の著者とコメントの投稿者に文字のまま出す", async ({
  page,
  browser,
  baseURL,
}) => {
  const payload = `<img src=x onerror=alert(1)>${Math.random().toString(36).slice(2, 8)}`;
  const author = await signInAsNewUser(browser, baseURL!);
  const article = await createArticle(author.request, baseURL!);
  await createComment(author.request, baseURL!, article.slug, "comment");
  await changeUsername(author.request, baseURL!, payload);
  await author.close();
  const dialogs = watchDialogs(page);

  await page.goto(`/article/${article.slug}`);

  await expect(page.locator(".article-page .banner .author")).toHaveText(
    payload,
  );
  await expect(
    page.locator(".card:not(.comment-form) .comment-author").last(),
  ).toHaveText(payload);
  await expectNoInjectedElements(page.locator(".article-page"));
  expect(dialogs.opened()).toBe(false);
});

test("記事の説明の HTML を、一覧のプレビューに文字のまま出す", async ({
  page,
  browser,
  baseURL,
}) => {
  const payload = '<img src=x onerror="alert(1)">';
  const tag = uniqueTag();
  const author = await signInAsNewUser(browser, baseURL!);
  await createArticle(author.request, baseURL!, {
    description: `Before: ${payload} After`,
    tagList: [tag],
  });
  await author.close();
  const dialogs = watchDialogs(page);

  await page.goto(`/tag/${tag}`);

  const preview = page.locator(".article-preview");
  await expect(preview.locator(".preview-link p")).toHaveText(
    `Before: ${payload} After`,
  );
  await expectNoInjectedElements(preview);
  expect(dialogs.opened()).toBe(false);
});
