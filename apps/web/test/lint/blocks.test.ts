import { fileURLToPath } from "node:url";
import { ESLint, type Linter } from "eslint";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const eslintIncludingFixtures = new ESLint({ cwd: repoRoot, ignore: false });

const fixtureSrc = "apps/web/test/fixtures/blocks/src";

const blockFiles = {
  app: "app/app.tsx",
  auth: "auth/auth.tsx",
  pages: "pages/page.tsx",
  features: "features/feature.ts",
  components: "components/component.tsx",
  "api/client": "api/client/client.ts",
} as const;
type Block = keyof typeof blockFiles;

const arrows: Record<Block, Block[]> = {
  app: ["auth", "pages", "features"],
  auth: ["api/client"],
  pages: ["auth", "features", "components"],
  features: ["api/client", "components", "auth"],
  components: [],
  "api/client": [],
};

const blocks = Object.keys(blockFiles) as Block[];

async function lint(file: string, code: string): Promise<Linter.LintMessage[]> {
  const [result] = await eslintIncludingFixtures.lintText(code, {
    filePath: `${repoRoot}${file}`,
  });
  return result?.messages ?? [];
}

function relativeImport(from: Block, to: Block): string {
  const fromDir = blockFiles[from].split("/").slice(0, -1);
  return `${"../".repeat(fromDir.length)}${blockFiles[to]}`;
}

function ruleIds(messages: Linter.LintMessage[]): (string | null)[] {
  return messages.map((m) => m.ruleId);
}

describe("ブロックの依存の向き", () => {
  const cases = blocks.flatMap((from) => blocks.map((to) => ({ from, to })));

  it.each(cases)("$from から $to への import", async ({ from, to }) => {
    const code = `export {};\nimport "${relativeImport(from, to)}";\n`;
    const messages = await lint(`${fixtureSrc}/${blockFiles[from]}`, code);

    if (from === to || arrows[from].includes(to)) {
      expect(messages).toEqual([]);
    } else {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: "boundaries/dependencies",
          line: 2,
          severity: 2,
        }),
      ]);
    }
  });

  it.each([
    {
      name: "型だけの import",
      code: `import type * as client from "../api/client/client.ts";\nexport type X = typeof client;\n`,
    },
    {
      name: "再エクスポート",
      code: `export * from "../api/client/client.ts";\n`,
    },
    {
      name: "動的 import",
      code: `export const f = () => import("../api/client/client.ts");\n`,
    },
  ])("components から api/client への $name で落ちる", async ({ code }) => {
    const messages = await lint(`${fixtureSrc}/${blockFiles.components}`, code);

    expect(messages).toEqual([
      expect.objectContaining({ ruleId: "boundaries/dependencies", line: 1 }),
    ]);
  });

  it("存在しないファイルへの import は落ちる（ブロックを判定できない依存を見逃さない）", async () => {
    const messages = await lint(
      `${fixtureSrc}/${blockFiles.components}`,
      `import "./missing.ts";\n`,
    );

    expect(ruleIds(messages)).toEqual(["boundaries/no-unknown-dependencies"]);
  });

  it.each(blocks)("%s から外部のパッケージへの import は通る", async (from) => {
    const messages = await lint(
      `${fixtureSrc}/${blockFiles[from]}`,
      `import "react";\n`,
    );

    expect(messages).toEqual([]);
  });

  it("just lint は apps/web/src を検査の対象から除かない", async () => {
    const linted = new ESLint({ cwd: repoRoot });

    expect(
      await linted.isPathIgnored(
        `${repoRoot}apps/web/src/components/Avatar.tsx`,
      ),
    ).toBe(false);
  });

  it.each(["js", "jsx", "mjs", "cjs", "mts", "cts"])(
    "拡張子が .%s のファイルでも、components から api/client への import で落ちる",
    async (ext) => {
      const messages = await lint(
        `${fixtureSrc}/components/component.${ext}`,
        `import "../api/client/client.ts";\n`,
      );

      expect(ruleIds(messages)).toEqual(["boundaries/dependencies"]);
    },
  );

  it.each(["apps/web/src/misc.ts", "apps/web/src/api/misc.ts"])(
    "apps/web/src の中で、どのブロックにも入らないファイル（%s）は落ちる",
    async (file) => {
      const messages = await lint(file, `export {};\n`);

      expect(ruleIds(messages)).toEqual(["boundaries/no-unknown-files"]);
    },
  );
});

