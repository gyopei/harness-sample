// OpenAPI（openapi.yml）から、型と Zod のスキーマを生成する。just gen から流す。
// 道具は typed-openapi。版は package.json で固定している。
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
const bin = fileURLToPath(
  new URL("../node_modules/.bin/typed-openapi", import.meta.url),
);

export async function generate(options: {
  input: string;
  outDir: string;
}): Promise<void> {
  // OpenAPI から消えたものが残らないように、生成し直す前に消す
  await rm(options.outDir, { recursive: true, force: true });
  await execFileAsync(bin, [
    options.input,
    "--output",
    join(options.outDir, "openapi.ts"),
    // 検証のスキーマは Zod（4系）
    "--runtime",
    "zod",
    // web の API の呼び出しは手で書くので、クライアントは生成しない（ADR-0019）
    "--include-client",
    "false",
    // additionalProperties を書いていない object は、OpenAPI の既定（ほかのキーを許す）に従う。
    // typed-openapi の既定は、ほかのキーを拒む（z.strictObject）
    "--openapi-additional-properties-default",
  ]);
}

if (import.meta.main) {
  await generate({ input: specPath, outDir: generatedDir });
}
