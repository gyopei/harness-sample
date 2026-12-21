import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { findWeakenedSettings } from "../src/supply-chain.ts";

const workspaceYaml = await readFile(
  new URL("../../../pnpm-workspace.yaml", import.meta.url),
  "utf8",
);

function replaceLine(key: string, line: string | null): string {
  const pattern = new RegExp(`^${key}:.*$`, "m");
  expect(workspaceYaml).toMatch(pattern);
  return workspaceYaml.replace(pattern, line ?? "");
}

describe("findWeakenedSettings", () => {
  it("リポジトリの pnpm-workspace.yaml は弱めていない", () => {
    expect(findWeakenedSettings(workspaceYaml)).toEqual([]);
  });

  it.each([
    ["minimumReleaseAge", "minimumReleaseAge: 1439"],
    ["minimumReleaseAge", null],
    ["minimumReleaseAge", 'minimumReleaseAge: "10080"'],
    ["minimumReleaseAge", "minimumReleaseAge: 1440.5"],
    ["trustPolicy", "trustPolicy: off"],
    ["trustPolicy", null],
    ["trustLockfile", "trustLockfile: true"],
    ["trustLockfile", 'trustLockfile: "false"'],
    ["trustLockfile", null],
    ["blockExoticSubdeps", "blockExoticSubdeps: false"],
    ["blockExoticSubdeps", 'blockExoticSubdeps: "true"'],
    ["blockExoticSubdeps", null],
    ["strictDepBuilds", 'strictDepBuilds: "false"'],
    ["strictDepBuilds", "strictDepBuilds: False"],
    ["strictDepBuilds", null],
  ])("%s を %s にすると返す", (key, line) => {
    const problems = findWeakenedSettings(replaceLine(key, line));

    expect(problems).toEqual([expect.stringContaining(key)]);
  });

  it.each([
    ["minimumReleaseAgeStrict", "false"],
    ["minimumReleaseAgeStrict", "False"],
    ["minimumReleaseAgeStrict", '"true"'],
    ["minimumReleaseAgeStrict", '""'],
    ["minimumReleaseAgeStrict", ""],
    ["dangerouslyAllowAllBuilds", "true"],
    ["dangerouslyAllowAllBuilds", "TRUE"],
    ["dangerouslyAllowAllBuilds", '"false"'],
    ["dangerouslyAllowAllBuilds", ""],
  ])("%s: %s を足すと返す", (key, value) => {
    const problems = findWeakenedSettings(
      `${workspaceYaml}\n${key}: ${value}\n`,
    );

    expect(problems).toEqual([expect.stringContaining(key)]);
  });

  it.each([
    ["minimumReleaseAgeStrict", "true"],
    ["dangerouslyAllowAllBuilds", "false"],
  ])("%s: %s は書いてもよい", (key, value) => {
    expect(
      findWeakenedSettings(`${workspaceYaml}\n${key}: ${value}\n`),
    ).toEqual([]);
  });

  it("同じキーを2回書くと、読めずに投げる", () => {
    expect(() =>
      findWeakenedSettings(`${workspaceYaml}\ntrustLockfile: true\n`),
    ).toThrow();
  });

  it("minimumReleaseAge はちょうど 1440 なら返さない", () => {
    expect(
      findWeakenedSettings(
        replaceLine("minimumReleaseAge", "minimumReleaseAge: 1440"),
      ),
    ).toEqual([]);
  });
});

describe("supply-chain.ts を直接流したとき", () => {
  const script = fileURLToPath(
    new URL("../src/supply-chain.ts", import.meta.url),
  );

  async function run(yaml: string) {
    const dir = await mkdtemp(join(tmpdir(), "supply-chain-"));
    try {
      const path = join(dir, "pnpm-workspace.yaml");
      await writeFile(path, yaml);
      return await promisify(execFile)(process.execPath, [script, path]).then(
        ({ stderr }) => ({ code: 0, stderr }),
        (error: { code: number; stderr: string }) => error,
      );
    } finally {
      await rm(dir, { recursive: true });
    }
  }

  it("弱めていなければ 0 で終わる", async () => {
    expect((await run(workspaceYaml)).code).toBe(0);
  });

  it("弱めていれば、何を直すかと、作業者に戻すことを出して 1 で終わる", async () => {
    const { code, stderr } = await run(
      replaceLine("trustPolicy", "trustPolicy: off"),
    );

    expect(code).toBe(1);
    expect(stderr).toContain("pnpm-workspace.yaml: trustPolicy");
    expect(stderr).toContain("作業者に戻す");
  });
});
