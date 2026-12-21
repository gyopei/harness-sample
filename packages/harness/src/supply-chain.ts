import { readFile } from "node:fs/promises";
import { parse } from "yaml";

/**
 * pnpm-workspace.yaml の依存の守りの設定のうち、弱めているものを返す。守り自体は pnpm がインストールのときにかける。
 * 値は型まで比べる。真偽値の設定に文字列（"false" など）を書いても通さない。理由は ADR-0039。
 */
export function findWeakenedSettings(workspaceYaml: string): string[] {
  const settings = (parse(workspaceYaml) ?? {}) as Record<string, unknown>;
  const problems: string[] = [];

  const age = settings.minimumReleaseAge;
  if (typeof age !== "number" || !Number.isInteger(age) || age < 1440) {
    problems.push(
      `minimumReleaseAge を 1440 分（1日）以上の整数で書く（今: ${JSON.stringify(age) ?? "なし"}）`,
    );
  }
  if (
    "minimumReleaseAgeStrict" in settings &&
    settings.minimumReleaseAgeStrict !== true
  ) {
    problems.push("minimumReleaseAgeStrict を書くなら true にする");
  }
  if (settings.strictDepBuilds !== true) {
    problems.push("strictDepBuilds: true を書く");
  }
  if (settings.blockExoticSubdeps !== true) {
    problems.push("blockExoticSubdeps: true を書く");
  }
  if (settings.trustPolicy !== "no-downgrade") {
    problems.push("trustPolicy: no-downgrade を書く");
  }
  if (settings.trustLockfile !== false) {
    problems.push("trustLockfile: false を書く");
  }
  if (
    "dangerouslyAllowAllBuilds" in settings &&
    settings.dangerouslyAllowAllBuilds !== false
  ) {
    problems.push("dangerouslyAllowAllBuilds を書くなら false にする");
  }
  return problems;
}

if (import.meta.main) {
  // 引数がなければリポジトリの pnpm-workspace.yaml を読む。引数はテストが別のファイルを渡すために使う
  const path =
    process.argv[2] ?? new URL("../../../pnpm-workspace.yaml", import.meta.url);
  const problems = findWeakenedSettings(await readFile(path, "utf8"));
  for (const problem of problems) {
    console.error(`pnpm-workspace.yaml: ${problem}`);
  }
  if (problems.length > 0) {
    console.error(
      "依存の守りを弱めずに済む方法を探す（例: 公開から日の浅い版を避ける）。弱めるしかないなら、作業者に戻す",
    );
    process.exitCode = 1;
  }
}
