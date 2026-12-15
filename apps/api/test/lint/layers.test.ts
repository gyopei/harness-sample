import { fileURLToPath } from "node:url";
import { ESLint, type Linter } from "eslint";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const eslintIncludingFixtures = new ESLint({ cwd: repoRoot, ignore: false });

const fixtureSrc = "apps/api/test/fixtures/layers/src";

const layerFiles = {
  adapter: "adapters/node.ts",
  http: "http/app.ts",
  "module-http": "modules/sample/http/routes.ts",
  "transaction-script": "modules/sample/transaction-scripts/script.ts",
  domain: "modules/sample/domain/rule.ts",
  repository: "modules/sample/repositories/repository.ts",
  db: "db/schema.ts",
  shared: "shared/config.ts",
} as const;
type Layer = keyof typeof layerFiles;

const layerOf: Record<Layer, string> = {
  adapter: "adapter",
  http: "http",
  "module-http": "http",
  "transaction-script": "transaction-script",
  domain: "domain",
  repository: "repository",
  db: "db",
  shared: "shared",
};

const arrows: Record<string, string[]> = {
  adapter: ["http", "db", "shared"],
  http: ["transaction-script", "shared"],
  "transaction-script": ["domain", "repository", "shared"],
  domain: [],
  repository: ["db"],
  db: [],
  shared: [],
};

const layers = Object.keys(layerFiles) as Layer[];

async function lint(file: string, code: string): Promise<Linter.LintMessage[]> {
  const [result] = await eslintIncludingFixtures.lintText(code, {
    filePath: `${repoRoot}${file}`,
  });
  return result?.messages ?? [];
}

function relativeImport(from: Layer, to: Layer): string {
  const fromDir = layerFiles[from].split("/").slice(0, -1);
  return `${"../".repeat(fromDir.length) || "./"}${layerFiles[to]}`;
}

function ruleIds(messages: Linter.LintMessage[]): (string | null)[] {
  return messages.map((m) => m.ruleId);
}

