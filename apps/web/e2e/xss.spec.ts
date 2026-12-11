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

test("本文の生の HTML を要素にせず文字のまま出し、GFM の拡張も描画しない", async ({
  page,
  browser,
  baseURL,
}) => {
  const author = await signInAsNewUser(browser, baseURL!);
  const article = await createArticle(author.request, baseURL!, {
    body: [
      ...htmlPayloads,
      "~~struck~~",
      "| a | b |\n|---|---|\n| 1 | 2 |",
    ].join("\n\n"),
  });
  await author.close();
  const dialogs = watchDialogs(page);

  await page.goto(`/article/${article.slug}`);

  const content = page.locator(".article-content");
  for (const payload of htmlPayloads) {
    await expect(content).toContainText(payload);
  }
  await expect(content).toContainText("~~struck~~");
  await expect(content.locator("del, table")).toHaveCount(0);
  await expectNoInjectedElements(page.locator(".article-page"));
  expect(dialogs.opened()).toBe(false);
});

test("本文の Markdown のリンクと画像の危ない URL をリンク先にせず、画像は読み込まずに alt の文字（空なら URL）のリンクにする。リンクの中の画像は文字だけにし、alt も URL も空なら何も出さない", async ({
  page,
  browser,
  baseURL,
}) => {
  const author = await signInAsNewUser(browser, baseURL!);
  const article = await createArticle(author.request, baseURL!, {
    body: [
      "[javascript](javascript:alert(1))",
      "[vbscript](vbscript:msgbox(1))",
      "[data](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)",
      "![tracker](https://tracker.example/p.gif)",
      "![](https://tracker.example/empty-alt.gif)",
      "![image script](javascript:alert(1))",
      "[![badge](https://tracker.example/badge.svg)](https://ci.example/)",
      "![](javascript:alert(1))",
    ].join("\n\n"),
  });
  await author.close();
  const requested: string[] = [];
  await page.route("https://tracker.example/**", (route) => {
    requested.push(route.request().url());
    return route.abort();
  });

  await page.goto(`/article/${article.slug}`);

  const link = (text: string) =>
    page
      .locator(".article-content")
      .getByRole("link", { name: text, exact: true });
  for (const text of ["javascript", "vbscript", "data", "image script"]) {
    await expect(link(text)).toHaveAttribute("href", "");
  }
  await expect(link("tracker")).toHaveAttribute(
    "href",
    "https://tracker.example/p.gif",
  );
  await expect(link("https://tracker.example/empty-alt.gif")).toHaveAttribute(
    "href",
    "https://tracker.example/empty-alt.gif",
  );
  await expect(link("badge")).toHaveAttribute("href", "https://ci.example/");
  await expect(page.locator(".article-content a a")).toHaveCount(0);
  await expect(page.locator(".article-content a")).toHaveCount(7);
  await expect(page.locator(".article-content img")).toHaveCount(0);
  await expectNoInjectedElements(page.locator(".article-page"));
  expect(requested).toEqual([]);
});

test("記事の題、説明、コメント、プロフィールのユーザー名の HTML を、文字のまま出す", async ({
  page,
  browser,
  baseURL,
}) => {
  const payload = '<img src=x onerror="alert(1)">';
  const username = `<img src=x onerror=alert(1)>${Math.random().toString(36).slice(2, 8)}`;
  const author = await signInAsNewUser(browser, baseURL!);
  const tag = uniqueTag();
  const article = await createArticle(author.request, baseURL!, {
    title: `title ${payload}`,
    description: `description ${payload}`,
    tagList: [tag],
  });
  await createComment(author.request, baseURL!, article.slug, payload);
  await changeUsername(author.request, baseURL!, username);
  await author.close();
  const dialogs = watchDialogs(page);

  await page.goto(`/article/${article.slug}`);

  const banner = page.locator(".article-page .banner");
  await expect(banner.locator("h1")).toHaveText(`title ${payload}`);
  await expect(banner.locator(".author")).toHaveText(username);
  const comment = page.locator(".card:not(.comment-form)");
  await expect(comment.locator(".card-text")).toHaveText(payload);
  await expect(comment.locator(".comment-author").last()).toHaveText(username);
  await expectNoInjectedElements(page.locator(".article-page"));
  expect(dialogs.opened()).toBe(false);

  await page.goto(`/tag/${tag}`);

  const preview = page.locator(".article-preview");
  await expect(preview.locator(".preview-link p")).toHaveText(
    `description ${payload}`,
  );
  await expectNoInjectedElements(preview);
  expect(dialogs.opened()).toBe(false);
});
