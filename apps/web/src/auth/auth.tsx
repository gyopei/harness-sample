import { Navigate } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "../api/client/api-fetch.ts";
import {
  getCurrentUser,
  type UserResponseResponse,
} from "../api/client/generated/endpoints.ts";

export type AuthState =
  "loading" | "authenticated" | "unauthenticated" | "unavailable";

export type CurrentUser = UserResponseResponse["user"];

interface Auth {
  state: AuthState;
  user: CurrentUser | null;
}

declare global {
  interface Window {
    /** E2E が認証状態を確かめるための口。トークンは扱わない。 */
    __conduit_debug__?: {
      getAuthState(): AuthState;
      getCurrentUser(): CurrentUser | null;
    };
  }
}

const AuthContext = createContext<Auth | null>(null);

/** 起動時に GET /api/user を1回呼び、その結果で認証状態を決める（docs/concepts/auth.md#起動時の認証状態の決定）。 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ state: "loading", user: null });

  useEffect(() => {
    let cancelled = false;
    getCurrentUser().then(
      (body: unknown) => {
        if (cancelled) return;
        const user = userOf(body);
        setAuth(
          user === undefined
            ? { state: "unavailable", user: null }
            : { state: "authenticated", user },
        );
      },
      (error: unknown) => {
        if (!cancelled) setAuth({ state: stateOnError(error), user: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    window.__conduit_debug__ = {
      getAuthState: () => auth.state,
      getCurrentUser: () => auth.user,
    };
  }, [auth]);

  return <AuthContext value={auth}>{children}</AuthContext>;
}

// 4xx はセッションがないか使えないので未ログイン。それ以外は api に届いていないか api の不具合なので、ログインの状態は分からない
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

// apiFetch は 200 の本文の形を確かめないので、ヘッダーが使う username があるかをここで見る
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

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (auth === null) throw new Error("AuthProvider の中で使う");
  return auth;
}

/** ログインが要る画面を包む。未ログインならログインの画面へ移り、状態が決まるまでと unavailable の間は何も出さない。 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  if (state === "unauthenticated") return <Navigate to="/login" replace />;
  if (state !== "authenticated") return null;
  return children;
}
