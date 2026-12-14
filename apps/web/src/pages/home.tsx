import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { useAuth } from "../auth/auth.tsx";
import { articlesQuery, feedQuery } from "../features/articles.ts";
import { popularTags, tagsQuery } from "../features/tags.ts";
import { Pagination } from "../components/pagination.tsx";
import { ArticleList } from "../features/article-list.tsx";
import { listRange, pageCount } from "./home-search.ts";

/** ホームで見ている一覧。Your Feed、Global Feed、タグのどれか。 */
export type HomeView =
  { kind: "feed" } | { kind: "global" } | { kind: "tag"; tag: string };

/** view の一覧の page ページ目を読む定義。ルートの loader と画面で同じものを使う。 */
export function homeListQuery(view: HomeView, page: number | undefined) {
  const range = listRange(page);
  switch (view.kind) {
    case "feed":
      return feedQuery(range);
    case "global":
      return articlesQuery(range);
    case "tag":
      return articlesQuery({ ...range, tag: view.tag });
  }
}

/**
 * タブの active は見ている一覧で決め、Link が URL から足す active は使わない。
 * Link はクエリを部分一致で比べるので、`/?feed=following` でも Global Feed（`/`）を active にしてしまう。
 */
const noLinkActive = {};

const banner = (
  <div className="banner">
    <div className="container">
      <h1 className="logo-font">conduit</h1>
      <p>A place to share your knowledge.</p>
    </div>
  </div>
);

/** SC-01。タブを切り替えると page のない URL に移るので、1ページ目に戻る。 */
export function HomePage({
  view,
  page,
}: {
  view: HomeView;
  page: number | undefined;
}) {
  const { state } = useAuth();
  const tabClass = (kind: HomeView["kind"]) =>
    view.kind === kind ? "nav-link active" : "nav-link";

  return (
    <div className="home-page">
      {banner}
      <div className="container page">
        <div className="row">
          <div className="col-md-9">
            <div className="feed-toggle">
              <ul className="nav nav-pills outline-active">
                {state === "authenticated" ? (
                  <li className="nav-item">
                    <Link
                      className={tabClass("feed")}
                      activeProps={noLinkActive}
                      to="/"
                      search={{ feed: "following" }}
                    >
                      Your Feed
                    </Link>
                  </li>
                ) : null}
                <li className="nav-item">
                  <Link
                    className={tabClass("global")}
                    activeProps={noLinkActive}
                    to="/"
                    search={{}}
                  >
                    Global Feed
                  </Link>
                </li>
                {view.kind === "tag" ? (
                  <li className="nav-item">
                    <Link
                      className={tabClass("tag")}
                      activeProps={noLinkActive}
                      to="/tag/$tag"
                      params={{ tag: view.tag }}
                      search={{}}
                    >
                      <i className="ion-pound"></i> {view.tag}
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
            <Suspense fallback={<p>Loading articles...</p>}>
              <HomeArticleList view={view} page={page} />
            </Suspense>
          </div>
          <div className="col-md-3">
            <div className="sidebar">
              <p>Popular Tags</p>
              <Suspense fallback={<p>Loading tags...</p>}>
                <PopularTags />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HomeArticleList({
  view,
  page,
}: {
  view: HomeView;
  page: number | undefined;
}) {
  const { data } = useSuspenseQuery(homeListQuery(view, page));
  return (
    <>
      <ArticleList
        articles={data.articles}
        empty={
          view.kind === "feed" ? (
            <div className="empty-feed-message">
              Your feed is empty. Follow some authors, or browse the{" "}
              <Link to="/" search={{}}>
                Global Feed
              </Link>
              .
            </div>
          ) : (
            <div className="empty-feed-message">
              No articles are here... yet.
            </div>
          )
        }
      />
      {data.articles.length === 0 ? null : (
        <Pagination
          pageCount={pageCount(data.articlesCount)}
          current={page ?? 1}
        />
      )}
    </>
  );
}

function PopularTags() {
  const { data } = useSuspenseQuery(tagsQuery);
  return (
    <div className="tag-list">
      {popularTags(data.tags).map((tag) => (
        <Link
          key={tag}
          className="tag-pill tag-default"
          to="/tag/$tag"
          params={{ tag }}
          search={{}}
        >
          {tag}
        </Link>
      ))}
    </div>
  );
}
