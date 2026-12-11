import { ApiError } from "../api/client/api-fetch.ts";
import type { UserResponseResponse } from "../api/client/generated/endpoints.ts";

export type AuthState =
  "loading" | "authenticated" | "unauthenticated" | "unavailable";

export type CurrentUser = UserResponseResponse["user"];

export interface Auth {
  state: AuthState;
  user: CurrentUser | null;
}

/** 起動時の GET /api/user の成功の本文から認証状態を決める。user に username がなければ unavailable。 */
export function authFromUserResponse(body: unknown): Auth {
  const user = userOf(body);
  return user === undefined
    ? { state: "unavailable", user: null }
    : { state: "authenticated", user };
}

/** 起動時の GET /api/user の失敗から認証状態を決める。4xx なら unauthenticated、それ以外は unavailable。 */
export function authFromError(error: unknown): Auth {
  return { state: stateOnError(error), user: null };
}

function stateOnError(error: unknown): AuthState {
  if (!(error instanceof ApiError)) return "unavailable";
  const { detail } = error;
  switch (detail.kind) {
    case "invalid":
    case "unauthorized":
    case "forbidden":
    case "not-found":
      return "unauthenticated";
    case "bad-response":
      return detail.status >= 400 && detail.status < 500
        ? "unauthenticated"
        : "unavailable";
    case "server":
    case "network":
      return "unavailable";
  }
}

function userOf(body: unknown): CurrentUser | undefined {
  if (typeof body !== "object" || body === null || !("user" in body)) {
    return undefined;
  }
  const { user } = body as { user: unknown };
  return typeof user === "object" &&
    user !== null &&
    "username" in user &&
    typeof user.username === "string"
    ? (user as CurrentUser)
    : undefined;
}
