import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { formatDate } from "./date.ts";

/** プレビューに出す記事の項目。API の一覧の記事は、この形を満たす。 */
export interface ArticlePreviewItem {
  slug: string;
  title: string;
  description: string;
  tagList: string[];
  createdAt: string;
  author: { username: string };
}

/** 記事のプレビュー。favoriteButton は、日付の右に置くお気に入りのボタン。 */
export function ArticlePreview({
  article,
  favoriteButton,
}: {
  article: ArticlePreviewItem;
  favoriteButton: ReactNode;
}) {
  const author = { username: article.author.username };
  return (
    <div className="article-preview">
      <div className="article-meta">
        <Link to="/profile/$username" params={author}>
          <img src="/default-avatar.svg" alt="" />
        </Link>
        <div className="info">
          <Link to="/profile/$username" params={author} className="author">
            {article.author.username}
          </Link>
          <span className="date">{formatDate(article.createdAt)}</span>
        </div>
        {favoriteButton}
      </div>
      <Link
        to="/article/$slug"
        params={{ slug: article.slug }}
        className="preview-link"
      >
        <h1>{article.title}</h1>
        <p>{article.description}</p>
        <span>Read more...</span>
        <ul className="tag-list">
          {article.tagList.map((tag) => (
            <li key={tag} className="tag-default tag-pill tag-outline">
              {tag}
            </li>
          ))}
        </ul>
      </Link>
    </div>
  );
}
