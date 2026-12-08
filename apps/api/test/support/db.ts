import { randomUUID } from "node:crypto";
import pg from "pg";

/** テストが接続する PostgreSQL。環境変数 DATABASE_URL で差し替えられる。既定は compose.yaml の PostgreSQL。 */
export const databaseUrl =
  process.env.DATABASE_URL ??
  "postgres://conduit:conduit@localhost:5432/conduit";

/** 接続する。待ち受けがない（Compose が止まっている）ときは、just up を促す例外を投げる。 */
export async function connect(url: string = databaseUrl): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
  } catch (cause) {
    if (!isConnectionRefused(cause)) throw cause;
    const target = new URL(url);
    throw new Error(
      `PostgreSQL（${target.host}）に接続できない。Compose を起動してから流す: just up`,
      { cause },
    );
  }
  return client;
}

// localhost のように IPv4 と IPv6 の両方を試すときは、AggregateError にまとめて返ってくる
function isConnectionRefused(error: unknown): boolean {
  if (error instanceof AggregateError) {
    return error.errors.length > 0 && error.errors.every(isConnectionRefused);
  }
  return (error as { code?: unknown } | null)?.code === "ECONNREFUSED";
}

/** テストのために作ったデータベース。テストが終わったら drop で消す。 */
export interface TestDatabase {
  /** 作ったデータベースへの接続 URL */
  url: string;
  /** データベースを消す。残った接続は切る。 */
  drop(): Promise<void>;
}

/** 空のデータベースを作る。テストどうしでデータが混ざらないように、テストごとに作って消す。 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = await connect();
  try {
    await admin.query(`create database ${name}`);
  } finally {
    await admin.end();
  }

  const url = new URL(databaseUrl);
  url.pathname = `/${name}`;
  return {
    url: url.toString(),
    async drop() {
      const client = await connect();
      try {
        await client.query(`drop database if exists ${name} with (force)`);
      } finally {
        await client.end();
      }
    },
  };
}
