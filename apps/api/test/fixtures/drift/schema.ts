// スキーマを変えて、マイグレーションを生成し忘れた状態。src/db/schema.ts に、テーブルを1つ足したもの
import { pgTable, text } from "drizzle-orm/pg-core";

export * from "../../../src/db/schema.ts";

export const forgotten = pgTable("forgotten", { name: text("name") });
