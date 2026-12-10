import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CreateArticleBody,
  UpdateArticleBody,
  UpdateArticleResponse,
  UpdateCurrentUserBody,
} from "@conduit/api-contract/zod";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import type { z } from "zod";
import {
  type OutDirs,
  fetchMutatorPath,
  generate,
  outDirs,
} from "../scripts/generate.ts";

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

async function readAll(dirs: OutDirs): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const [kind, dir] of Object.entries(dirs)) {
    for (const name of (await readdir(dir)).sort()) {
      files[`${kind}/${name}`] = await readFile(join(dir, name), "utf8");
    }
  }
  return files;
}

/** 一時ディレクトリに出力先を作る。fetch の生成物は差し替え口を相対パスで import するので、同じ位置に写しを置く。 */
async function tempOutDirs(dir: string): Promise<OutDirs> {
  const dirs = {
    zod: join(dir, "zod"),
    fetch: join(dir, "client", "generated"),
  };
  await mkdir(join(dir, "client"), { recursive: true });
  await copyFile(fetchMutatorPath(outDirs.fetch), fetchMutatorPath(dirs.fetch));
  return dirs;
}

describe("生成物", () => {
  it("コミットした生成物が、今の openapi.yml から生成したものと一致する（ずれていたら just gen を流す）", async () => {
    const out = await tempOutDirs(await tempDir());

    await generate({ input: specPath, outDirs: out });

    const expected = await readAll(out);
    expect(Object.keys(expected)).toEqual(["zod/zod.ts", "fetch/endpoints.ts"]);
    expect(await readAll(outDirs)).toEqual(expected);
  });

  it("openapi.yml を変えると、生成物のどのファイルも変わる（ずれを見逃さない）", async () => {
    const dir = await tempDir();
    const changedSpec = join(dir, "openapi.yml");
    const original = await readFile(specPath, "utf8");
    const changed = original.replaceAll("tagList", "tags");
    expect(changed).not.toBe(original);
    await writeFile(changedSpec, changed);
    const out = await tempOutDirs(dir);

    await generate({ input: changedSpec, outDirs: out });

    const actual = await readAll(out);
    const committed = await readAll(outDirs);
    expect(Object.keys(actual)).toEqual(Object.keys(committed));
    for (const name of Object.keys(committed)) {
      expect(actual[name], name).not.toBe(committed[name]);
    }
  });
});

describe("生成物を、パッケージの名前（@conduit/api-contract/zod）で読んで使う", () => {
  it("Zod のスキーマで、OpenAPI の制約（maxLength、必須）どおりに入力を検証できる", () => {
    const article = { title: "t", description: "d", body: "b" };

    expect(
      CreateArticleBody.safeParse({
        article: { ...article, title: "a".repeat(200) },
      }).success,
    ).toBe(true);
    expect(
      CreateArticleBody.safeParse({
        article: { ...article, title: "a".repeat(201) },
      }).success,
    ).toBe(false);
    expect(
      CreateArticleBody.safeParse({ article: { ...article, title: undefined } })
        .success,
    ).toBe(false);
  });

  it("OpenAPI にないキーは、検証を通った値に残らない（書き換えてよい項目だけが残る）", () => {
    const result = UpdateCurrentUserBody.safeParse({
      user: { username: "x", email: "attacker@example.com", id: 1 },
    });

    expect(result.success).toBe(true);
    expect(result.data?.user).toEqual({ username: "x" });
  });

  it("更新の本文の Zod のスキーマで、省略できる項目と型を検証できる", () => {
    expect(
      UpdateArticleBody.safeParse({ article: { title: "new" } }).success,
    ).toBe(true);
    expect(UpdateArticleBody.safeParse({ article: { title: 1 } }).success).toBe(
      false,
    );
  });

  it("Zod のスキーマから、本文と応答の型を取り出せる", () => {
    type Body = z.infer<typeof UpdateArticleBody>;
    type Response = z.infer<typeof UpdateArticleResponse>;

    expectTypeOf<Body["article"]["title"]>().toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf<Response["article"]["slug"]>().toEqualTypeOf<string>();
    expectTypeOf<Response["article"]["tagList"]>().toEqualTypeOf<string[]>();
  });
});
