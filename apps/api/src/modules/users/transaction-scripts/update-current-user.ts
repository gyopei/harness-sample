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
  return db.transaction(async (tx) => {
    const user = await updateUser(tx, userId, changes);
    if (user === "username_taken") throw new ConflictError("username");
    if (user === null) throw new Error(`user ${userId} not found`);
    return user;
  });
}
