import { Hono } from "hono";
import {
  CreateArticleCommentBody,
  DeleteArticleCommentParams,
} from "@conduit/api-contract/zod";
import type { AppEnv } from "../../../http/env.ts";
import { withJstDates } from "../../../http/datetime.ts";
import { parseInput, readJsonBody } from "../../../http/input.ts";
import { requireUserId } from "../../../http/require-user.ts";
import { addComment } from "../transaction-scripts/add-comment.ts";
import { deleteComment } from "../transaction-scripts/delete-comment.ts";
import { listComments } from "../transaction-scripts/list-comments.ts";

/** /api/articles/:slug/comments のルート。コメントの一覧、投稿、削除。 */
export function commentRoutes(deps: {
  db: Parameters<typeof listComments>[0];
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/", async (c) => {
    const comments = await listComments(
      deps.db,
      c.req.param("slug")!,
      c.get("userId"),
    );
    return c.json(withJstDates({ comments }));
  });

  routes.post("/", async (c) => {
    const userId = requireUserId(c);
    const { comment: input } = parseInput(
      CreateArticleCommentBody,
      await readJsonBody(c),
    );
    const comment = await addComment(
      deps.db,
      userId,
      c.req.param("slug")!,
      input.body,
    );
    return c.json(withJstDates({ comment }), 201);
  });

  routes.delete("/:id", async (c) => {
    const userId = requireUserId(c);
    const raw = c.req.param("id");
    const { slug, id } = parseInput(DeleteArticleCommentParams, {
      slug: c.req.param("slug"),
      id: /^\d+$/.test(raw) ? Number(raw) : raw,
    });
    await deleteComment(deps.db, userId, slug, id);
    return c.body(null, 204);
  });

  return routes;
}
