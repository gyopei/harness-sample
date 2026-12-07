// スキーマ（src/db/schema.ts）とコミット済みのマイグレーション（apps/api/drizzle）がずれていないことを確かめる。
// スキーマを変えて just gen-migration を流し忘れると、結合テストは古い SQL のまま通ってしまうため。
// drizzle-kit generate を、マイグレーションの写しに向けて流し、新しいマイグレーションが生成されないことを見る。
// drizzle-kit はスキーマとマイグレーションのスナップショット（drizzle/meta）を比べる。SQL を手で書き換えたことは見ない（SQL はレビューで見る）
import { execFile } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";

const apiRoot = fileURLToPath(new URL("../../", import.meta.url));
const migrationsFolder = path.join(apiRoot, "drizzle");
const drizzleKit = path.join(apiRoot, "node_modules/drizzle-kit/bin.cjs");

const temporaries: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaries.splice(0).map((dir) => rm(dir, { recursive: true })),
  );
});

// schema（apps/api からの相対）から生成すると、コミット済みのマイグレーションに足されるファイルの名前と、drizzle-kit の出力を返す
async function generate(
  schema: string,
): Promise<{ added: string[]; output: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), "conduit-migrations-"));
  temporaries.push(dir);
  const out = path.join(dir, "drizzle");
  await cp(migrationsFolder, out, { recursive: true });
  const before = new Set(await readdir(out));

  // drizzle-kit 0.31 は --out の絶対パスを扱えないので、apps/api からの相対で渡す
  const { stdout, stderr } = await promisify(execFile)(
    process.execPath,
    [
      drizzleKit,
      "generate",
      "--dialect",
      "postgresql",
      "--schema",
      schema,
      "--out",
      path.relative(apiRoot, out),
    ],
    { cwd: apiRoot },
  );

  return {
    added: (await readdir(out)).filter((file) => !before.has(file)),
    output: stdout + stderr,
  };
}

describe("スキーマとマイグレーション", () => {
  it(
    "スキーマから生成しても、新しいマイグレーションはできない（生成し忘れがない）",
    { timeout: 30_000 },
    async () => {
      const { added, output } = await generate("./src/db/schema.ts");

      expect(added).toEqual([]);
      // drizzle-kit は、途中で失敗しても終了コード 0 で終わることがある。比べ終えたことを出力で確かめる
      expect(output).toContain("No schema changes");
    },
  );

  it(
    "スキーマを変えて生成し忘れていれば、新しいマイグレーションができる（上のテストがずれを見逃さない）",
    { timeout: 30_000 },
    async () => {
      const { added } = await generate("./test/fixtures/drift/schema.ts");

      expect(added).toEqual([expect.stringMatching(/^0001_.*\.sql$/)]);
    },
  );
});
