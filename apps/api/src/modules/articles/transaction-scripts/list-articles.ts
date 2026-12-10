import {
  listArticles as listArticleRows,
  type ArticleSummary,
  type Db,
} from "../repositories/articles.ts";

type Page = { limit: number; offset?: number };
type ArticleList = { articles: ArticleSummary[]; articlesCount: number };

/** 記事を、tag、author、favorited で絞って新しい順に返す。viewerId の人から見た favorited と author.following を添える。 */
export async function listArticles(
  db: Db,
  viewerId: number | null,
  query: Page & { tag?: string; author?: string; favorited?: string },
): Promise<ArticleList> {
  const { limit, offset = 0, ...filter } = query;
  return listArticleRows(db, viewerId, filter, { limit, offset });
}

/** userId の人がフォローしている人の記事を、新しい順に返す。 */
export async function listFeed(
  db: Db,
  userId: number,
  page: Page,
): Promise<ArticleList> {
  const { limit, offset = 0 } = page;
  return listArticleRows(db, userId, { followedBy: userId }, { limit, offset });
}
