import { Hono } from "hono";
import type { AppEnv } from "../../../http/env.ts";
import { listTags } from "../transaction-scripts/list-tags.ts";

/** /api/tags のルート。タグ一覧。 */
export function tagRoutes(deps: {
  db: Parameters<typeof listTags>[0];
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/", async (c) => c.json({ tags: await listTags(deps.db) }));

  return routes;
}
