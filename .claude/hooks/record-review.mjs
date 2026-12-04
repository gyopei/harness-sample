// レビュー役（.claude/agents/reviewer.md）の frontmatter の Stop の hook。
// 報告の原文を、作業中のチケットのローカルのディレクトリ（.work/T-NNNN/、git の管理外）に追記する。
// 報告を実装役に書き写させず、機械で取り出すため（AGENTS.md の「AI レビュー」）。
// 失敗しても作業は止めず、警告を出す（黙って捨てない）。
import { execFileSync } from "node:child_process";
import { readFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";

const REVIEWER = "reviewer";
const LOCAL_DIR = ".work";
const RECORD = "ai-review.md";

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
// reviewer の定義の中でだけ登録しているが、念のため、ほかのエージェントと分かるときは何もしない
if (input.agent_type && input.agent_type !== REVIEWER) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd;
let branch;
try {
  branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
} catch {
  warn("ブランチ名を読めないので、レビューの報告を記録していない");
}

const id = branch.match(/^T-\d{4}/)?.[0];
if (!id) {
  warn(
    `ブランチ名（${branch}）からチケットの ID を読めないので、レビューの報告を記録していない`,
  );
}

const report = await readReport(input.agent_transcript_path);
if (!report) {
  warn(
    `レビュー役の報告を記録から読めなかった（${input.agent_transcript_path}）`,
  );
}

const dir = join(root, LOCAL_DIR, id);
const recordPath = join(dir, RECORD);
const current = existsSync(recordPath) ? readFileSync(recordPath, "utf8") : "";
const transcript = input.agent_transcript_path.replace(homedir(), "~");
const f = fence(report);
const entry = [
  current ? "\n" : `# ${id} の AI レビューの記録\n\n`,
  `## ${new Date().toISOString()}\n`,
  `\n- エージェント: ${input.agent_id}`,
  `\n- セッション: ${input.session_id}`,
  `\n- 生の記録: \`${transcript}\`\n`,
  `\n${f}markdown\n${report.trimEnd()}\n${f}\n`,
].join("");

try {
  mkdirSync(dir, { recursive: true });
  appendFileSync(
    recordPath,
    (current && !current.endsWith("\n") ? "\n" : "") + entry,
  );
} catch (error) {
  warn(`レビューの報告を ${recordPath} に書けなかった（${error.message}）`);
}
