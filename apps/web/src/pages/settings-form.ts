/** 設定の画面の入力から、PUT /api/user の本文を作る。API は空の bio を受け付けないので、空か空白だけなら null を送って消す。 */
export function updateUserRequest(form: { username: string; bio: string }): {
  user: { username: string; bio: string | null };
} {
  return {
    user: {
      username: form.username,
      bio: form.bio.trim() === "" ? null : form.bio,
    },
  };
}
