// drizzle-kit の設定。スキーマ（src/db/schema.ts）から SQL のマイグレーションを drizzle/ に生成する（just gen-migration）
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
