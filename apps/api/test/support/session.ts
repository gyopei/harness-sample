// ログイン済みの状態を作る。ログインの API を通さず、ユーザーとセッションを DB に直接作る
// （ログインを素通りさせる裏口は作らない。docs/concepts/testing.md）
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Database } from "../../src/db/client.ts";
import { sessions, users } from "../../src/db/schema.ts";

// セッションの有効期間（docs/concepts/auth.md）
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

// DB にはセッションIDそのものではなく、SHA-256 を保存する
export function hashSessionId(id: string): Buffer {
  return createHash("sha256").update(id).digest();
}

export interface TestUser {
  id: number;
  username: string;
  email: string;
  bio: string | null;
}

// ユーザーと、その有効なセッションを作る。返したセッションIDを、テストのクライアント（client.ts）に渡す
export async function createSession(
  database: Database,
  user: Partial<Pick<TestUser, "username" | "email" | "bio">> = {},
): Promise<{ user: TestUser; sessionId: string }> {
  const suffix = randomUUID().slice(0, 8);
  const [created] = await database.db
    .insert(users)
    .values({
      idpSubject: `sub-${randomUUID()}`,
      username: user.username ?? `user-${suffix}`,
      email: user.email ?? `user-${suffix}@example.com`,
      bio: user.bio ?? null,
    })
    .returning({
      id: users.id,
      username: users.username,
      email: users.email,
      bio: users.bio,
    });

  // 推測できない32バイトの乱数（docs/concepts/auth.md）
  const sessionId = randomBytes(32).toString("base64url");
  await database.db.insert(sessions).values({
    idHash: hashSessionId(sessionId),
    userId: created!.id,
    expiresAt: new Date(Date.now() + sessionLifetimeMs),
  });

  return { user: created!, sessionId };
}
