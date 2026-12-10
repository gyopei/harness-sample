import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { users } from "../../src/db/schema.ts";
import { usernameRandomBytes } from "../../src/modules/auth/domain/username.ts";
import { signInUser } from "../../src/modules/auth/transaction-scripts/sign-in-user.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";

let testDatabase: TestDatabase;
let database: Database;

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
});

afterEach(async () => {
  await database.close();
  await testDatabase.drop();
});

/** 渡した値を順に返す乱数。使い切ったら失敗する。 */
function sequence(...fills: number[]): () => Uint8Array {
  return () => {
    const fill = fills.shift();
    if (fill === undefined) throw new Error("乱数を使い切った");
    return new Uint8Array(usernameRandomBytes).fill(fill);
  };
}

describe("signInUser", () => {
  it("作ろうとしたユーザー名がすでに使われていれば、乱数を引き直して作る", async () => {
    const taken = await signInUser(
      database.db,
      { sub: "alice", email: "alice@example.com" },
      sequence(1),
    );

    const userId = await signInUser(
      database.db,
      { sub: "bob", email: "bob@example.com" },
      sequence(1, 2),
    );

    const [alice] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, taken));
    const [bob] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, userId));
    expect(bob!.idpSubject).toBe("bob");
    expect(bob!.username).toMatch(/^user-[a-z0-9]{8}$/);
    expect(bob!.username).not.toBe(alice!.username);
  });

  it("2回目のログインでは、ユーザー名を変えない", async () => {
    const first = await signInUser(
      database.db,
      { sub: "alice", email: "alice@example.com" },
      sequence(1),
    );
    const [before] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, first));

    const second = await signInUser(
      database.db,
      { sub: "alice", email: "alice@example.com" },
      sequence(2),
    );

    const [after] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, second));
    expect(second).toBe(first);
    expect(after!.username).toBe(before!.username);
  });
});

describe("トランザクションの中の signInUser", () => {
  it("作ろうとしたユーザー名がすでに使われていても、乱数を引き直して作る", async () => {
    await signInUser(
      database.db,
      { sub: "alice", email: "alice@example.com" },
      sequence(1),
    );

    const userId = await database.db.transaction((tx) =>
      signInUser(tx, { sub: "bob", email: "bob@example.com" }, sequence(1, 2)),
    );

    const [bob] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, userId));
    expect(bob!.idpSubject).toBe("bob");
  });
});
