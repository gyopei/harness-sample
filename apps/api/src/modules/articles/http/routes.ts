import { Hono } from "hono";
import {
  CreateArticleBody,
  GetArticlesFeedQueryParams,
  GetArticlesQueryParams,
  UpdateArticleBody,
} from "@conduit/api-contract/zod";
import { ValidationError } from "../../../shared/errors.ts";
import type { AppEnv } from "../../../http/env.ts";
import { withJstDates } from "../../../http/datetime.ts";
import { parseInput, readJsonBody } from "../../../http/input.ts";
import { requireUserId } from "../../../http/require-user.ts";
import { createArticle } from "../transaction-scripts/create-article.ts";
import { deleteArticle } from "../transaction-scripts/delete-article.ts";
import { favoriteArticle } from "../transaction-scripts/favorite-article.ts";
import { getArticle } from "../transaction-scripts/get-article.ts";
import {
  listArticles,
  listFeed,
} from "../transaction-scripts/list-articles.ts";
import { unfavoriteArticle } from "../transaction-scripts/unfavorite-article.ts";
import { updateArticle } from "../transaction-scripts/update-article.ts";

/** /api/articles のルート。記事の一覧、フィード、作成、取得、更新、削除、お気に入り。 */
export function articleRoutes(deps: {
  db: Parameters<typeof getArticle>[0];
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/", async (c) => {
    const query = parseInput(GetArticlesQueryParams, c.req.query());
    return c.json(
      withJstDates(await listArticles(deps.db, c.get("userId"), query)),
    );
  });

  routes.get("/feed", async (c) => {
    const userId = requireUserId(c);
    const page = parseInput(GetArticlesFeedQueryParams, c.req.query());
    return c.json(withJstDates(await listFeed(deps.db, userId, page)));
  });

  routes.post("/", async (c) => {
    const userId = requireUserId(c);
    const { article: input } = parseInput(
      CreateArticleBody,
      await readJsonBody(c),
    );
    const article = await createArticle(deps.db, userId, input);
    return c.json(withJstDates({ article }), 201);
  });

  routes.get("/:slug", async (c) => {
    const article = await getArticle(
      deps.db,
      c.req.param("slug"),
      c.get("userId"),
    );
    return c.json(withJstDates({ article }));
  });

  routes.put("/:slug", async (c) => {
    const userId = requireUserId(c);
    const { article: changes } = parseInput(
      UpdateArticleBody,
      await readJsonBody(c),
    );
    if (Object.keys(changes).length === 0) {
      throw new ValidationError({ article: ["can't be blank"] });
    }
    const article = await updateArticle(
      deps.db,
      userId,
      c.req.param("slug"),
      changes,
    );
    return c.json(withJstDates({ article }));
  });

  routes.delete("/:slug", async (c) => {
    const userId = requireUserId(c);
    await deleteArticle(deps.db, userId, c.req.param("slug"));
    return c.body(null, 204);
  });

  routes.post("/:slug/favorite", async (c) => {
    const userId = requireUserId(c);
    const article = await favoriteArticle(deps.db, userId, c.req.param("slug"));
    return c.json(withJstDates({ article }));
  });

  routes.delete("/:slug/favorite", async (c) => {
    const userId = requireUserId(c);
    const article = await unfavoriteArticle(
      deps.db,
      userId,
      c.req.param("slug"),
    );
    return c.json(withJstDates({ article }));
  });

  return routes;
}
