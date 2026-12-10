import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { follows } from "../../src/db/schema.ts";
import { followUser } from "../../src/modules/profiles/transaction-scripts/follow-user.ts";
import { unfollowUser } from "../../src/modules/profiles/transaction-scripts/unfollow-user.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createSession } from "../support/session.ts";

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

async function followRows() {
  return database.db
    .select({ followerId: follows.followerId, followeeId: follows.followeeId })
    .from(follows);
}

describe("followUser と unfollowUser", () => {
  it("2回続けてフォローしても、1回と同じ結果になる", async () => {
    const { user: alice } = await createSession(database, {
      username: "alice",
    });
    const { user: celeb } = await createSession(database, {
      username: "celeb",
    });

    const first = await followUser(database.db, alice.id, "celeb");
    const second = await followUser(database.db, alice.id, "celeb");

    expect(second).toEqual(first);
    expect(second.following).toBe(true);
    expect(await followRows()).toEqual([
      { followerId: alice.id, followeeId: celeb.id },
    ]);
  });

  it("同時に2回フォローしても、どちらも成功して行は1つになる", async () => {
    const { user: alice } = await createSession(database, {
      username: "alice",
    });
    await createSession(database, { username: "celeb" });

    const results = await Promise.all([
      followUser(database.db, alice.id, "celeb"),
      followUser(database.db, alice.id, "celeb"),
    ]);

    expect(results.map((profile) => profile.following)).toEqual([true, true]);
    expect(await followRows()).toHaveLength(1);
  });

  it("2回続けて解除しても、1回と同じ結果になる", async () => {
    const { user: alice } = await createSession(database, {
      username: "alice",
    });
    await createSession(database, { username: "celeb" });
    await followUser(database.db, alice.id, "celeb");

    const first = await unfollowUser(database.db, alice.id, "celeb");
    const second = await unfollowUser(database.db, alice.id, "celeb");

    expect(second).toEqual(first);
    expect(second.following).toBe(false);
    expect(await followRows()).toEqual([]);
  });
});
