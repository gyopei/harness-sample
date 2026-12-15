import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/auth.tsx";
import { formatDate } from "../components/date.ts";
import { Markdown } from "../components/markdown.tsx";
import { articleQuery, useDeleteArticle } from "../features/articles.ts";
import {
  commentsQuery,
  type Comment,
  useAddComment,
  useDeleteComment,
} from "../features/comments.ts";
import { canDeleteComment } from "./article-comments.ts";
import { ErrorMessages } from "../features/error-messages.tsx";
import { FavoriteButton, FollowButton } from "../features/social-buttons.tsx";

const avatar = "/default-avatar.svg";

/** SC-07 の記事の詳細。 */
export function ArticlePage({ slug }: { slug: string }) {
  const { data } = useSuspenseQuery(articleQuery(slug));
  const { user } = useAuth();
  const { article } = data;
  const author = { username: article.author.username };
  const isAuthor = user?.username === article.author.username;

  return (
    <div className="article-page">
      <div className="banner">
        <div className="container">
          <h1>{article.title}</h1>
          <div className="article-meta">
            <Link to="/profile/$username" params={author}>
              <img src={avatar} alt="" />
            </Link>
            <div className="info">
              <Link to="/profile/$username" params={author} className="author">
                {article.author.username}
              </Link>
              <span className="date">{formatDate(article.createdAt)}</span>
            </div>
            {isAuthor ? (
              <ArticleActions slug={article.slug} />
            ) : (
              <span>
                <FollowButton profile={article.author} />{" "}
                <FavoriteButton article={article} variant="banner" />
              </span>
            )}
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

function ArticleActions({ slug }: { slug: string }) {
  const deleteArticle = useDeleteArticle(slug);
  return (
    <span>
      <Link
        to="/editor/$slug"
        params={{ slug }}
        className="btn btn-sm btn-outline-secondary"
      >
        <i className="ion-edit" /> Edit Article
      </Link>{" "}
      <button
        className="btn btn-sm btn-outline-danger"
        disabled={deleteArticle.isPending}
        onClick={() => {
          if (!deleteArticle.isPending) deleteArticle.mutate();
        }}
      >
        <i className="ion-trash-a" /> Delete Article
      </button>
      <ErrorMessages error={deleteArticle.error} />
    </span>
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
          deletable={canDeleteComment(user, comment)}
        />
      ))}
    </>
  );
}

function CommentForm({ slug }: { slug: string }) {
  const [body, setBody] = useState("");
  const addComment = useAddComment(slug);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    addComment.mutate(body, { onSuccess: () => setBody("") });
  };

  return (
    <>
      <ErrorMessages error={addComment.error} />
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
    </>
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
  const author = { username: comment.author.username };

  return (
    <div className="card">
      <ErrorMessages error={deleteComment.error} />
      <div className="card-block">
        <p className="card-text">{comment.body}</p>
      </div>
      <div className="card-footer">
        <Link
          to="/profile/$username"
          params={author}
          className="comment-author"
        >
          <img src={avatar} className="comment-author-img" alt="" />
        </Link>
        &nbsp;
        <Link
          to="/profile/$username"
          params={author}
          className="comment-author"
        >
          {comment.author.username}
        </Link>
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
