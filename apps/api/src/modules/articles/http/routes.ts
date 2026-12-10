import { Hono } from "hono";
import {
  CreateArticleBody,
  UpdateArticleBody,
} from "@conduit/api-contract/zod";
import { ValidationError } from "../../../shared/errors.ts";
import type { AppEnv } from "../../../http/env.ts";
import { parseInput, readJsonBody } from "../../../http/input.ts";
import { requireUserId } from "../../../http/require-user.ts";
import { createArticle } from "../transaction-scripts/create-article.ts";
import { deleteArticle } from "../transaction-scripts/delete-article.ts";
import { getArticle } from "../transaction-scripts/get-article.ts";
import { updateArticle } from "../transaction-scripts/update-article.ts";

/** /api/articles のルート。記事の作成、取得、更新、削除。 */
export function articleRoutes(deps: {
  db: Parameters<typeof getArticle>[0];
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.post("/", async (c) => {
    const userId = requireUserId(c);
    const { article: input } = parseInput(
      CreateArticleBody,
      await readJsonBody(c),
    );
    const article = await createArticle(deps.db, userId, input);
    return c.json({ article }, 201);
  });

  routes.get("/:slug", async (c) => {
    const article = await getArticle(
      deps.db,
      c.req.param("slug"),
      c.get("userId"),
    );
    return c.json({ article });
  });

  routes.put("/:slug", async (c) => {
    const userId = requireUserId(c);
    const { article: changes } = parseInput(
      UpdateArticleBody,
      await readJsonBody(c),
    );
    // PUT /api/user と同じく、項目が1つもない更新は誤りとして返す
    if (Object.keys(changes).length === 0) {
      throw new ValidationError({ article: ["can't be blank"] });
    }
    const article = await updateArticle(
      deps.db,
      userId,
      c.req.param("slug"),
      changes,
    );
    return c.json({ article });
  });

  routes.delete("/:slug", async (c) => {
    const userId = requireUserId(c);
    await deleteArticle(deps.db, userId, c.req.param("slug"));
    return c.body(null, 204);
  });

  return routes;
}
