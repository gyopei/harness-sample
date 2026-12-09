import { findUser, type CurrentUser, type Db } from "../repositories/users.ts";

/** ログインしているユーザーの情報を返す。 */
export async function getCurrentUser(
  db: Db,
  userId: number,
): Promise<CurrentUser> {
  const user = await findUser(db, userId);
  if (user === null) throw new Error(`user ${userId} not found`);
  return user;
}
