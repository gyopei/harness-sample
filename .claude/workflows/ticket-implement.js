export const meta = {
  name: "ticket-implement",
  description:
    "doing のチケットを、実装から AI レビューと報告まで進める（チケットはブランチ名から取る）",
  whenToUse:
    "チケットを doing にし、チケットの ID で始まるブランチを切ったあと。共有の場（チケットの状態、チケットの起票、push、PR）には書かない",
  phases: [
    { title: "準備" },
    { title: "実装" },
    { title: "レビュー" },
    { title: "仕分けて直す" },
    { title: "再レビュー" },
    { title: "仕分け" },
    { title: "報告" },
  ],
};

// 作業の流れは AGENTS.md の「作業の流れ」と「AI レビュー」。このスクリプトは、段の順番、
// 再レビューの回数、止めて返す条件を守らせる。各段は新しいコンテキストのエージェントで、
// 段から段へは、作業ブランチのコミットと .work/<チケットの ID>/ のファイルで受け渡す。
// プロンプトには、チケットの ID のほかに、前の段の説明を入れない。

// どの段も、共有の場に書かない
const LOCAL_ONLY = [
  "チケットのファイルは読むだけで、状態も含めて書き換えない。チケットを起こさない。push も PR の作成もしない。",
  "範囲外の作業を見つけたら、手を付けずに、.work/{id}/drafts.md に proposed のチケットの下書きを追記する（書式は tickets/README.md）。",
].join("\n");

const PREPARE = {
  type: "object",
  properties: {
    ok: { type: "boolean" },
    ticket: {
      type: "string",
      description: "チケットの ID（T-NNNN）。取れなければ空",
    },
    reason: { type: "string", description: "ok が false のときの理由" },
  },
  required: ["ok", "ticket", "reason"],
};

const WORK = {
  type: "object",
  properties: {
    status: {
      type: "string",
      enum: ["passed", "check_failed", "criteria_conflict"],
      description:
        "passed: just check が通り、コミットした。check_failed: 何度か直しても just check が通らない。criteria_conflict: 完了条件のとおりにはできない",
    },
    fixed: {
      type: "integer",
      description: "仕分けて直す段で、直した指摘の数。実装の段では 0",
    },
    reason: {
      type: "string",
      description: "passed 以外のときの理由",
    },
  },
  required: ["status", "fixed", "reason"],
};

const RECORD = {
  type: "object",
  properties: {
    status: { type: "string", enum: ["recorded", "criteria_conflict"] },
    reason: { type: "string" },
  },
  required: ["status", "reason"],
};

const REPORT = {
  type: "object",
  properties: {
    checkPassed: { type: "boolean" },
    head: { type: "string", description: "just check を流したコミット" },
    reportPath: { type: "string" },
  },
  required: ["checkPassed", "head", "reportPath"],
};

function stop(stage, result) {
  log(`${stage}で止めた: ${result.reason}`);
  return { stopped: stage, ...result };
}

// 準備: CI と同じ準備をそろえ、前提を確かめる
phase("準備");
const prepared = await agent(
  [
    "ワークフローの準備をする。次を順に行い、どれかが満たせなければ、そこで ok: false と理由を返す。",
    "1. `git rev-parse --abbrev-ref HEAD` のブランチ名の先頭から、チケットの ID（T- と4桁の数字）を取る",
    "2. tickets/ にあるそのチケットのファイルの frontmatter が `status: doing` である",
    "3. `git status --porcelain` が空（未コミットの変更がない）",
    "4. `just install` が成功する",
    "5. `just up` が成功する",
    "ファイルは書き換えない。",
  ].join("\n"),
  { label: "準備", phase: "準備", schema: PREPARE, effort: "low" },
);
if (!prepared?.ok)
  return stop("準備", {
    reason: prepared?.reason ?? "準備の段が結果を返さなかった",
  });
const id = prepared.ticket;
const local = LOCAL_ONLY.replaceAll("{id}", id);

// 実装
phase("実装");
const implemented = await agent(
  [
    `チケット ${id} を実装する。あなたは実装役。`,
    "",
    "- 完了条件を確かめるテストを先に書き、落ちることを確かめてコミットする（期待のチェックポイント）。コミットのメッセージの末尾、`Refs:` と同じところに `Checkpoint: " +
      id +
      "` の行を足す。落ちるテストを書けないチケット（docs、harness の多く）では省く",
    "- 実装し、`just check` を通してコミットする。何度か直しても通らなければ、check_failed で返す",
    "- 完了条件のとおりにはできないと分かったら、そこで止め、criteria_conflict で理由を返す。完了条件は書き換えない",
    `- 実装中に判断したこと（選んだことと理由）を、.work/${id}/notes.md の「## 実装で判断したこと」の節に書く`,
    local,
  ].join("\n"),
  { label: "実装", phase: "実装", schema: WORK },
);
if (implemented?.status !== "passed")
  return stop(
    "実装",
    implemented ?? { reason: "実装の段が結果を返さなかった" },
  );

