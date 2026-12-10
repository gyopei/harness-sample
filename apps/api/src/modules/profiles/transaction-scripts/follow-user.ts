import { NotFoundError, ValidationError } from "../../../shared/errors.ts";
import { canFollow } from "../domain/follow.ts";
import {
  findUserIdByUsername,
  insertFollow,
  type Db,
  type Profile,
} from "../repositories/profiles.ts";
import { loadProfile } from "./get-profile.ts";

/** followerId のユーザーが username のユーザーをフォローし、フォローしたあとのプロフィールを返す。すでにフォローしていても同じ結果にする。 */
export async function followUser(
  db: Db,
  followerId: number,
  username: string,
): Promise<Profile> {
  const followeeId = await findUserIdByUsername(db, username);
  if (followeeId === null) throw new NotFoundError("profile");
  if (!canFollow(followerId, followeeId)) {
    throw new ValidationError({ profile: ["cannot follow yourself"] });
  }
  await insertFollow(db, followerId, followeeId);
  return loadProfile(db, followeeId, followerId);
}
