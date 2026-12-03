import { Hono } from "hono";

// アプリの組み立て。動かす場所（Node.js、Lambda）に依存させない。動かす場所ごとの違いは src/adapters に置く
export function createApp(): Hono {
  return new Hono();
}
