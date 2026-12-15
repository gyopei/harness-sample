import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  logout,
  updateCurrentUser,
  type UpdateUserRequestBody,
} from "../api/client/generated/endpoints.ts";
import { useAuth } from "../auth/auth.tsx";

/**
 * 自分のユーザー名と bio を更新し、新しいユーザー名のプロフィールへ移る。
 * ヘッダーのユーザー名と、プロフィールと記事の著者のキャッシュを、更新した内容に合わせる。
 */
export function useUpdateCurrentUser() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateUserRequestBody) => updateCurrentUser(body),
    onSuccess: ({ user }) => {
      setUser(user);
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      queryClient.invalidateQueries({ queryKey: ["articles"] });
      void navigate({
        to: "/profile/$username",
        params: { username: user.username },
      });
    },
  });
}

/**
 * セッションを消し、IdP のログアウトの URL へ画面ごと移る。IdP はログアウトのあとホームへ戻す。
 * 履歴の設定の画面を置き換えるので、戻るを押しても設定の画面からログインへ送られない。
 */
export function useLogout() {
  return useMutation({
    mutationFn: () => logout(),
    onSuccess: ({ logoutUrl }) => window.location.replace(logoutUrl),
  });
}
