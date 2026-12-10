import type { Context } from "hono";
import { UnauthorizedError } from "../shared/errors.ts";
import type { AppEnv } from "./env.ts";

/** ログインしているユーザーのIDを返す。ログインしていなければ 401 にする。 */
export function requireUserId(c: Context<AppEnv>): number {
  const userId = c.get("userId");
  if (userId === null) throw new UnauthorizedError("is missing");
  return userId;
}
