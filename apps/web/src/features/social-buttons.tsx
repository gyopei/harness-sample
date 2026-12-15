import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "../auth/auth.tsx";
import { useToggleFavorite } from "./articles.ts";
import { ErrorMessages } from "./error-messages.tsx";
import { useToggleFollow, type Profile } from "./profiles.ts";

function useLoggedInAction(action: () => void): () => void {
  const { state } = useAuth();
  const navigate = useNavigate();
  return () => {
    if (state === "authenticated") action();
    else void navigate({ to: "/login" });
  };
}

/**
 * 記事のお気に入りを切り替えるボタン。preview は記事のプレビューの♡と件数、
 * banner は記事の詳細の「Favorite Article (件数)」。
 */
export function FavoriteButton({
  article,
  variant,
}: {
  article: { slug: string; favorited: boolean; favoritesCount: number };
  variant: "preview" | "banner";
}) {
  const toggle = useToggleFavorite();
  const onClick = useLoggedInAction(() => {
    if (!toggle.isPending) toggle.mutate(article);
  });
  const color = article.favorited ? "btn-primary" : "btn-outline-primary";

  const button =
    variant === "preview" ? (
      <button
        type="button"
        className={`btn btn-sm pull-xs-right ${color}`}
        disabled={toggle.isPending}
        onClick={onClick}
      >
        <i className="ion-heart"></i> {article.favoritesCount}
      </button>
    ) : (
      <button
        type="button"
        className={`btn btn-sm ${color}`}
        disabled={toggle.isPending}
        onClick={onClick}
      >
        <i className="ion-heart"></i>{" "}
        {article.favorited ? "Unfavorite" : "Favorite"} Article{" "}
        <span className="counter">({article.favoritesCount})</span>
      </button>
    );

  return (
    <>
      {button}
      <ErrorMessages error={toggle.error} />
    </>
  );
}

/** profile の人のフォローを切り替えるボタン。「Follow / Unfollow {username}」。 */
export function FollowButton({ profile }: { profile: Profile }) {
  const toggle = useToggleFollow();
  const onClick = useLoggedInAction(() => {
    if (!toggle.isPending) toggle.mutate(profile);
  });

  return (
    <>
      <button
        type="button"
        className={`btn btn-sm action-btn ${profile.following ? "btn-secondary" : "btn-outline-secondary"}`}
        disabled={toggle.isPending}
        onClick={onClick}
      >
        <i className="ion-plus-round"></i>{" "}
        {profile.following ? "Unfollow" : "Follow"} {profile.username}
      </button>
      <ErrorMessages error={toggle.error} />
    </>
  );
}
