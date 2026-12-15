import { eq } from "drizzle-orm";
import type { Db } from "../src/db/client.ts";
import { users } from "../src/db/schema.ts";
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
 * 動かして確かめるためのデータ（ユーザー3人、記事12件、コメント）を入れる。
 * シードのユーザーがすでにいれば何もせず "skipped" を返す。
 */
export async function seedDatabase(db: Db): Promise<"seeded" | "skipped"> {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.idpSubject, seedUsers[0].sub));
  if (existing !== undefined) return "skipped";

  const userIds: number[] = [];
  for (const user of seedUsers) {
    userIds.push(await db.transaction((tx) => signInUser(tx, user)));
  }

  for (const [i, topic] of topics.entries()) {
    const authorId = userIds[i % userIds.length]!;
    const article = await createArticle(db, authorId, {
      title: topic.title,
      description: `About ${topic.title.toLowerCase()}.`,
      body: `## ${topic.title}\n\nThis is seed data for trying Conduit locally.\n\n- one\n- two\n`,
      tagList: topic.tags,
    });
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
  return "seeded";
}