describe("層の依存の向き", () => {
  const cases = layers.flatMap((from) => layers.map((to) => ({ from, to })));

  it.each(cases)("$from から $to への import", async ({ from, to }) => {
    const code = `export {};\nimport "${relativeImport(from, to)}";\n`;
    const messages = await lint(`${fixtureSrc}/${layerFiles[from]}`, code);

    const fromLayer = layerOf[from];
    const toLayer = layerOf[to];
    const allowed =
      fromLayer === toLayer || arrows[fromLayer]!.includes(toLayer);

    if (allowed) {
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

  it("apps/api/src の中でも、ドメイン層から HTTP 層への import で落ちる", async () => {
    const messages = await lint(
      "apps/api/src/modules/sample/domain/rule.ts",
      `import "../../../http/app.ts";\n`,
    );

    expect(messages).toEqual([
      expect.objectContaining({
        ruleId: "boundaries/dependencies",
        line: 1,
        severity: 2,
      }),
    ]);
  });

  it("apps/api/src の中でも、HTTP層から DB の接続（src/db）への import で落ちる", async () => {
    const messages = await lint(
      "apps/api/src/http/app.ts",
      `import "../db/client.ts";\n`,
    );

    expect(messages).toEqual([
      expect.objectContaining({
        ruleId: "boundaries/dependencies",
        line: 1,
        severity: 2,
      }),
    ]);
  });

  it("just lint は apps/api/src を検査の対象から除かない", async () => {
    const linted = new ESLint({ cwd: repoRoot });

    expect(
      await linted.isPathIgnored(`${repoRoot}apps/api/src/http/app.ts`),
    ).toBe(false);
    expect(
      await linted.isPathIgnored(
        `${repoRoot}apps/api/src/modules/sample/domain/rule.ts`,
      ),
    ).toBe(false);
  });

  it.each(["apps/api/src/misc.ts", "apps/api/src/modules/sample/util.ts"])(
    "apps/api/src の中で、どの層にも入らないファイル（%s）は落ちる",
    async (file) => {
      const messages = await lint(file, `export {};\n`);

      expect(ruleIds(messages)).toEqual(["boundaries/no-unknown-files"]);
    },
  );

  it.each([
    {
      name: "型だけの import",
      code: `import type { createApp } from "../../../http/app.ts";\nexport type X = typeof createApp;\n`,
    },
    { name: "再エクスポート", code: `export * from "../../../http/app.ts";\n` },
    {
      name: "動的 import",
      code: `export const f = () => import("../../../http/app.ts");\n`,
    },
  ])("ドメイン層から HTTP層への $name で落ちる", async ({ code }) => {
    const messages = await lint(`${fixtureSrc}/${layerFiles.domain}`, code);

    expect(messages).toEqual([
      expect.objectContaining({ ruleId: "boundaries/dependencies", line: 1 }),
    ]);
  });

  it("存在しないファイルへの import は落ちる（層を判定できない依存を見逃さない）", async () => {
    const messages = await lint(
      `${fixtureSrc}/${layerFiles.http}`,
      `import "./missing.ts";\n`,
    );

    expect(ruleIds(messages)).toEqual(["boundaries/no-unknown-dependencies"]);
  });
});

describe("外部のパッケージへの依存", () => {
  it.each(["hono", "node:crypto", "crypto", "zod", "@conduit/api-contract"])(
    "ドメイン層から %s への import で落ちる",
    async (source) => {
      const messages = await lint(
        `${fixtureSrc}/${layerFiles.domain}`,
        `import "${source}";\n`,
      );

      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: "boundaries/dependencies",
          line: 1,
          severity: 2,
        }),
      ]);
    },
  );

  it.each(["hono", "hono/http-exception", "@hono/node-server"])(
    "トランザクションスクリプト層から %s への import で落ちる",
    async (source) => {
      const messages = await lint(
        `${fixtureSrc}/${layerFiles["transaction-script"]}`,
        `import "${source}";\n`,
      );

      expect(ruleIds(messages)).toEqual(["boundaries/dependencies"]);
    },
  );

  it.each([
    "adapter",
    "http",
    "module-http",
    "repository",
    "db",
    "shared",
  ] as const)(
    "%s から外部のパッケージと Node.js の組み込みへの import は通る",
    async (from) => {
      const messages = await lint(
        `${fixtureSrc}/${layerFiles[from]}`,
        `import "hono";\nimport "node:crypto";\n`,
      );

      expect(messages).toEqual([]);
    },
  );

  it("トランザクションスクリプト層から Hono と DB のパッケージのほかの外部のパッケージと Node.js の組み込みへの import は通る", async () => {
    const messages = await lint(
      `${fixtureSrc}/${layerFiles["transaction-script"]}`,
      `import "node:crypto";\nimport "zod";\n`,
    );

    expect(messages).toEqual([]);
  });

  it.each([
    "adapter",
    "http",
    "module-http",
    "transaction-script",
    "shared",
  ] as const)(
    "%s から DB のパッケージ（pg、drizzle-orm）への import で落ちる（DB にはリポジトリを通してつなぐ）",
    async (from) => {
      for (const code of [
        `import "pg";\n`,
        `import "pg/lib/client";\n`,
        `import "drizzle-orm";\n`,
        `import "drizzle-orm/pg-core";\n`,
        `import "drizzle-orm/node-postgres";\n`,
        `import type { Pool } from "pg";\nexport type X = Pool;\n`,
      ]) {
        const messages = await lint(`${fixtureSrc}/${layerFiles[from]}`, code);

        expect(ruleIds(messages)).toEqual(["boundaries/dependencies"]);
      }
    },
  );

  it("リポジトリ層から pg への import で落ちる（リポジトリは drizzle を通す）", async () => {
    for (const code of [
      `import "pg";\n`,
      `import "pg/lib/client";\n`,
      `import type { Pool } from "pg";\nexport type X = Pool;\n`,
    ]) {
      const messages = await lint(
        `${fixtureSrc}/${layerFiles.repository}`,
        code,
      );

      expect(ruleIds(messages)).toEqual(["boundaries/dependencies"]);
    }
  });

  it("db から pg と drizzle-orm への import は通る", async () => {
    const messages = await lint(
      `${fixtureSrc}/${layerFiles.db}`,
      `import "pg";\nimport "drizzle-orm";\nimport "drizzle-orm/node-postgres";\n`,
    );

    expect(messages).toEqual([]);
  });

  it.each([
    "http",
    "module-http",
    "transaction-script",
    "repository",
    "db",
    "shared",
  ] as const)(
    "%s から pino への import で落ちる（ロガーは shared の型で受け取る）",
    async (from) => {
      for (const code of [
        `import "pino";\n`,
        `import "pino/file";\n`,
        `import type { Logger } from "pino";\nexport type X = Logger;\n`,
      ]) {
        const messages = await lint(`${fixtureSrc}/${layerFiles[from]}`, code);

        expect(ruleIds(messages)).toEqual(["boundaries/dependencies"]);
      }
    },
  );

  it("アダプターから pino への import は通る", async () => {
    const messages = await lint(
      `${fixtureSrc}/${layerFiles.adapter}`,
      `import "pino";\n`,
    );

    expect(messages).toEqual([]);
  });

  it("リポジトリ層から drizzle-orm への import は通る", async () => {
    const messages = await lint(
      `${fixtureSrc}/${layerFiles.repository}`,
      `import "drizzle-orm";\n`,
    );

    expect(messages).toEqual([]);
  });
});

