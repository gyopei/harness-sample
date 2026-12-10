import { NotFoundError } from "../../../shared/errors.ts";
import {
  findProfile,
  findUserIdByUsername,
  type Db,
  type Profile,
  type Queryable,
} from "../repositories/profiles.ts";

/** username のユーザーのプロフィールを、viewerId の人から見た following とともに返す。 */
export async function getProfile(
  db: Db,
  username: string,
  viewerId: number | null,
): Promise<Profile> {
  const userId = await findUserIdByUsername(db, username);
  if (userId === null) throw new NotFoundError("profile");
  return loadProfile(db, userId, viewerId);
}

/** ID でプロフィールを引く。引けなければ、操作の途中でユーザーが消えたので 404 にする。 */
export async function loadProfile(
  db: Queryable,
  userId: number,
  viewerId: number | null,
): Promise<Profile> {
  const profile = await findProfile(db, userId, viewerId);
  if (profile === null) throw new NotFoundError("profile");
  return profile;
}
