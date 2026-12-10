import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate as orval } from "orval";

/** 生成物の置き場所。手で書き換えず、just gen で出し直す。 */
export const generatedDir = fileURLToPath(
  new URL("../src/generated/", import.meta.url),
);
const specPath = fileURLToPath(new URL("../openapi.yml", import.meta.url));

/** OpenAPI から Zod のスキーマを outDir に生成する。前の生成物は消してから出し直す。 */
export async function generate(options: {
  input: string;
  outDir: string;
}): Promise<void> {
  await rm(options.outDir, { recursive: true, force: true });

  await orval({
    input: { target: options.input },
    output: {
      target: join(options.outDir, "zod.ts"),
      client: "zod",
      mode: "single",
      // HTTP のクエリの値は文字列で届くので、数のクエリは検証の前に数に変える
      override: { zod: { coerce: { query: ["number"] } } },
    },
  });
}

if (import.meta.main) {
  await generate({ input: specPath, outDir: generatedDir });
}
