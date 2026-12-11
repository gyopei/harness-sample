import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/auth.tsx";
import { formatDate } from "../components/date.ts";
import { Markdown } from "../components/markdown.tsx";
import { articleQuery } from "../features/articles.ts";
import {
  commentsQuery,
  type Comment,
  useAddComment,
  useDeleteComment,
} from "../features/comments.ts";

const avatar = "/default-avatar.svg";

function profilePath(username: string): string {
  return `/profile/${encodeURIComponent(username)}`;
}

/** SC-07。記事の編集と削除、フォローとお気に入りのボタンはまだ置かない。 */
export function ArticlePage({ slug }: { slug: string }) {
  const { data } = useSuspenseQuery(articleQuery(slug));
  const { article } = data;
  const profile = profilePath(article.author.username);

  return (
    <div className="article-page">
      <div className="banner">
        <div className="container">
          <h1>{article.title}</h1>
          <div className="article-meta">
            <a href={profile}>
              <img src={avatar} alt="" />
            </a>
            <div className="info">
              <a href={profile} className="author">
                {article.author.username}
              </a>
              <span className="date">{formatDate(article.createdAt)}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="container page">
        <div className="row article-content">
          <div className="col-md-12">
            <Markdown>{article.body}</Markdown>
            <ul className="tag-list">
              {article.tagList.map((tag) => (
                <li key={tag} className="tag-default tag-pill tag-outline">
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <hr />
        <div className="row">
          <div className="col-xs-12 col-md-8 offset-md-2">
            <Comments slug={slug} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Comments({ slug }: { slug: string }) {
  const { state, user } = useAuth();
  const { data } = useSuspenseQuery(commentsQuery(slug));

  return (
    <>
      {state === "authenticated" ? <CommentForm slug={slug} /> : null}
      {state === "unauthenticated" ? (
        <p>
          <Link to="/login">Sign in</Link> to add comments on this article.
        </p>
      ) : null}
      {data.comments.map((comment) => (
        <CommentCard
          key={comment.id}
          slug={slug}
          comment={comment}
          deletable={user !== null && user.username === comment.author.username}
        />
      ))}
    </>
  );
}

/** 投稿が終わったら入力を空に戻す。送る前の検証はしない（docs/concepts/errors.md）。 */
function CommentForm({ slug }: { slug: string }) {
  const [body, setBody] = useState("");
  const addComment = useAddComment(slug);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    addComment.mutate(body, { onSuccess: () => setBody("") });
  };

  return (
    <form className="card comment-form" onSubmit={submit}>
      <div className="card-block">
        <textarea
          className="form-control"
          placeholder="Write a comment..."
          rows={3}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        ></textarea>
      </div>
      <div className="card-footer">
        <img src={avatar} className="comment-author-img" alt="" />
        <button
          type="submit"
          className="btn btn-sm btn-primary"
          disabled={addComment.isPending}
        >
          Post Comment
        </button>
      </div>
    </form>
  );
}

function CommentCard({
  slug,
  comment,
  deletable,
}: {
  slug: string;
  comment: Comment;
  deletable: boolean;
}) {
  const deleteComment = useDeleteComment(slug);
  const profile = profilePath(comment.author.username);

  return (
    <div className="card">
      <div className="card-block">
        <p className="card-text">{comment.body}</p>
      </div>
      <div className="card-footer">
        <a href={profile} className="comment-author">
          <img src={avatar} className="comment-author-img" alt="" />
        </a>
        &nbsp;
        <a href={profile} className="comment-author">
          {comment.author.username}
        </a>
        <span className="date-posted">{formatDate(comment.createdAt)}</span>
        {deletable ? (
          <span className="mod-options">
            <i
              className="ion-trash-a"
              onClick={() => {
                if (!deleteComment.isPending) deleteComment.mutate(comment.id);
              }}
            ></i>
          </span>
        ) : null}
      </div>
    </div>
  );
}
