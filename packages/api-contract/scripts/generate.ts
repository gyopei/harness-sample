// OpenAPI（openapi.yml）から、型と Zod のスキーマを生成する。just gen から流す。
// 道具は Orval。版は package.json で固定している。
import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// 生成物の置き場所。手で書き換えない
export const generatedDir = fileURLToPath(
  new URL("../src/generated/", import.meta.url),
);
const specPath = fileURLToPath(new URL("../openapi.yml", import.meta.url));

const orval = fileURLToPath(
  new URL("../node_modules/.bin/orval", import.meta.url),
);

export async function generate(options: {
  input: string;
  outDir: string;
}): Promise<void> {
  // OpenAPI から消えたものが残らないように、生成し直す前に消す
  await rm(options.outDir, { recursive: true, force: true });

  // 入力の検証に使う Zod のスキーマ（操作ごとの本文、パスの引数、クエリ、応答）。
  // 型は z.infer で取り出す。web の fetch のクライアントの生成は、web の api/client を作るときに足す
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
