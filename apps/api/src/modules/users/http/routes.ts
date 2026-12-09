import { Hono, type Context } from "hono";
import { UpdateCurrentUserBody } from "@conduit/api-contract/zod";
import { UnauthorizedError, ValidationError } from "../../../shared/errors.ts";
import type { AppEnv } from "../../../http/env.ts";
import { parseInput, readJsonBody } from "../../../http/input.ts";
import { getCurrentUser } from "../transaction-scripts/get-current-user.ts";
import { updateCurrentUser } from "../transaction-scripts/update-current-user.ts";

/** /api/user のルート。ログインしているユーザーの情報の参照と更新。 */
export function userRoutes(deps: {
  db: Parameters<typeof getCurrentUser>[0];
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/", async (c) => {
    const user = await getCurrentUser(deps.db, requireUserId(c));
    return c.json({ user });
  });

  routes.put("/", async (c) => {
    const userId = requireUserId(c);
    const { user: changes } = parseInput(
      UpdateCurrentUserBody,
      await readJsonBody(c),
    );
    // OpenAPI の anyOf で表すと、orval 8.51.0 が Zod の union を生成し、項目の誤りに user の誤りが重なるので、説明の文で決めてここで確かめる
    if (Object.keys(changes).length === 0) {
      throw new ValidationError({ user: ["can't be blank"] });
    }
    const user = await updateCurrentUser(deps.db, userId, changes);
    return c.json({ user });
  });

  return routes;
}

function requireUserId(c: Context<AppEnv>): number {
  const userId = c.get("userId");
  if (userId === null) throw new UnauthorizedError("is missing");
  return userId;
}
