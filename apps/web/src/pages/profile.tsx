import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { useAuth } from "../auth/auth.tsx";
import { articlesQuery } from "../features/articles.ts";
import { profileQuery } from "../features/profiles.ts";
import { Pagination } from "../components/pagination.tsx";
import { ArticleList } from "../features/article-list.tsx";
import { FollowButton } from "../features/social-buttons.tsx";
import { listRange, pageCount } from "./home-search.ts";

/** プロフィールで見ている一覧。その人の記事か、その人がお気に入りにした記事。 */
export type ProfileTab = "articles" | "favorites";

/** username の tab の一覧の page ページ目を読む定義。ルートの loader と画面で同じものを使う。 */
export function profileListQuery(
  username: string,
  tab: ProfileTab,
  page: number | undefined,
) {
  return articlesQuery(
    tab === "articles"
      ? { ...listRange(page), author: username }
      : { ...listRange(page), favorited: username },
  );
}

// タブの active は見ている一覧で決める。Link は `/profile/:username/favorites` でも My Articles を active にしてしまう
const noLinkActive = {};

/** SC-08。タブを切り替えると page のない URL に移るので、1ページ目に戻る。 */
export function ProfilePage({
  username,
  tab,
  page,
}: {
  username: string;
  tab: ProfileTab;
  page: number | undefined;
}) {
  const { data } = useSuspenseQuery(profileQuery(username));
  const { state, user } = useAuth();
  const { profile } = data;
  const tabClass = (name: ProfileTab) =>
    name === tab ? "nav-link active" : "nav-link";

  return (
    <div className="profile-page">
      <div className="user-info">
        <div className="container">
          <div className="row">
            <div className="col-xs-12 col-md-10 offset-md-1">
              <img src="/default-avatar.svg" className="user-img" alt="" />
              <h4>{profile.username}</h4>
              {profile.bio === null ? null : <p>{profile.bio}</p>}
              {state === "loading" ? null : user?.username ===
                profile.username ? (
                <Link
                  to="/settings"
                  className="btn btn-sm btn-outline-secondary action-btn"
                >
                  <i className="ion-gear-a"></i> Edit Profile Settings
                </Link>
              ) : (
                <FollowButton profile={profile} />
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="container">
        <div className="row">
          <div className="col-xs-12 col-md-10 offset-md-1">
            <div className="articles-toggle">
              <ul className="nav nav-pills outline-active">
                <li className="nav-item">
                  <Link
                    className={tabClass("articles")}
                    activeProps={noLinkActive}
                    to="/profile/$username"
                    params={{ username }}
                    search={{}}
                  >
                    My Articles
                  </Link>
                </li>
                <li className="nav-item">
                  <Link
                    className={tabClass("favorites")}
                    activeProps={noLinkActive}
                    to="/profile/$username/favorites"
                    params={{ username }}
                    search={{}}
                  >
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <Suspense fallback={<p>Loading articles...</p>}>
              <ProfileArticleList username={username} tab={tab} page={page} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileArticleList({
  username,
  tab,
  page,
}: {
  username: string;
  tab: ProfileTab;
  page: number | undefined;
}) {
  const { data } = useSuspenseQuery(profileListQuery(username, tab, page));
  return (
    <>
      <ArticleList
        articles={data.articles}
        empty={
          <div className="empty-feed-message">No articles are here... yet.</div>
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