describe("dangerouslySetInnerHTML", () => {
  const forbidden = [
    {
      name: "JSX の属性",
      code: `export const C = () => <div dangerouslySetInnerHTML={{ __html: "" }} />;\n`,
    },
    {
      name: "createElement に渡すオブジェクト",
      code: `import { createElement } from "react";\nexport const C = () => createElement("div", { dangerouslySetInnerHTML: { __html: "" } });\n`,
    },
    {
      name: "文字列のキーで書いたオブジェクト",
      code: `export const props = { "dangerouslySetInnerHTML": { __html: "" } };\n`,
    },
    {
      name: "テンプレートリテラルの計算キー",
      code: "export const C = () => <div {...{ [`dangerouslySetInnerHTML`]: { __html: '' } }} />;\n",
    },
    {
      name: "オブジェクトのメンバーへの代入",
      code: `const p: Record<string, unknown> = {};\np.dangerouslySetInnerHTML = { __html: "" };\nexport const C = () => <div {...p} />;\n`,
    },
  ];

  it.each([
    {
      ext: "jsx",
      code: `export const C = () => <div dangerouslySetInnerHTML={{ __html: "" }} />;\n`,
    },
    ...["js", "mjs", "cjs", "mts", "cts"].map((ext) => ({
      ext,
      code: `export const props = { dangerouslySetInnerHTML: { __html: "" } };\n`,
    })),
  ])("拡張子が .$ext のファイルでも落ちる", async ({ ext, code }) => {
    const messages = await lint(
      `${fixtureSrc}/components/component.${ext}`,
      code,
    );

    expect(ruleIds(messages)).toEqual(["no-restricted-syntax"]);
  });

  it.each(blocks)("%s で JSX の属性に書くと落ちる", async (block) => {
    const messages = await lint(
      `${fixtureSrc}/${blockFiles[block].replace(/\.ts$/, ".tsx")}`,
      forbidden[0]!.code,
    );

    expect(ruleIds(messages)).toEqual(["no-restricted-syntax"]);
  });

  it.each(forbidden)("$name で書くと落ちる", async ({ code }) => {
    const messages = await lint(`${fixtureSrc}/${blockFiles.components}`, code);

    expect(ruleIds(messages)).toEqual(["no-restricted-syntax"]);
  });

  it("消すと通る", async () => {
    const messages = await lint(
      `${fixtureSrc}/${blockFiles.components}`,
      `export const C = () => <div>{"<b>text</b>"}</div>;\n`,
    );

    expect(messages).toEqual([]);
  });

  it("apps/web/src の components でも落ちる", async () => {
    const messages = await lint(
      "apps/web/src/components/Avatar.tsx",
      forbidden[0]!.code,
    );

    expect(ruleIds(messages)).toEqual(["no-restricted-syntax"]);
  });
});

describe("api/client の外からの通信", () => {
  const names = ["fetch", "XMLHttpRequest"];
  const globalObjects = ["window", "globalThis", "self"];
  const references = names.flatMap((name) => [
    { name, form: "そのまま", code: `export const g = ${name};\n` },
    ...globalObjects.flatMap((object) => [
      {
        name,
        form: `${object}.${name}`,
        code: `export const g = ${object}.${name};\n`,
      },
      {
        name,
        form: `${object}["${name}"]`,
        code: `export const g = ${object}["${name}"];\n`,
      },
      {
        name,
        form: `${object} からの分割代入`,
        code: `const { ${name}: g } = ${object};\nexport { g };\n`,
      },
    ]),
  ]);
  const others = blocks.filter((b) => b !== "api/client");
  const cases = others.flatMap((block) =>
    references.map((r) => ({ block, ...r })),
  );

  it.each(cases)(
    "$block で $name を $form で参照すると落ちる",
    async ({ block, code }) => {
      const messages = await lint(`${fixtureSrc}/${blockFiles[block]}`, code);

      expect(messages).toEqual([
        expect.objectContaining({ line: 1, severity: 2 }),
      ]);
      expect(["no-restricted-globals", "no-restricted-properties"]).toContain(
        messages[0]?.ruleId,
      );
    },
  );

  it.each(references)(
    "api/client で $name を $form で参照するのは通る",
    async ({ code }) => {
      const messages = await lint(
        `${fixtureSrc}/${blockFiles["api/client"]}`,
        code,
      );

      expect(messages).toEqual([]);
    },
  );

  it.each(others)("apps/web/src の %s でも落ちる", async (block) => {
    const messages = await lint(
      `apps/web/src/${block}/X.tsx`,
      `export const g = fetch;\n`,
    );

    expect(ruleIds(messages)).toEqual(["no-restricted-globals"]);
  });

  it.each(others)(
    "%s で、通信のほかの window、globalThis、self の使い方は通る",
    async (block) => {
      const messages = await lint(
        `${fixtureSrc}/${blockFiles[block]}`,
        `export const f = () => [window.location.href, globalThis.scrollY, self.origin];\n`,
      );

      expect(messages).toEqual([]);
    },
  );
});
