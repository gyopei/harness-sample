import { and, desc, eq } from "drizzle-orm";
import type { Db, Queryable } from "../../../db/client.ts";
import { comments, users } from "../../../db/schema.ts";
import {
  followingOf,
  type Profile,
} from "../../profiles/repositories/profiles.ts";

export type { Db, Queryable };

/** コメントとして返す項目。author.following は見ている人から見た値。 */
export interface Comment {
  id: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  author: Profile;
}

/** 削除の前に引く、コメントを指す項目 */
export interface CommentRef {
  id: number;
  authorId: number;
}

// comments.id は PostgreSQL の integer。範囲の外の値で問い合わせると、PostgreSQL が断る
const maxCommentId = 2147483647;

function commentColumns(db: Queryable, viewerId: number | null) {
  return {
    id: comments.id,
    body: comments.body,
    createdAt: comments.createdAt,
    updatedAt: comments.updatedAt,
    author: {
      username: users.username,
      bio: users.bio,
      following: followingOf(db, viewerId, users.id),
    },
  };
}

/** 記事のコメントを、作成の新しい順（同じ時刻なら ID の大きい順）に返す。viewerId が null なら author.following は false。 */
export async function listComments(
  db: Queryable,
  articleId: number,
  viewerId: number | null,
): Promise<Comment[]> {
  return db
    .select(commentColumns(db, viewerId))
    .from(comments)
    .innerJoin(users, eq(users.id, comments.authorId))
    .where(eq(comments.articleId, articleId))
    .orderBy(desc(comments.createdAt), desc(comments.id));
}

/** ID でコメントを引く。なければ null。 */
export async function findComment(
  db: Queryable,
  id: number,
  viewerId: number | null,
): Promise<Comment | null> {
  const [row] = await db
    .select(commentColumns(db, viewerId))
    .from(comments)
    .innerJoin(users, eq(users.id, comments.authorId))
    .where(eq(comments.id, id));
  return row ?? null;
}

/** articleId の記事に付いた、ID が id のコメントを引く。なければ null。 */
export async function findCommentRef(
  db: Queryable,
  articleId: number,
  id: number,
): Promise<CommentRef | null> {
  if (id > maxCommentId) return null;
  const [row] = await db
    .select({ id: comments.id, authorId: comments.authorId })
    .from(comments)
    .where(and(eq(comments.id, id), eq(comments.articleId, articleId)));
  return row ?? null;
}

/** コメントの行を作り、ID を返す。 */
export async function insertComment(
  db: Queryable,
  articleId: number,
  authorId: number,
  body: string,
): Promise<number> {
  const [row] = await db
    .insert(comments)
    .values({ articleId, authorId, body })
    .returning({ id: comments.id });
  return row!.id;
}

/** コメントの行を消す。 */
export async function deleteComment(db: Queryable, id: number): Promise<void> {
  await db.delete(comments).where(eq(comments.id, id));
}
