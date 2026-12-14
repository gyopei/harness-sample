import type { ReactNode } from "react";
import { ArticlePreview } from "../components/article-preview.tsx";
import type { ArticleListItem } from "./articles.ts";
import { FavoriteButton } from "./social-buttons.tsx";

/**
 * 記事のプレビューを、お気に入りのボタンを付けて並べる。
 * 記事がなければ empty を出し、あれば最後に footer（ページングなど）を出す。
 */
export function ArticleList({
  articles,
  empty,
  footer,
}: {
  articles: ArticleListItem[];
  empty: ReactNode;
  footer: ReactNode;
}) {
  if (articles.length === 0) return empty;
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview
          key={article.slug}
          article={article}
          favoriteButton={
            <FavoriteButton article={article} variant="preview" />
          }
        />
      ))}
      {footer}
    </>
  );
}
