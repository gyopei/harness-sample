// DB を使うテストの土台（test/support/db.ts）を確かめる。スキーマの制約は schema.test.ts で確かめる。
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  connect,
  databaseUrl,
  createTestDatabase,
  type TestDatabase,
} from "../support/db.ts";

const created: TestDatabase[] = [];

async function newDatabase(): Promise<TestDatabase> {
  const db = await createTestDatabase();
  created.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(created.splice(0).map((db) => db.drop()));
});

describe("DB への接続", () => {
  it("Compose の PostgreSQL に接続して問い合わせられる", async () => {
    const client = await connect();
    try {
      const { rows } = await client.query<{ answer: number; version: string }>(
        "select 1 + 1 as answer, current_setting('server_version') as version",
      );
      expect(rows).toEqual([
        { answer: 2, version: expect.stringMatching(/^17\./) },
      ]);
    } finally {
      await client.end();
    }
  });

  it("接続できないときは、Compose を起動するように伝えるメッセージで落ちる", async () => {
    // 何も待ち受けていないポート
    const url = "postgres://conduit:conduit@127.0.0.1:1/conduit";

    await expect(connect(url)).rejects.toThrow(/just up/);
  });

  it("既定の接続先に接続できないときも、接続とデータベースの作成が同じメッセージで落ちる", async () => {
    // Compose を止めたときと同じく、既定の接続先が待ち受けていない状態にする
    // localhost は IPv4 と IPv6 の両方を試すので、失敗がまとめて返る経路も通る
    vi.stubEnv(
      "DATABASE_URL",
      "postgres://conduit:conduit@localhost:1/conduit",
    );
    vi.resetModules();
    try {
      const db = await import("../support/db.ts");

      await expect(db.connect()).rejects.toThrow(/just up/);
      await expect(db.createTestDatabase()).rejects.toThrow(/just up/);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it("接続を拒否された以外の失敗では、Compose の起動を促さず、元の原因で落ちる", async () => {
    const url = new URL(databaseUrl);
    url.pathname = "/no_such_database";

    const error = await connect(url.toString()).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toMatch(/just up/);
    expect((error as Error).message).toMatch(
      /database "no_such_database" does not exist/,
    );
  });
});

describe("テストごとのデータベース", () => {
  it("作るたびに別のデータベースになり、片方に作ったテーブルはもう片方から見えない", async () => {
    const a = await newDatabase();
    const b = await newDatabase();
    expect(a.url).not.toBe(b.url);

    const clientA = await connect(a.url);
    const clientB = await connect(b.url);
    try {
      await clientA.query("create table probe (id int)");
      await clientA.query("insert into probe values (1)");

      const { rows } = await clientB.query(
        "select count(*)::int as n from information_schema.tables where table_name = 'probe'",
      );
      expect(rows).toEqual([{ n: 0 }]);
    } finally {
      await clientA.end();
      await clientB.end();
    }
  });

  it("drop すると、データベースが消える", async () => {
    const db = await createTestDatabase();
    const name = new URL(db.url).pathname.slice(1);

    await db.drop();

    const client = await connect();
    try {
      const { rows } = await client.query(
        "select count(*)::int as n from pg_database where datname = $1",
        [name],
      );
      expect(rows).toEqual([{ n: 0 }]);
    } finally {
      await client.end();
    }
  });
});
