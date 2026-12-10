import { randomBytes } from "node:crypto";
import type { IdpUser } from "../../../shared/oidc.ts";
import { usernameFromRandom, usernameRandomBytes } from "../domain/username.ts";
import { upsertUserBySubject } from "../repositories/users.ts";
import type { Queryable } from "../repositories/sessions.ts";

const maxUsernameAttempts = 5;

/**
 * IdP の利用者に当たるユーザーのIDを返す。初めてなら、ユーザー名を自動で作ってユーザーを作る。メールアドレスは IdP の値に更新する。
 * 作ったユーザー名がすでに使われていれば、乱数を引き直す。呼ぶ側のトランザクションの中で呼ぶ。
 */
export async function signInUser(
  db: Queryable,
  idpUser: IdpUser,
  random: () => Uint8Array = () => randomBytes(usernameRandomBytes),
): Promise<number> {
  for (let attempt = 0; attempt < maxUsernameAttempts; attempt++) {
    const userId = await upsertUserBySubject(db, {
      idpSubject: idpUser.sub,
      email: idpUser.email,
      username: usernameFromRandom(random()),
    });
    if (userId !== null) return userId;
  }
  throw new Error(
    `使われていないユーザー名を ${maxUsernameAttempts} 回で作れなかった`,
  );
}