describe("ドメイン層の時刻と乱数", () => {
  const forbidden = [
    { name: "new Date()", code: "export const f = () => new Date();\n" },
    { name: "Date.now()", code: "export const f = () => Date.now();\n" },
    { name: "Math.random()", code: "export const f = () => Math.random();\n" },
    {
      name: "crypto.randomUUID()",
      code: "export const f = () => crypto.randomUUID();\n",
    },
    { name: "fetch()", code: "export const f = () => fetch('/');\n" },
    {
      name: "crypto.getRandomValues()",
      code: "export const f = () => crypto.getRandomValues(new Uint8Array(1));\n",
    },
    { name: "Math.random の参照", code: "export const f = Math.random;\n" },
    {
      name: 'Math["random"]()',
      code: 'export const f = () => Math["random"]();\n',
    },
    {
      name: "Math からの random の分割代入",
      code: "export const { random } = Math;\n",
    },
    {
      name: "globalThis.Date.now()",
      code: "export const f = () => globalThis.Date.now();\n",
    },
    {
      name: "global.Date.now()",
      code: "export const f = () => global.Date.now();\n",
    },
    {
      name: "performance.now()",
      code: "export const f = () => performance.now();\n",
    },
    {
      name: "process.hrtime()",
      code: "export const f = () => process.hrtime();\n",
    },
  ];

  it.each(forbidden)("ドメイン層で $name を使うと落ちる", async ({ code }) => {
    const messages = await lint(`${fixtureSrc}/${layerFiles.domain}`, code);

    expect(messages).toEqual([
      expect.objectContaining({ line: 1, severity: 2 }),
    ]);
    expect(["no-restricted-globals", "no-restricted-syntax"]).toContain(
      messages[0]?.ruleId,
    );
  });

  it("apps/api/src のドメイン層でも、Date を使うと落ちる", async () => {
    const messages = await lint(
      "apps/api/src/modules/sample/domain/rule.ts",
      "export const f = () => new Date();\n",
    );

    expect(ruleIds(messages)).toEqual(["no-restricted-globals"]);
  });

  it("ドメイン層で、引数の型として Date を書くのは通る", async () => {
    const messages = await lint(
      `${fixtureSrc}/${layerFiles.domain}`,
      "export const f = (now: Date): number => now.getTime();\n",
    );

    expect(messages).toEqual([]);
  });

  it.each(forbidden)(
    "トランザクションスクリプト層で $name を使うのは通る",
    async ({ code }) => {
      const messages = await lint(
        `${fixtureSrc}/${layerFiles["transaction-script"]}`,
        code,
      );

      expect(messages).toEqual([]);
    },
  );
});
