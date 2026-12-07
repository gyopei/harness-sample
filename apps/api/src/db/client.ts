// DB への接続。接続のプールを持ち、終わったら close で閉じる
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";

export interface Database {
  db: NodePgDatabase<typeof schema>;
  // DB に問い合わせられるかを確かめる。できなければ例外を投げる
  ping(): Promise<void>;
  close(): Promise<void>;
}

export function createDatabase(url: string): Database {
  const pool = new pg.Pool({ connectionString: url });
  // 待機中の接続が切れたときのエラーで、プロセスを落とさない。次の問い合わせで接続し直す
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
