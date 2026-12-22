import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
const eslint = new ESLint({ cwd: repoRoot });

const unitTest = "packages/harness/test/sample.test.ts";
const e2eTest = "apps/web/e2e/sample.spec.ts";
const source = "packages/harness/src/sample.ts";

async function errorRules(file: string, code: string) {
  const [result] = await eslint.lintText(code, {
    filePath: `${repoRoot}${file}`,
  });
  return (result?.messages ?? [])
    .filter((m) => m.severity === 2)
    .map((m) => m.ruleId);
}

describe("テストを流さない書き方", () => {
  it.each([
    [unitTest, 'it.skip("a", () => {});'],
    [unitTest, 'it.only("a", () => {});'],
    [unitTest, 'it.todo("a");'],
    [unitTest, 'it.skipIf(true)("a", () => {});'],
    [unitTest, 'it.skip.each([1])("a", () => {});'],
    [unitTest, 'describe.skip("a", () => {});'],
    [unitTest, 'describe.only("a", () => {});'],
    [e2eTest, 'test.skip("a", () => {});'],
    [e2eTest, "test.skip();"],
    [e2eTest, 'test.only("a", () => {});'],
    [e2eTest, 'test.fixme("a", () => {});'],
    [e2eTest, 'test.describe.skip("a", () => {});'],
    [e2eTest, 'test.describe.only("a", () => {});'],
    ["apps/web/e2e/sample.setup.ts", 'setup.skip("a", () => {});'],
    ["apps/api/test/unit/sample.test.ts", 'it.skip("a", () => {});'],
    ["apps/web/test/pages/sample.test.tsx", 'it.skip("a", () => {});'],
    ["apps/web/src/pages/sample.test.ts", 'it.skip("a", () => {});'],
  ])("%s の %s は落ちる", async (file, code) => {
    expect(await errorRules(file, `${code}\n`)).toEqual([
      "no-restricted-syntax",
    ]);
  });

  it.each([
    [unitTest, 'it("a", () => {});'],
    [unitTest, 'it.each([1])("a", () => {});'],
    [e2eTest, 'test.describe("a", () => {});'],
    [source, "iterator.skip(1);"],
  ])("%s の %s は通る", async (file, code) => {
    expect(await errorRules(file, `${code}\n`)).toEqual([]);
  });
});

describe("検査を無効にするコメント", () => {
  const requireDescription =
    "@eslint-community/eslint-comments/require-description";
  const banTsComment = "@typescript-eslint/ban-ts-comment";

  it.each([
    ["// eslint-disable-next-line no-debugger\ndebugger;", requireDescription],
    ["debugger; // eslint-disable-line no-debugger", requireDescription],
    ["/* eslint-disable no-debugger */\ndebugger;", requireDescription],
    ["/* eslint-disable */\ndebugger;", requireDescription],
    ['/* eslint no-debugger: "off" */\ndebugger;', requireDescription],
    ["// @ts-expect-error\nexport const a: string = 1;", banTsComment],
  ])("理由がないと落ちる: %s", async (code, rule) => {
    expect(await errorRules(source, `${code}\n`)).toEqual([rule]);
  });

  it.each([
    "// eslint-disable-next-line no-debugger -- 止めて調べる例のため\ndebugger;",
    "/* eslint-disable no-debugger -- 止めて調べる例のため */\ndebugger;",
    "// @ts-expect-error 型の誤りを確かめる\nexport const a: string = 1;",
  ])("理由があれば通る: %s", async (code) => {
    expect(await errorRules(source, `${code}\n`)).toEqual([]);
  });

  it("何も止めていない無効化は、理由があっても落ちる", async () => {
    const code =
      "// eslint-disable-next-line no-debugger -- もう要らない\nexport const a = 1;\n";

    expect(await errorRules(source, code)).toEqual([null]);
  });
});