// 実装のレビュー。報告は、レビュー役の定義の hook が .work/<ID>/ai-review.md に原文のまま残す。
// schema を付けると hook が報告を取り出せないので、文章で返させ、スクリプトでは使わない
const review = (label) =>
  agent(`チケット: ${id}`, { label, phase: label, agentType: "reviewer" });

const triage = [
  `.work/${id}/ai-review.md の最新の記録（最後の見出し）が、チケット ${id} の実装のレビューの報告である。`,
  `.work/${id}/notes.md に「## <その記録の見出しの時刻> のレビューの仕分け」の節を足し、指摘の番号ごとに対応を書く。仕分けは AGENTS.md の「指摘の仕分け」のとおり。ただし、範囲外は下書きにし、完了条件と食い違うときはチケットを blocked にせず criteria_conflict で返す。`,
  "質問には答えを書く。適合の食い違いは仕分けずに並べる。",
].join("\n");

phase("レビュー");
await review("レビュー");

phase("仕分けて直す");
const fixed = await agent(
  [
    triage,
    "直すと仕分けた指摘を直し、`just check` を通してコミットする。何度か直しても通らなければ、check_failed で返す。fixed には直した指摘の数を入れる。",
    local,
  ].join("\n"),
  { label: "仕分けて直す", phase: "仕分けて直す", schema: WORK },
);
if (fixed?.status !== "passed")
  return stop(
    "仕分けて直す",
    fixed ?? { reason: "仕分けて直す段が結果を返さなかった" },
  );

// 再レビューは1回まで。直したものがあるときだけ
if (fixed.fixed > 0) {
  phase("再レビュー");
  await review("再レビュー");

  phase("仕分け");
  const recorded = await agent(
    [
      triage,
      "これは再レビューで、ここで残った指摘は直さない。対応の欄には「直さずに作業者に渡す」と書き、直すべきかの見立てを添える。",
      local,
    ].join("\n"),
    { label: "仕分け", phase: "仕分け", schema: RECORD },
  );
  if (recorded?.status !== "recorded")
    return stop(
      "仕分け",
      recorded ?? { reason: "仕分けの段が結果を返さなかった" },
    );
}

// 報告。実装役の説明は渡さず、成果物だけを読ませる。
// 人が最初に読むもの（何をどう作ったか、判断、残った指摘、食い違い）を上に、記録を下に置く
phase("報告");
const report = await agent(
  [
    `チケット ${id} の作業の報告を書く。あなたは報告役で、実装もレビューもしていない。`,
    "",
    "読むもの: チケット、`git log main..HEAD`、`git diff main...HEAD`、" +
      `.work/${id}/ の ai-review.md、notes.md、drafts.md。`,
    "HEAD で `just check` を1回流し、その結果を使う。ほかのファイルは書き換えない。drafts.md も書き換えない。",
    "",
    `.work/${id}/report.md を上書きで書く。読み手は、実装もレビューも見ていない作業者。報告だけで理解できるように書く。節は次の順。`,
    "1. 「実装のサマリ」: チケットの「やること」を、どう実現したか。何を作り、どこに置き、どう振る舞うか",
    "2. 「判断したこと」: 実装役やレビューへの対応で、チケットや設計書に書いていないことを選んだもの",
    "3. 「残った指摘」: 直していない指摘（再レビューの後に残ったもの、却下したもの、範囲外にしたもの）",
    "4. 「適合の食い違い」: 設計書と実装の食い違い",
    "5. 「作業者が決めること」",
    "6. 「チケットのメモの下書き」: tickets/README.md の「AI レビューとチケットのメモ」の項目と書き方のとおり。作業者が手を入れてからチケットに貼る",
    "7. 「記録」: just check の結果と流したコミット、コミットの一覧とチェックポイント（`Checkpoint: " +
      id +
      "` の行）の有無、レビューごとの指摘の数と対応の内訳",
    "",
    "2〜4 は、1件ごとに見出しを立て、見出しは何の件かを簡潔に書く。本文には次を書く。",
    "- 何が必要だったか、何が問題か。食い違いなら、設計書には何と書いてあり（変更前の記述なら変更前のもの）、実装はどうなっていて、どこが食い違うか",
    "- どう対応したか、しなかったか。その理由と、直すならどうするかの見立て",
    "- 出どころ: ai-review.md の何回目の指摘・質問・食い違いの何番か、notes.md のどの節か。原文は書き写さず、人が原文に当たれるようにする",
    "記録から読み取れないことは推測で埋めず、読み取れないと書く。",
  ].join("\n"),
  { label: "報告", phase: "報告", schema: REPORT },
);
return report;
