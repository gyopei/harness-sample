import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { useAuth } from "../auth/auth.tsx";
import {
  ApiError,
  articleQuery,
  type Article,
  useCreateArticle,
  useUpdateArticle,
} from "../features/articles.ts";

/** SC-05: 記事の作成。 */
export function CreateEditorPage() {
  const mutation = useCreateArticle();
  return (
    <EditorForm
      onSubmit={(data) => mutation.mutate(data)}
      isPending={mutation.isPending}
      error={mutation.error}
    />
  );
}

/** SC-06: 記事の編集。著者以外が開いたら記事の詳細へ戻す。 */
export function EditEditorPage({ slug }: { slug: string }) {
  const { data } = useSuspenseQuery(articleQuery(slug));
  const { user } = useAuth();
  const mutation = useUpdateArticle(slug);

  if (user === null || user.username !== data.article.author.username) {
    return <Navigate to="/article/$slug" params={{ slug }} replace />;
  }

  return (
    <EditorForm
      article={data.article}
      onSubmit={(data) => mutation.mutate(data)}
      isPending={mutation.isPending}
      error={mutation.error}
    />
  );
}

function EditorForm({
  article,
  onSubmit,
  isPending,
  error,
}: {
  article?: Article;
  onSubmit: (data: {
    title: string;
    description: string;
    body: string;
    tagList: string[];
  }) => void;
  isPending: boolean;
  error: Error | null;
}) {
  const [title, setTitle] = useState(article?.title ?? "");
  const [description, setDescription] = useState(article?.description ?? "");
  const [body, setBody] = useState(article?.body ?? "");
  const [tags, setTags] = useState<string[]>(article?.tagList ?? []);
  const [tagInput, setTagInput] = useState("");

  const errors =
    error instanceof ApiError && error.detail.kind === "invalid"
      ? error.detail.errors
      : null;

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setTagInput("");
  };

  const removeTag = (tag: string) => setTags(tags.filter((t) => t !== tag));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({ title, description, body, tagList: tags });
  };

  return (
    <div className="editor-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-10 offset-md-1 col-xs-12">
            {errors && (
              <ul className="error-messages">
                {Object.entries(errors).flatMap(([key, msgs]) =>
                  msgs.map((msg) => (
                    <li key={`${key}-${msg}`}>
                      {key} {msg}
                    </li>
                  )),
                )}
              </ul>
            )}
            <form onSubmit={submit}>
              <fieldset>
                <fieldset className="form-group">
                  <input
                    name="title"
                    className="form-control form-control-lg"
                    type="text"
                    placeholder="Article Title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <input
                    name="description"
                    className="form-control"
                    type="text"
                    placeholder="What's this article about?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <textarea
                    name="body"
                    className="form-control"
                    rows={8}
                    placeholder="Write your article (in markdown)"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <input
                    className="form-control"
                    type="text"
                    placeholder="Enter tags"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                  />
                  <div className="tag-list">
                    {tags.map((tag) => (
                      <span key={tag} className="tag-default tag-pill">
                        <i
                          className="ion-close-round"
                          onClick={() => removeTag(tag)}
                        />{" "}
                        {tag}
                      </span>
                    ))}
                  </div>
                </fieldset>
                <button
                  type="submit"
                  className="btn btn-lg pull-xs-right btn-primary"
                  disabled={isPending}
                >
                  Publish Article
                </button>
              </fieldset>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
