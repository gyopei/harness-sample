// ログイン済みの状態は、ログインの API を通さず DB に直接作る: docs/adr/0011-api-test-with-vitest.md
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Database } from "../../src/db/client.ts";
import { sessions, users } from "../../src/db/schema.ts";

const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

/** セッションIDの SHA-256 を返す。DB にはセッションIDそのものではなく、これを保存する。 */
export function hashSessionId(id: string): Buffer {
  return createHash("sha256").update(id).digest();
}

export interface TestUser {
  id: number;
  username: string;
  email: string;
  bio: string | null;
}

/** ユーザーと、その有効なセッションを DB に直接作る。返したセッションIDを、テストのクライアント（client.ts）に渡す。 */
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

  const sessionId = randomBytes(32).toString("base64url");
  await database.db.insert(sessions).values({
    idHash: hashSessionId(sessionId),
    userId: created!.id,
    expiresAt: new Date(Date.now() + sessionLifetimeMs),
  });

  return { user: created!, sessionId };
}
