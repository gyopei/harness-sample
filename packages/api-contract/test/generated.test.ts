// OpenAPI から生成した型と Zod のスキーマ（コミットしたもの）が、今の openapi.yml と合っているかを確かめる。
// openapi.yml を変えて生成し直さないと、このテストが落ちる。直すには just gen を流す。
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EndpointByMethod, NewArticle } from "@conduit/api-contract";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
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

  it("openapi.yml を変えると、生成物のどのファイルも変わる（ずれを見逃さない）", async () => {
    const dir = await tempDir();
    const changedSpec = join(dir, "openapi.yml");
    const original = await readFile(specPath, "utf8");
    // パスの名前を変える。型と Zod のスキーマの両方に出る
    const changed = original.replace(/^ {2}\/tags:$/m, "  /labels:");
    expect(changed).not.toBe(original);
    await writeFile(changedSpec, changed);
    const out = join(dir, "generated");

    await generate({ input: changedSpec, outDir: out });

    const actual = await readAll(out);
    const committed = await readAll(generatedDir);
    expect(Object.keys(actual)).toEqual(Object.keys(committed));
    for (const name of Object.keys(committed)) {
      expect(actual[name], name).not.toBe(committed[name]);
    }
  });
});

describe("生成物を使う", () => {
  // パッケージの名前で読む。exports と、zod の依存が解決できることも確かめる
  it("Zod のスキーマで、OpenAPI の制約（maxLength）どおりに入力を検証できる", () => {
    const article = { title: "t", description: "d", body: "b" };

    expect(
      NewArticle.safeParse({ ...article, title: "a".repeat(200) }).success,
    ).toBe(true);
    expect(
      NewArticle.safeParse({ ...article, title: "a".repeat(201) }).success,
    ).toBe(false);
    expect(NewArticle.safeParse({ ...article, title: undefined }).success).toBe(
      false,
    );
  });

  it("OpenAPI にないキーは、検証を通った値に残らない（書き換えてよい項目だけが残る）", () => {
    const body = EndpointByMethod.put["/user"].parameters.body;

    const result = body.safeParse({
      user: { username: "x", email: "attacker@example.com", id: 1 },
    });

    if (result.success) {
      expect(result.data.user).toEqual({ username: "x" });
    }
  });

  it("メソッドとパスから、リクエストの本文の Zod のスキーマを引ける", () => {
    const body = EndpointByMethod.put["/articles/{slug}"].parameters.body;

    expect(body.safeParse({ article: { title: "new" } }).success).toBe(true);
    expect(body.safeParse({ article: { title: 1 } }).success).toBe(false);
  });

  it("paths の型から、メソッドとパスに対する引数と応答の型が決まる", () => {
    type UpdateArticle = EndpointByMethod["put"]["/articles/{slug}"];

    expectTypeOf<UpdateArticle["parameters"]["path"]>().toEqualTypeOf<{
      slug: string;
    }>();
    expectTypeOf<
      UpdateArticle["responses"][200]["article"]["slug"]
    >().toEqualTypeOf<string>();
    // OpenAPI にないパスは、型のエラーになる
    expectTypeOf<keyof EndpointByMethod["put"]>().toEqualTypeOf<
      "/user" | "/articles/{slug}"
    >();
  });
});
