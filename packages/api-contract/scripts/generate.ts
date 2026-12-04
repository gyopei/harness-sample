// OpenAPI（openapi.yml）から、型と Zod のスキーマを生成する。just gen から流す。
// 型は openapi-typescript（paths の型）、Zod のスキーマは Orval で生成する。版は package.json で固定している。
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

function bin(name: string): string {
  return fileURLToPath(
    new URL(`../node_modules/.bin/${name}`, import.meta.url),
  );
}

export async function generate(options: {
  input: string;
  outDir: string;
}): Promise<void> {
  // OpenAPI から消えたものが残らないように、生成し直す前に消す
  await rm(options.outDir, { recursive: true, force: true });

  // paths の型（パスとメソッドごとの引数と応答の型）
  await execFileAsync(bin("openapi-typescript"), [
    options.input,
    "--output",
    join(options.outDir, "paths.ts"),
  ]);

  // 入力の検証に使う Zod のスキーマ（操作ごとの本文、パスの引数、クエリ、応答）。
  // クライアントは生成しない（web の API の呼び出しは手で書く）
  await execFileAsync(bin("orval"), [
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
