import { sql } from "drizzle-orm";
import {
  drizzle,
  type NodePgDatabase,
  type NodePgQueryResultHKT,
} from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";
import pg from "pg";
import * as schema from "./schema.ts";

/** drizzle のクライアント。トランザクションスクリプトが受け取り、トランザクションを張る。 */
export type Db = NodePgDatabase<typeof schema>;

/**
 * リポジトリの関数が受け取る型。db とトランザクション（tx）のどちらも渡せる。
 * transaction を持たないので、リポジトリの中ではトランザクションを張れない。張るのはトランザクションスクリプト。
 */
export type Queryable = Omit<
  PgDatabase<NodePgQueryResultHKT, typeof schema>,
  "transaction"
>;

/** DB への接続。drizzle のクライアント（db）と、接続のプールを閉じる close を持つ。 */
export interface Database {
  db: Db;
  /** DB に問い合わせられるかを確かめる。できなければ例外を投げる。 */
  ping(): Promise<void>;
  close(): Promise<void>;
}

/** DB への接続のプールを作る。使い終わったら close で閉じる。 */
export function createDatabase(url: string): Database {
  const pool = new pg.Pool({ connectionString: url });
  // pg.Pool は待機中の接続が切れると error を出し、受け手がないと Node.js のプロセスが落ちる。次の問い合わせで接続し直す
  pool.on("error", () => {});
  const db = drizzle(pool, { schema });
  return {
    db,
    async ping() {
      await db.execute(sql`select 1`);
    },
    async close() {
      await pool.end();
    },
  };
}
