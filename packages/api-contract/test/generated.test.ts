// OpenAPI から生成した型と Zod のスキーマ（コミットしたもの）が、今の openapi.yml と合っているかを確かめる。
// openapi.yml を変えて生成し直さないと、このテストが落ちる。直すには just gen を流す。
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { generate, generatedDir } from "../scripts/generate.ts";

const specPath = fileURLToPath(new URL("../openapi.yml", import.meta.url));

const tempDirs: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "api-contract-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function readAll(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const name of (await readdir(dir)).sort()) {
    files[name] = await readFile(join(dir, name), "utf8");
  }
  return files;
}

describe("生成物", () => {
  it("コミットした生成物が、今の openapi.yml から生成したものと一致する（ずれていたら just gen を流す）", async () => {
    const out = await tempDir();

    await generate({ input: specPath, outDir: out });

    const expected = await readAll(out);
    expect(Object.keys(expected).length).toBeGreaterThan(0);
    expect(await readAll(generatedDir)).toEqual(expected);
  });

  it("openapi.yml を変えると、生成物が変わる（ずれを見逃さない）", async () => {
    const dir = await tempDir();
    const changedSpec = join(dir, "openapi.yml");
    const original = await readFile(specPath, "utf8");
    // スキーマの項目の最大長を変える
    const changed = original.replace(/maxLength: 200\b/, "maxLength: 201");
    expect(changed).not.toBe(original);
    await writeFile(changedSpec, changed);
    const out = join(dir, "generated");

    await generate({ input: changedSpec, outDir: out });

    expect(await readAll(out)).not.toEqual(await readAll(generatedDir));
  });

  it("生成物に、paths の型（メソッドとパスごとの引数と応答）と、入力検証の Zod のスキーマがある", async () => {
    const files = Object.values(await readAll(generatedDir)).join("\n");

    expect(files).toContain('"/articles/{slug}"');
    expect(files).toMatch(/from "zod"/);
  });
});
