import { ConflictError } from "../../../shared/errors.ts";
import {
  updateUser,
  type CurrentUser,
  type Db,
} from "../repositories/users.ts";

/** ログインしているユーザーの username と bio を、渡された項目だけ更新し、更新後の情報を返す。 */
export async function updateCurrentUser(
  db: Db,
  userId: number,
  changes: { username?: string; bio?: string | null },
): Promise<CurrentUser> {
  const user = await updateUser(db, userId, changes);
  if (user === "username_taken") throw new ConflictError("username");
  // getCurrentUser と同じく、有効なセッションのユーザーは必ずいる
  if (user === null) throw new Error(`user ${userId} not found`);
  return user;
}
