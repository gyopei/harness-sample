/** プレビューに出す記事の項目。API の一覧の記事は、この形を満たす。 */
export interface ArticlePreviewItem {
  slug: string;
  title: string;
  description: string;
  tagList: string[];
  createdAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: { username: string };
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

/**
 * 一覧の記事1件。♡ボタンは数を出すだけで、押しても何もしない。
 * 記事とプロフィールの画面はまだないので、リンクは画面ごと移る `<a>` にしている。
 */
export function ArticlePreview({ article }: { article: ArticlePreviewItem }) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  return (
    <div className="article-preview">
      <div className="article-meta">
        <a href={profile}>
          <img src="/default-avatar.svg" alt="" />
        </a>
        <div className="info">
          <a href={profile} className="author">
            {article.author.username}
          </a>
          <span className="date">
            {dateFormat.format(new Date(article.createdAt))}
          </span>
        </div>
        <button
          type="button"
          className={`btn btn-sm pull-xs-right ${article.favorited ? "btn-primary" : "btn-outline-primary"}`}
        >
          <i className="ion-heart"></i> {article.favoritesCount}
        </button>
      </div>
      <a
        href={`/article/${encodeURIComponent(article.slug)}`}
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
      </a>
    </div>
  );
}
