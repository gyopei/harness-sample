import { expect, test, type Page, type Route } from "@playwright/test";
import { idpSignInUrl, loggedInState } from "./helpers/auth.ts";
import { createArticle, signInAsNewUser } from "./helpers/data.ts";
import { waitForAuthState } from "./helpers/debug.ts";

// API のエラーごとの画面の見え方を確かめる。エラーから文言への変換は単体テストで確かめるので、ここでは文言の一部だけを見る

/** method のリクエストだけを status と body で返し、ほかはそのまま api に通す。 */
function respondTo(method: string, status: number, body: object) {
  return (route: Route) =>
    route.request().method() === method
      ? route.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify(body),
        })
      : route.fallback();
}

/** method のリクエストだけを通信エラーにし、ほかはそのまま api に通す。 */
function abort(method: string) {
  return (route: Route) =>
    route.request().method() === method
      ? route.abort("internetdisconnected")
      : route.fallback();
}

const errorMessages = (page: Page) => page.locator("ul.error-messages");
const header = (page: Page) => page.locator("nav.navbar");

test("存在しない記事とプロフィールを開くと、ヘッダーを残したまま、見つからないことを出す", async ({
  page,
}) => {
  await page.goto("/article/no-such-article-e2e");
  await waitForAuthState(page, "unauthenticated");
  await expect(errorMessages(page)).toContainText("could not be found");
  await expect(header(page)).toBeVisible();

  await page.goto("/profile/no-such-user-e2e");
  await expect(errorMessages(page)).toContainText("could not be found");
  await expect(header(page)).toBeVisible();
});

test("画面のデータの読み込みが 5xx なら、ヘッダーを残したまま、サーバーのエラーを出す", async ({
  page,
  browser,
  baseURL,
}) => {
  const author = await signInAsNewUser(browser, baseURL!);
  const { slug } = await createArticle(author.request, baseURL!);
  await author.close();
  await page.route(
    `**/api/articles/${slug}`,
    respondTo("GET", 500, { errors: { server: ["is unavailable"] } }),
  );

  await page.goto(`/article/${slug}`);

  await expect(errorMessages(page)).toContainText("Something went wrong");
  await expect(header(page)).toBeVisible();
});

test("画面のデータの読み込みが通信エラーなら、ヘッダーを残したまま、つながらないことを出す", async ({
  page,
}) => {
  await page.route((url) => url.pathname === "/api/articles", abort("GET"));

  await page.goto("/");

  await expect(errorMessages(page)).toContainText("Unable to connect");
  await expect(header(page)).toBeVisible();
});

test("設定の更新が 409 なら、フォームに「項目名 メッセージ」で出し、入力を残す", async ({
  browser,
  baseURL,
}) => {
  const other = await signInAsNewUser(browser, baseURL!);
  await other.close();
  const user = await signInAsNewUser(browser, baseURL!);
  const { page } = user;

  await page.goto("/settings");
  await waitForAuthState(page, "authenticated");
  await page.locator('input[name="username"]').fill(other.username);
  await page.click('button:has-text("Update Settings")');

  await expect(errorMessages(page)).toContainText("username");
  await expect(page).toHaveURL("/settings");
  await expect(page.locator('input[name="username"]')).toHaveValue(
    other.username,
  );
  await user.close();
});

