// 生成の道具と生成するもの: docs/adr/0025-orval-for-zod-and-fetch-client.md
import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/** 生成物の置き場所。手で書き換えず、just gen で出し直す。 */
export const generatedDir = fileURLToPath(
  new URL("../src/generated/", import.meta.url),
);
const specPath = fileURLToPath(new URL("../openapi.yml", import.meta.url));

const orval = fileURLToPath(
  new URL("../node_modules/.bin/orval", import.meta.url),
);

/** OpenAPI から Zod のスキーマを outDir に生成する。前の生成物は消してから出し直す。 */
export async function generate(options: {
  input: string;
  outDir: string;
}): Promise<void> {
  await rm(options.outDir, { recursive: true, force: true });

  await execFileAsync(orval, [
    "--input",
    options.input,
    "--output",
    join(options.outDir, "zod.ts"),
    "--client",
    "zod",
    "--mode",
    "single",
  ]);
}

if (import.meta.main) {
  await generate({ input: specPath, outDir: generatedDir });
}
