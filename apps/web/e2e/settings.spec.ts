import { expect, test, type Page } from "@playwright/test";
import {
  createArticle,
  createComment,
  signInAsNewUser,
} from "./helpers/data.ts";
import { getCurrentUser, waitForAuthState } from "./helpers/debug.ts";

// ログアウトとユーザー名の変更は、セットアップの利用者のセッションとユーザー名を変えてしまう。どのテストも新しい利用者で始める

const usernameInput = (page: Page) => page.locator('input[name="username"]');
const bioInput = (page: Page) => page.locator('textarea[name="bio"]');
const updateButton = (page: Page) =>
  page.locator('button[type="submit"]', { hasText: "Update Settings" });

test("設定の画面に、今のユーザー名、空の bio、変えられないメールアドレスを出し、画像の入力欄は出さない", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;
  const current = await getCurrentUser(page);

  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");

  await expect(page.locator(".settings-page h1")).toHaveText("Your Settings");
  await expect(usernameInput(page)).toHaveValue(user.username);
  await expect(bioInput(page)).toHaveValue("");
  const email = page.locator('input[name="email"]');
  await expect(email).toHaveValue(current!.email);
  await expect(email).not.toBeEditable();
  await expect(page.locator('input[name="image"]')).toHaveCount(0);
  await expect(page.locator('input[name="password"]')).toHaveCount(0);
  await user.close();
});

test("bio を書いて Update Settings を押すと、自分のプロフィールに移って bio を出す。設定の画面を開き直すと、書いた bio が入っている", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;
  const bio = `bio ${Date.now()}`;

  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");
  await bioInput(page).fill(bio);
  await updateButton(page).click();

  await expect(page).toHaveURL(`/profile/${user.username}`);
  await expect(page.locator(".user-info p")).toHaveText(bio);

  await page.click('nav.navbar a[href="/settings"]');
  await expect(bioInput(page)).toHaveValue(bio);
  await user.close();
});

test("ユーザー名を変えて Update Settings を押すと、新しいユーザー名のプロフィールに移り、ヘッダーも新しいユーザー名になる", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;
  const renamed = `${user.username}-r`;

  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");
  await usernameInput(page).fill(renamed);
  await updateButton(page).click();

  await expect(page).toHaveURL(`/profile/${renamed}`);
  await expect(page.locator(".user-info h4")).toHaveText(renamed);
  await expect(
    page.locator(`nav.navbar a[href="/profile/${renamed}"]`),
  ).toContainText(renamed);
  await expect(
    page.locator(`nav.navbar a[href="/profile/${user.username}"]`),
  ).toHaveCount(0);
  await user.close();
});

test("ユーザー名を空にして Update Settings を押すと、設定の画面に留まり、エラーを出す", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;

  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");
  await usernameInput(page).fill("");
  await updateButton(page).click();

  await expect(page.locator(".settings-page ul.error-messages")).toContainText(
    "username",
  );
  await expect(page).toHaveURL("/settings");
  await user.close();
});

test("bio が null の人のプロフィールに、null の文字を出さない", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;

  await page.goto(`/profile/${user.username}`);
  await waitForAuthState(page, "authenticated");

  await expect(page.locator(".user-info h4")).toHaveText(user.username);
  await expect(page.locator(".user-info")).not.toContainText("null");
  await user.close();
});

test("bio を消して Update Settings を押すと、プロフィールに bio を出さない", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;
  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");
  await bioInput(page).fill(`bio ${Date.now()}`);
  await updateButton(page).click();
  await expect(page).toHaveURL(`/profile/${user.username}`);

  await page.click('nav.navbar a[href="/settings"]');
  await bioInput(page).fill("");
  await updateButton(page).click();

  await expect(page).toHaveURL(`/profile/${user.username}`);
  await expect(page.locator(".user-info h4")).toHaveText(user.username);
  await expect(page.locator(".user-info p")).toHaveCount(0);
  await expect(page.locator(".user-info")).not.toContainText("null");
  await user.close();
});

test("アバターは、ヘッダー、プロフィール、記事の一覧と詳細、コメントのどこでも既定の画像", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;
  const article = await createArticle(user.request, baseURL!);
  await createComment(user.request, baseURL!, article.slug, "comment");
  const defaultAvatar = /^\/default-avatar\.svg$/;

  await page.goto(`/profile/${user.username}`);
  await waitForAuthState(page, "authenticated");
  await expect(page.locator("nav.navbar img.user-pic")).toHaveAttribute(
    "src",
    defaultAvatar,
  );
  await expect(page.locator(".user-info img.user-img")).toHaveAttribute(
    "src",
    defaultAvatar,
  );
  await expect(
    page.locator(".article-preview .article-meta img"),
  ).toHaveAttribute("src", defaultAvatar);

  await page.goto(`/article/${article.slug}`);
  const metaImages = page.locator(".article-meta img");
  await expect(metaImages.first()).toBeVisible();
  for (const img of await metaImages.all()) {
    await expect(img).toHaveAttribute("src", defaultAvatar);
  }
  const commentImages = page.locator("img.comment-author-img");
  await expect(commentImages).toHaveCount(2);
  for (const img of await commentImages.all()) {
    await expect(img).toHaveAttribute("src", defaultAvatar);
  }
  await user.close();
});

test("Or click here to logout. を押すと、IdP のログアウトを経てホームに戻り、ログインしていない状態になる。読み込み直してもログインしていない", async ({
  browser,
  baseURL,
}) => {
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;
  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");

  const idpLogout = page.waitForRequest(/\/default\/endsession\?/);
  await page
    .locator("button.btn-outline-danger", {
      hasText: "Or click here to logout.",
    })
    .click();
  await idpLogout;

  await expect(page).toHaveURL("/");
  await waitForAuthState(page, "unauthenticated");
  await expect(page.locator('nav.navbar a[href="/login"]')).toBeVisible();
  await expect(
    page.locator(`nav.navbar a[href="/profile/${user.username}"]`),
  ).toHaveCount(0);

  await page.reload();
  await waitForAuthState(page, "unauthenticated");

  // 設定の画面は履歴から置き換わっているので、戻ってもログインへ送られない
  await page.goBack();
  await expect(page).toHaveURL("/");
  await user.close();
});
