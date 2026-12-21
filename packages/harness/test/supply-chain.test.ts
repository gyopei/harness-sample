import { readFile } from "node:fs/promises";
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
});
