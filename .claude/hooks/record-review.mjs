// レビュー役（.claude/agents/reviewer.md）と報告役（.claude/agents/reporter.md）の frontmatter の Stop の hook。
// エージェントの報告の原文を、作業中のチケットのローカルのディレクトリ（.work/T-NNNN/、git の管理外）に残す。
// 報告をほかのエージェントに書き写させず、機械で取り出すため（AGENTS.md の「AI レビュー」）。
// 引数: <エージェントの種類> <ファイル名> <append | overwrite>。
//   append: 時刻とエージェントの ID を見出しにして、原文を囲んで追記する（レビュー役）
//   overwrite: 原文をそのまま書き、末尾にエージェントの ID を添える（報告役）
// 失敗しても作業は止めず、警告を出す（黙って捨てない）。
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  appendFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";

const LOCAL_DIR = ".work";
const [AGENT = "reviewer", RECORD = "ai-review.md", MODE = "append"] =
  process.argv.slice(2);

function warn(message) {
  process.stdout.write(
    JSON.stringify({ systemMessage: `record-review: ${message}` }),
  );
  process.exit(0);
}

function lastHandback(transcriptPath) {
  let report = null;
  for (const line of readFileSync(transcriptPath, "utf8").split("\n")) {
    if (!line.trim()) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const content = entry?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block?.type === "tool_use" && block.name === "SubagentHandback") {
        report = block.input?.message ?? report;
      }
    }
  }
  return report;
}

// 記録の書き終わりより先に発火することがあるので、少し待って読み直す
async function readReport(transcriptPath) {
  for (let i = 0; i < 20; i++) {
    if (existsSync(transcriptPath)) {
      const report = lastHandback(transcriptPath);
      if (report) return report;
    }
    await sleep(250);
  }
  return null;
}

function fence(text) {
  const longest = Math.max(
    2,
    ...[...text.matchAll(/`+/g)].map((m) => m[0].length),
  );
  return "`".repeat(longest + 1);
}

const input = JSON.parse(readFileSync(0, "utf8"));
// エージェントの定義の中でだけ登録しているが、念のため、ほかのエージェントと分かるときは何もしない
if (input.agent_type && input.agent_type !== AGENT) process.exit(0);
if (!["append", "overwrite"].includes(MODE) || RECORD.includes("/")) {
  warn(`引数が正しくない（${process.argv.slice(2).join(" ")}）`);
}

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd;
let branch;
try {
  branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
} catch {
  warn("ブランチ名を読めないので、報告を記録していない");
}

const id = branch.match(/^T-\d{4}/)?.[0];
if (!id) {
  warn(
    `ブランチ名（${branch}）からチケットの ID を読めないので、報告を記録していない`,
  );
}

const report = await readReport(input.agent_transcript_path);
if (!report) {
  warn(
    `${AGENT} の報告を記録から読めなかった（${input.agent_transcript_path}）`,
  );
}

const dir = join(root, LOCAL_DIR, id);
const recordPath = join(dir, RECORD);
const transcript = input.agent_transcript_path.replace(homedir(), "~");
const meta = [
  `- エージェント: ${input.agent_id}`,
  `- セッション: ${input.session_id}`,
  `- 生の記録: \`${transcript}\``,
].join("\n");

try {
  mkdirSync(dir, { recursive: true });
  if (MODE === "overwrite") {
    writeFileSync(recordPath, `${report.trimEnd()}\n\n---\n\n${meta}\n`);
  } else {
    const current = existsSync(recordPath)
      ? readFileSync(recordPath, "utf8")
      : "";
    const f = fence(report);
    const entry = [
      current ? "\n" : `# ${id} の AI レビューの記録\n\n`,
      `## ${new Date().toISOString()}\n\n`,
      `${meta}\n`,
      `\n${f}markdown\n${report.trimEnd()}\n${f}\n`,
    ].join("");
    appendFileSync(
      recordPath,
      (current && !current.endsWith("\n") ? "\n" : "") + entry,
    );
  }
} catch (error) {
  warn(`報告を ${recordPath} に書けなかった（${error.message}）`);
}
