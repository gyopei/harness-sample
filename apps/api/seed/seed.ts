import { and, eq } from "drizzle-orm";
import type { Db } from "../src/db/client.ts";
import { articles } from "../src/db/schema.ts";
import { createArticle } from "../src/modules/articles/transaction-scripts/create-article.ts";
import { signInUser } from "../src/modules/auth/transaction-scripts/sign-in-user.ts";
import { addComment } from "../src/modules/comments/transaction-scripts/add-comment.ts";

/** シードのユーザー。模擬の IdP のログイン画面に sub を入れると、そのユーザーとしてログインできる。 */
export const seedUsers = [
  { sub: "seed-alice", email: "seed-alice@example.com" },
  { sub: "seed-bob", email: "seed-bob@example.com" },
  { sub: "seed-carol", email: "seed-carol@example.com" },
] as const;

const topics = [
  { title: "Getting started with Conduit", tags: ["intro"] },
  { title: "Writing Markdown articles", tags: ["markdown", "intro"] },
  { title: "Following other writers", tags: ["social"] },
  { title: "Favorites and your reading list", tags: ["social"] },
  { title: "Tagging articles well", tags: ["markdown"] },
  { title: "Notes on PostgreSQL indexes", tags: ["postgresql"] },
  { title: "Cookie sessions in a SPA", tags: ["security"] },
  { title: "Why we log in with OIDC", tags: ["security"] },
  { title: "Testing with a real database", tags: ["testing", "postgresql"] },
  { title: "Keeping E2E tests small", tags: ["testing"] },
  { title: "Pagination in the article list", tags: [] },
  { title: "A short weekly report", tags: [] },
];

/**
 * 動かして確かめるためのデータ（ユーザー3人、記事12件、コメント）を入れ、入れた記事の数を返す。
 * 同じ著者の同じ題の記事がある記事は飛ばすので、何度流しても増えず、途中までしか入っていなければ残りを入れる。
 */
export async function seedDatabase(db: Db): Promise<number> {
  const userIds: number[] = [];
  for (const user of seedUsers) {
    userIds.push(await db.transaction((tx) => signInUser(tx, user)));
  }

  let inserted = 0;
  for (const [i, topic] of topics.entries()) {
    const authorId = userIds[i % userIds.length]!;
    const [existing] = await db
      .select({ id: articles.id })
      .from(articles)
      .where(
        and(eq(articles.authorId, authorId), eq(articles.title, topic.title)),
      );
    if (existing !== undefined) continue;

    const article = await createArticle(db, authorId, {
      title: topic.title,
      description: `About ${topic.title.toLowerCase()}.`,
      body: `## ${topic.title}\n\nThis is seed data for trying Conduit locally.\n\n- one\n- two\n`,
      tagList: topic.tags,
    });
    inserted++;
    if (i < 3) {
      const commenterId = userIds[(i + 1) % userIds.length]!;
      await addComment(
        db,
        commenterId,
        article.slug,
        "Thanks for writing this.",
      );
    }
  }
  return inserted;
}
