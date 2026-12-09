import { findUser, type CurrentUser, type Db } from "../repositories/users.ts";

/** ログインしているユーザーの情報を返す。 */
export async function getCurrentUser(
  db: Db,
  userId: number,
): Promise<CurrentUser> {
  const user = await findUser(db, userId);
  // セッションはユーザーを消すと一緒に消える（外部キーの cascade）ので、有効なセッションのユーザーは必ずいる
  if (user === null) throw new Error(`user ${userId} not found`);
  return user;
}
