import {
  queryOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  followUserByUsername,
  getProfileByUsername,
  unfollowUserByUsername,
  type Profile,
  type ProfileResponseResponse,
} from "../api/client/generated/endpoints.ts";
import { setAuthorInCache } from "./articles.ts";

export type { Profile } from "../api/client/generated/endpoints.ts";

/** ユーザーのプロフィール（GET /api/profiles/{username}）。 */
export function profileQuery(username: string) {
  return queryOptions({
    queryKey: ["profiles", username],
    queryFn: () => getProfileByUsername(username),
  });
}

/** フォローの API が返したプロフィールで、キャッシュにあるプロフィールと、その人の記事の著者を書き換える。 */
export function setProfileInCache(
  queryClient: QueryClient,
  profile: Profile,
): void {
  queryClient.setQueryData<ProfileResponseResponse>(
    profileQuery(profile.username).queryKey,
    (old) => old && { profile },
  );
  setAuthorInCache(queryClient, profile);
}

/**
 * profile のフォローを切り替え、API が返したプロフィールでキャッシュを書き換える。
 * 楽観的な更新はしない。
 */
export function useToggleFollow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      username,
      following,
    }: {
      username: string;
      following: boolean;
    }) =>
      following
        ? unfollowUserByUsername(username)
        : followUserByUsername(username),
    onSuccess: ({ profile }) => setProfileInCache(queryClient, profile),
  });
}
