// マイグレーションの作り方: docs/architecture/data-model.md#マイグレーション
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