test.describe("ログイン済み", () => {
  test.use({ storageState: loggedInState });

  test("記事の作成が 422 なら、フォームに「項目名 メッセージ」で出し、入力を残す", async ({
    page,
  }) => {
    await page.goto("/editor");
    await waitForAuthState(page, "authenticated");
    await page.fill('input[name="description"]', "kept description");
    await page.click('button:has-text("Publish Article")');

    await expect(errorMessages(page)).toContainText("title");
    await expect(page).toHaveURL("/editor");
    await expect(page.locator('input[name="description"]')).toHaveValue(
      "kept description",
    );
  });

  test("操作中に 401 が返ると、ログインの画面を通って IdP のログインの画面へ移る", async ({
    page,
    baseURL,
  }) => {
    const { slug } = await createArticle(page.request, baseURL!);
    await page.route(
      `**/api/articles/${slug}/comments`,
      respondTo("POST", 401, { errors: { session: ["is invalid"] } }),
    );

    await page.goto(`/article/${slug}`);
    await waitForAuthState(page, "authenticated");
    await page.fill('textarea[placeholder="Write a comment..."]', "hello");
    await page.click('button:has-text("Post Comment")');

    await expect(page).toHaveURL(idpSignInUrl);
  });

  test("画面のデータの読み込みで 401 が返っても、ログインの画面を通って IdP のログインの画面へ移る", async ({
    page,
  }) => {
    await page.route(
      (url) => url.pathname === "/api/articles/feed",
      respondTo("GET", 401, { errors: { session: ["is invalid"] } }),
    );

    await page.goto("/");
    await waitForAuthState(page, "authenticated");
    await page.click('a:has-text("Your Feed")');

    await expect(page).toHaveURL(idpSignInUrl);
  });

  test("記事の更新が 403 なら、フォームに権限がないことを出し、入力を残す", async ({
    page,
    baseURL,
  }) => {
    const { slug } = await createArticle(page.request, baseURL!);
    await page.route(
      `**/api/articles/${slug}`,
      respondTo("PUT", 403, { errors: { article: ["forbidden"] } }),
    );

    await page.goto(`/editor/${slug}`);
    await waitForAuthState(page, "authenticated");
    await page.fill('input[name="title"]', "edited title");
    await page.click('button:has-text("Publish Article")');

    await expect(errorMessages(page)).toContainText(
      "You do not have permission",
    );
    await expect(page).toHaveURL(`/editor/${slug}`);
    await expect(page.locator('input[name="title"]')).toHaveValue(
      "edited title",
    );
  });

  test("設定の更新が 5xx なら、フォームにサーバーのエラーを出し、入力を残す", async ({
    page,
  }) => {
    await page.route(
      "**/api/user",
      respondTo("PUT", 500, { errors: { server: ["is unavailable"] } }),
    );

    await page.goto("/settings");
    await waitForAuthState(page, "authenticated");
    await page.fill('textarea[name="bio"]', "kept bio");
    await page.click('button:has-text("Update Settings")');

    await expect(errorMessages(page)).toContainText("Something went wrong");
    await expect(page).toHaveURL("/settings");
    await expect(page.locator('textarea[name="bio"]')).toHaveValue("kept bio");
  });

  test("コメントの投稿が通信エラーなら、つながらないことを出し、入力を残す", async ({
    page,
    baseURL,
  }) => {
    const { slug } = await createArticle(page.request, baseURL!);
    await page.route(`**/api/articles/${slug}/comments`, abort("POST"));

    await page.goto(`/article/${slug}`);
    await waitForAuthState(page, "authenticated");
    const form = page.locator('textarea[placeholder="Write a comment..."]');
    await form.fill("kept comment");
    await page.click('button:has-text("Post Comment")');

    await expect(errorMessages(page)).toContainText("Unable to connect");
    await expect(form).toHaveValue("kept comment");
  });

  test("フォローが 403 なら、ボタンを Follow のまま、権限がないことを出す", async ({
    page,
    browser,
    baseURL,
  }) => {
    const other = await signInAsNewUser(browser, baseURL!);
    await other.close();
    await page.route(
      `**/api/profiles/${other.username}/follow`,
      respondTo("POST", 403, { errors: { profile: ["forbidden"] } }),
    );

    await page.goto(`/profile/${other.username}`);
    await waitForAuthState(page, "authenticated");
    // 名前の先頭にアイコンの文字が入る。大文字の F で、Unfollow とは分ける
    const follow = page.getByRole("button", {
      name: new RegExp(`Follow ${other.username}$`),
    });
    await follow.click();

    await expect(errorMessages(page)).toContainText(
      "You do not have permission",
    );
    await expect(follow).toBeVisible();
  });
});
