import type { ReactNode } from "react";
import { ArticlePreview } from "../components/article-preview.tsx";
import { Pagination } from "../components/pagination.tsx";
import type { ArticleListItem } from "../features/articles.ts";
import { pageCount } from "./home-search.ts";
import { FavoriteButton } from "./social-buttons.tsx";

/** 記事のプレビューの一覧とページング。記事がなければ empty を出す。ホームとプロフィールで使う。 */
export function ArticleList({
  data,
  page,
  empty,
}: {
  data: { articles: ArticleListItem[]; articlesCount: number };
  page: number | undefined;
  empty: ReactNode;
}) {
  if (data.articles.length === 0) return empty;
  return (
    <>
      {data.articles.map((article) => (
        <ArticlePreview
          key={article.slug}
          article={article}
          favoriteButton={
            <FavoriteButton article={article} variant="preview" />
          }
        />
      ))}
      <Pagination
        pageCount={pageCount(data.articlesCount)}
        current={page ?? 1}
      />
    </>
  );
}
