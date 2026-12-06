// PostgreSQL のテーブル定義。マイグレーションの SQL は、ここから drizzle-kit で生成する（just gen-migration）。
// 関係の全体像と制約の置き場所は docs/architecture/data-model.md。
// 列の長さの上限は DB では持たない（text にする）。上限は API の入力検証で制限する
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  customType,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

// id は bigint の identity。JavaScript の number で扱う（2^53 までで足りる）
const bigintId = (name: string) => bigint(name, { mode: "number" });

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: bigintId("id").primaryKey().generatedAlwaysAsIdentity(),
  // IdP の ID トークンの sub。ユーザーを特定するキー
  idpSubject: text("idp_subject").notNull().unique(),
  // 大文字と小文字を区別する
  username: text("username").notNull().unique(),
  // ID トークンの email の写し。一意かどうかは IdP が保証するので、ここでは一意にしない
  email: text("email").notNull(),
  bio: text("bio"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    // セッションIDの SHA-256。ID そのものは保存しない
    idHash: bytea("id_hash").primaryKey(),
    userId: bigintId("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    // 有効なのは expires_at > now() かつ last_seen_at > now() - 14 日（docs/concepts/auth.md）。更新は1時間に1回まで
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // 作成から7日後
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    // ユーザーのセッションをまとめて削除するため
    index("sessions_user_id_idx").on(t.userId),
    // 期限切れの行を定期的に削除するため
    index("sessions_expires_at_idx").on(t.expiresAt),
  ],
);

// ログインを始めてから IdP から戻るまでの照合用の値（docs/concepts/auth.md）。ほかのテーブルとは関係を持たない。
// 有効期限は作成から10分。コールバックで使ったら行を消し、期限切れの行は定期的に削除する
export const loginAttempts = pgTable("login_attempts", {
  // __Host-login の Cookie の ID（32バイトの乱数）の SHA-256
  idHash: bytea("id_hash").primaryKey(),
  state: text("state").notNull(),
  nonce: text("nonce").notNull(),
  codeVerifier: text("code_verifier").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const follows = pgTable(
  "follows",
  {
    followerId: bigintId("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followeeId: bigintId("followee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followeeId] }),
    index("follows_followee_id_idx").on(t.followeeId),
    // 自分自身はフォローできない
    check("follows_not_self", sql`${t.followerId} <> ${t.followeeId}`),
  ],
);

export const articles = pgTable(
  "articles",
  {
    id: bigintId("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    body: text("body").notNull(),
    authorId: bigintId("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  // 降順の索引は NULLS FIRST にする。drizzle の desc() は NULLS LAST を付けるが、ORDER BY ... DESC の既定は
  // NULLS FIRST で、並びが合わないと索引で並べ替えを省けない。クエリに NULLS LAST を書かずに済むように、既定にそろえる
  (t) => [
    // 一覧の並び（created_at DESC, id DESC）
    index("articles_created_at_id_idx").on(
      t.createdAt.desc().nullsFirst(),
      t.id.desc().nullsFirst(),
    ),
    // 著者での絞り込みとフィード
    index("articles_author_id_created_at_idx").on(
      t.authorId,
      t.createdAt.desc().nullsFirst(),
    ),
  ],
);

// 記事で使われなくなったタグも削除しない
export const tags = pgTable("tags", {
  id: bigintId("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull().unique(),
});

export const articleTags = pgTable(
  "article_tags",
  {
    articleId: bigintId("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    // タグの削除は記事に連鎖させない
    tagId: bigintId("tag_id")
      .notNull()
      .references(() => tags.id),
    // tagList の入力順。記事の作成・更新とタグの付け替えは、1つのトランザクションで行う
    position: smallint("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.tagId] }),
    index("article_tags_tag_id_article_id_idx").on(t.tagId, t.articleId),
  ],
);

export const favorites = pgTable(
  "favorites",
  {
    userId: bigintId("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    articleId: bigintId("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.articleId] }),
    index("favorites_article_id_idx").on(t.articleId),
  ],
);

export const comments = pgTable(
  "comments",
  {
    // OpenAPI の Comment.id が integer のため、ほかの表と違って integer にする
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    articleId: bigintId("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    authorId: bigintId("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("comments_article_id_created_at_idx").on(
      t.articleId,
      t.createdAt.desc().nullsFirst(),
    ),
  ],
);
