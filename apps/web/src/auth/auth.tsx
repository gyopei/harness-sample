import { Navigate } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useEffect,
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

const AuthContext = createContext<Auth | null>(null);

/**
 * 起動時に GET /api/user を1回呼び、その結果で認証状態を決める。問い合わせ直すのは読み込み直したとき。
 * check が false なら呼ばずに unavailable にする（エラー画面のように api を呼ばない画面で使う）。
 */
export function AuthProvider({
  check,
  children,
}: {
  check: boolean;
  children: ReactNode;
}) {
  const [auth, setAuth] = useState<Auth>(
    check
      ? { state: "loading", user: null }
      : { state: "unavailable", user: null },
  );

  useEffect(() => {
    if (!check) return;
    let cancelled = false;
    getCurrentUser().then(
      (body: unknown) => {
        if (!cancelled) setAuth(authFromUserResponse(body));
      },
      (error: unknown) => {
        if (!cancelled) setAuth(authFromError(error));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [check]);

  useEffect(() => {
    window.__conduit_debug__ = {
      getAuthState: () => auth.state,
      getCurrentUser: () => auth.user,
    };
  }, [auth]);

  return <AuthContext value={auth}>{children}</AuthContext>;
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
