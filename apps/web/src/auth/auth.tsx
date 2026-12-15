import { Navigate } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getCurrentUser } from "../api/client/generated/endpoints.ts";
import {
  authFromError,
  authFromUserResponse,
  type Auth,
  type AuthState,
  type CurrentUser,
} from "./startup.ts";

declare global {
  interface Window {
    /** E2E が認証状態を確かめるための口。トークンは扱わない。 */
    __conduit_debug__?: {
      getAuthState(): AuthState;
      getCurrentUser(): CurrentUser | null;
    };
  }
}

/** 認証状態と、それを置き換える関数。 */
export interface AuthValue extends Auth {
  /** ログイン中のユーザーを、更新した結果で置き換える。 */
  setUser(user: CurrentUser): void;
  /** セッションが切れたときに、未ログインの状態にする。 */
  clearUser(): void;
}

const AuthContext = createContext<AuthValue | null>(null);

/**
 * 起動時に GET /api/user を呼び、その結果で認証状態を決める。アプリの読み込みごとに1回だけ、エントリーで呼ぶ。
 * 部品の effect で呼ぶと、部品を作り直したときと StrictMode の開発時に、もう1回呼ぶ。
 */
export function startAuth(): Promise<Auth> {
  return getCurrentUser().then(authFromUserResponse, authFromError);
}

/**
 * startAuth の結果を認証状態として配る。問い合わせ直すのは読み込み直したとき。
 * startup が null なら unavailable にする（エラー画面のように api を呼ばない画面で使う）。
 */
export function AuthProvider({
  startup,
  children,
}: {
  startup: Promise<Auth> | null;
  children: ReactNode;
}) {
  const [auth, setAuth] = useState<Auth>(
    startup === null
      ? { state: "unavailable", user: null }
      : { state: "loading", user: null },
  );

  useEffect(() => {
    if (startup === null) return;
    let cancelled = false;
    void startup.then((next) => {
      if (!cancelled) setAuth(next);
    });
    return () => {
      cancelled = true;
    };
  }, [startup]);

  useEffect(() => {
    window.__conduit_debug__ = {
      getAuthState: () => auth.state,
      getCurrentUser: () => auth.user,
    };
  }, [auth]);

  const value = useMemo<AuthValue>(
    () => ({
      ...auth,
      setUser: (user) => setAuth({ state: "authenticated", user }),
      clearUser: () => setAuth({ state: "unauthenticated", user: null }),
    }),
    [auth],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const auth = useContext(AuthContext);
  if (auth === null) throw new Error("AuthProvider の中で使う");
  return auth;
}

/** ログインが要る画面を包む。ログインしていなければ、ログインの画面へ移る。 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  return state === "authenticated" ? (
    children
  ) : (
    <Navigate to="/login" replace />
  );
}
