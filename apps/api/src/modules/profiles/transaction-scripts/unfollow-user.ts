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
  const followeeId = await findUserIdByUsername(db, username);
  if (followeeId === null) throw new NotFoundError("profile");
  await deleteFollow(db, followerId, followeeId);
  return loadProfile(db, followeeId, followerId);
}
