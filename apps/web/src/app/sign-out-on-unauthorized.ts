import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "../auth/auth.tsx";
import { isUnauthorized } from "../features/api-errors.ts";

/**
 * ログイン中に、読み込みか更新の API が 401 を返したら、未ログインの状態にして `/login` へ移る。
 * `/login` は履歴を置き換えて移る。ログインが要る画面では RequireAuth も `/login` へ置き換えて移るので、履歴に `/login` が2つ積まれないようにするため。
 * 起動時の認証状態が決まる前の 401 は扱わない。起動時の GET /api/user で決まる。
 */
export function useSignOutOnUnauthorized(): void {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { state, clearUser } = useAuth();

  useEffect(() => {
    if (state !== "authenticated") return;
    const onError = (error: unknown) => {
      if (!isUnauthorized(error)) return;
      clearUser();
      void navigate({ to: "/login", replace: true });
    };
    const unsubscribeQueries = queryClient
      .getQueryCache()
      .subscribe((event) => {
        if (event.type === "updated" && event.action.type === "error") {
          onError(event.action.error);
        }
      });
    const unsubscribeMutations = queryClient
      .getMutationCache()
      .subscribe((event) => {
        if (event.type === "updated" && event.action.type === "error") {
          onError(event.action.error);
        }
      });
    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient, navigate, state, clearUser]);
}
