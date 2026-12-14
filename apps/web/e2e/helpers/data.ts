import type { APIRequestContext, Browser, Page } from "@playwright/test";
import { signInAtIdp, uniqueIdpUser } from "./auth.ts";
import { getCurrentUser, waitForAuthState } from "./debug.ts";

/** 模擬の IdP でログインした、セットアップの利用者とは別の利用者。page と request は、その利用者の Cookie を使う。 */
export interface OtherUser {
  username: string;
  page: Page;
  request: APIRequestContext;
  close(): Promise<void>;
}

/** 新しいブラウザのコンテキストで、新しい利用者としてログインする。使い終わったら close する。 */
export async function signInAsNewUser(
  browser: Browser,
  baseURL: string,
): Promise<OtherUser> {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.goto("/login");
  await signInAtIdp(page, uniqueIdpUser());
  await waitForAuthState(page, "authenticated");
  const user = await getCurrentUser(page);
  return {
    username: user!.username,
    page,
    request: context.request,
    close: () => context.close(),
  };
}

export interface CreatedArticle {
  slug: string;
  title: string;
  description: string;
  tagList: string[];
  createdAt: string;
}

/** 作る記事の項目。渡さなかった項目は、ほかの記事と重ならない値で埋める。 */
export interface ArticleFields {
  title?: string;
  description?: string;
  body?: string;
  tagList?: string[];
}

/** request の利用者として、記事を1件作る。 */
export async function createArticle(
  request: APIRequestContext,
  baseURL: string,
  fields: ArticleFields = {},
): Promise<CreatedArticle> {
  const id = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const response = await request.post("/api/articles", {
    headers: { origin: new URL(baseURL).origin },
    data: {
      article: {
        title: `e2e ${id}`,
        description: `description of e2e ${id}`,
        body: "body",
        tagList: [],
        ...fields,
      },
    },
  });
  if (response.status() !== 201) {
    throw new Error(`記事を作れない: ${response.status()}`);
  }
  const { article } = (await response.json()) as { article: CreatedArticle };
  return article;
}

/** request の利用者として、記事を count 件作る。古い順に作り、作った順に返す。 */
export async function createArticles(
  request: APIRequestContext,
  baseURL: string,
  count: number,
  tagList: string[] = [],
): Promise<CreatedArticle[]> {
  const id = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const created: CreatedArticle[] = [];
  for (let i = 1; i <= count; i++) {
    created.push(
      await createArticle(request, baseURL, {
        title: `e2e ${id} ${i}`,
        description: `description of e2e ${id} ${i}`,
        tagList,
      }),
    );
  }
  return created;
}

/** request の利用者として、slug の記事にコメントを投稿する。 */
export async function createComment(
  request: APIRequestContext,
  baseURL: string,
  slug: string,
  body: string,
): Promise<{ id: number; body: string; createdAt: string }> {
  const response = await request.post(
    `/api/articles/${encodeURIComponent(slug)}/comments`,
    {
      headers: { origin: new URL(baseURL).origin },
      data: { comment: { body } },
    },
  );
  if (response.status() !== 201) {
    throw new Error(`コメントを投稿できない: ${response.status()}`);
  }
  const { comment } = (await response.json()) as {
    comment: { id: number; body: string; createdAt: string };
  };
  return comment;
}

/** request の利用者のユーザー名を username に変える。 */
export async function changeUsername(
  request: APIRequestContext,
  baseURL: string,
  username: string,
): Promise<void> {
  const response = await request.put("/api/user", {
    headers: { origin: new URL(baseURL).origin },
    data: { user: { username } },
  });
  if (response.status() !== 200) {
    throw new Error(`ユーザー名を変えられない: ${response.status()}`);
  }
}

/** request の利用者として、username の人をフォローする。 */
export async function follow(
  request: APIRequestContext,
  baseURL: string,
  username: string,
): Promise<void> {
  const response = await request.post(
    `/api/profiles/${encodeURIComponent(username)}/follow`,
    { headers: { origin: new URL(baseURL).origin } },
  );
  if (response.status() !== 200) {
    throw new Error(`フォローできない: ${response.status()}`);
  }
}

/** request の利用者として、slug の記事をお気に入りにする。 */
export async function favorite(
  request: APIRequestContext,
  baseURL: string,
  slug: string,
): Promise<void> {
  const response = await request.post(
    `/api/articles/${encodeURIComponent(slug)}/favorite`,
    { headers: { origin: new URL(baseURL).origin } },
  );
  if (response.status() !== 200) {
    throw new Error(`お気に入りにできない: ${response.status()}`);
  }
}

/** テストごとに違うタグの名前を作る。 */
export function uniqueTag(): string {
  return `e2e-${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
}
