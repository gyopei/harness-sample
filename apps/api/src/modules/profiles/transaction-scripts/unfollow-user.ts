import { NotFoundError } from "../../../shared/errors.ts";
import {
  deleteFollow,
  findUserIdByUsername,
  type Db,
  type Profile,
} from "../repositories/profiles.ts";
import { loadProfile } from "./get-profile.ts";

/** followerId のユーザーが username のユーザーのフォローを解除し、解除したあとのプロフィールを返す。フォローしていなくても同じ結果にする。 */
export async function unfollowUser(
  db: Db,
  followerId: number,
  username: string,
): Promise<Profile> {
  return db.transaction(async (tx) => {
    const followeeId = await findUserIdByUsername(tx, username);
    if (followeeId === null) throw new NotFoundError("profile");
    await deleteFollow(tx, followerId, followeeId);
    return loadProfile(tx, followeeId, followerId);
  });
}
