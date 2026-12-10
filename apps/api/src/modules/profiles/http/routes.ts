import { Hono } from "hono";
import type { AppEnv } from "../../../http/env.ts";
import { requireUserId } from "../../../http/require-user.ts";
import { followUser } from "../transaction-scripts/follow-user.ts";
import { getProfile } from "../transaction-scripts/get-profile.ts";
import { unfollowUser } from "../transaction-scripts/unfollow-user.ts";

/** /api/profiles のルート。プロフィールの参照とフォロー。 */
export function profileRoutes(deps: {
  db: Parameters<typeof getProfile>[0];
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/:username", async (c) => {
    const profile = await getProfile(
      deps.db,
      c.req.param("username"),
      c.get("userId"),
    );
    return c.json({ profile });
  });

  routes.post("/:username/follow", async (c) => {
    const userId = requireUserId(c);
    const profile = await followUser(deps.db, userId, c.req.param("username"));
    return c.json({ profile });
  });

  routes.delete("/:username/follow", async (c) => {
    const userId = requireUserId(c);
    const profile = await unfollowUser(
      deps.db,
      userId,
      c.req.param("username"),
    );
    return c.json({ profile });
  });

  return routes;
}
