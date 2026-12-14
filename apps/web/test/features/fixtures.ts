import type { Article } from "../../src/features/articles.ts";

/** slug と著者だけを決めた記事。ほかの項目は固定の値。 */
export function article(slug: string, author: string): Article {
  return {
    slug,
    title: `title of ${slug}`,
    description: `description of ${slug}`,
    body: `body of ${slug}`,
    tagList: [],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    favorited: false,
    favoritesCount: 0,
    author: { username: author, bio: null, following: false },
  };
}

/** 一覧の応答の記事。本文を持たない。 */
export function listItem(article: Article) {
  const item: Partial<Article> = { ...article };
  delete item.body;
  return item as Omit<Article, "body">;
}
