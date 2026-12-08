// テーブルの関係、制約の置き場所、索引を置く理由: docs/architecture/data-model.md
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

const bigintId = (name: string) => bigint(name, { mode: "number" });

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: bigintId("id").primaryKey().generatedAlwaysAsIdentity(),
  idpSubject: text("idp_subject").notNull().unique(),
  username: text("username").notNull().unique(),
  email: text("email").notNull(),
  bio: text("bio"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// 保存する値と有効期限: docs/concepts/auth.md#方針
export const sessions = pgTable(
  "sessions",
  {
    idHash: bytea("id_hash").primaryKey(),
    userId: bigintId("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("sessions_user_id_idx").on(t.userId),
    index("sessions_expires_at_idx").on(t.expiresAt),
  ],
);

// ログインの照合値の扱い: docs/concepts/auth.md
export const loginAttempts = pgTable("login_attempts", {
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
  // drizzle の desc() は NULLS LAST の索引を作るので、NULLS FIRST を明記する（docs/architecture/data-model.md#一覧クエリの方針）
  (t) => [
    index("articles_created_at_id_idx").on(
      t.createdAt.desc().nullsFirst(),
      t.id.desc().nullsFirst(),
    ),
    index("articles_author_id_created_at_idx").on(
      t.authorId,
      t.createdAt.desc().nullsFirst(),
    ),
  ],
);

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
    tagId: bigintId("tag_id")
      .notNull()
      .references(() => tags.id),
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
