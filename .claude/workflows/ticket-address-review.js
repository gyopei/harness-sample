export const meta = {
  name: "ticket-address-review",
  description:
    "作業者のローカルのレビューの指摘（.work/<ID>/worker-review.md）に、仕分けて対応し、AI レビューと報告まで進める（チケットはブランチ名から取る）",
  whenToUse:
    "ticket-implement のあと、作業者が .work/<ID>/worker-review.md に指摘の節を足したとき。共有の場（チケットの状態、チケットの起票、push、PR）には書かない",
  phases: [
    { title: "準備" },
    { title: "仕分けて直す" },
    { title: "レビュー" },
    { title: "仕分け" },
    { title: "報告" },
  ],
};

// 作業の流れは AGENTS.md の「作業の流れ」と「作業者の指摘」。このスクリプトは、段の順番と、
// 止めて返す条件を守らせる。各段は新しいコンテキストのエージェントで、段から段へは、
// 作業ブランチのコミットと .work/<チケットの ID>/ のファイルで受け渡す。
// 指摘は worker-review.md からだけ読む。起動の引数や、対話役の要約では受け取らない。
// プロンプトには、チケットの ID、指摘の節の見出し、コミットのほかに、前の段の説明を入れない。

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
    sections: {
      type: "array",
      items: { type: "string" },
      description:
        "まだ対応していない、worker-review.md の節の見出し（`## ` を除いた文字列）。書かれた順",
    },
    base: {
      type: "string",
      description: "HEAD のコミットのハッシュ（40文字）",
    },
    reason: { type: "string", description: "ok が false のときの理由" },
  },
  required: ["ok", "ticket", "sections", "base", "reason"],
};

const WORK = {
  type: "object",
  properties: {
    status: {
      type: "string",
      enum: ["passed", "check_failed", "criteria_conflict"],
      description:
        "passed: 仕分けを書き、直したものは just check を通してコミットした。check_failed: 何度か直しても just check が通らない。criteria_conflict: 完了条件を変える指摘がある",
    },
    fixed: {
      type: "integer",
      description: "直した指摘の数",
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

function stop(stage, result) {
  log(`${stage}で止めた: ${result.reason}`);
  return { stopped: stage, ...result };
}

// 準備: CI と同じ準備をそろえ、前提と、まだ対応していない指摘の節を確かめる
phase("準備");
const prepared = await agent(
  [
    "ワークフローの準備をする。次を順に行い、どれかが満たせなければ、そこで ok: false と理由を返す。",
    "1. `git rev-parse --abbrev-ref HEAD` のブランチ名の先頭から、チケットの ID（T- と4桁の数字）を取る",
    "2. tickets/ にあるそのチケットのファイルの frontmatter が `status: doing` である",
    "3. `git status --porcelain` が空（未コミットの変更がない）",
    "4. .work/<ID>/worker-review.md の `## ` で始まる見出しのうち、.work/<ID>/notes.md に「## <その見出し> の作業者の指摘への対応」の節がないものが1つ以上ある。それらを、書かれた順に sections に入れる（`## ` は除く）。worker-review.md に同じ見出しが2つ以上あれば、対応済みかを見分けられないので、ok: false で返す",
    "5. `just install` が成功する",
    "6. `just up` が成功する",
    "7. `git rev-parse HEAD` を base に入れる",
    "ファイルは書き換えない。worker-review.md と notes.md は、見出しを見るためにだけ読む。",
  ].join("\n"),
  { label: "準備", phase: "準備", schema: PREPARE, effort: "low" },
);
if (!prepared?.ok)
  return stop("準備", {
    reason: prepared?.reason ?? "準備の段が結果を返さなかった",
  });
// ID、見出し、コミットはプロンプトと .work/ のパスにそのまま入るので、形をスクリプトで確かめる
const { ticket: id, sections, base } = prepared;
if (!/^T-\d{4}$/.test(id))
  return stop("準備", {
    reason: `準備の段が返したチケットの ID が T-NNNN の形でない: ${JSON.stringify(id)}`,
  });
if (
  !Array.isArray(sections) ||
  sections.length === 0 ||
  sections.some((s) => typeof s !== "string" || !s.trim() || /\n/.test(s))
)
  return stop("準備", {
    reason: `準備の段が返した指摘の節の見出しが、1行の文字列の並びでない: ${JSON.stringify(sections)}`,
  });
if (!/^[0-9a-f]{40}$/.test(base))
  return stop("準備", {
    reason: `準備の段が返したコミットが、ハッシュの形でない: ${JSON.stringify(base)}`,
  });
const local = LOCAL_ONLY.replaceAll("{id}", id);
const headings = sections.map((s) => `- ${s}`).join("\n");

// 作業者の指摘を仕分けて直す。AI の指摘と違い、却下しない
phase("仕分けて直す");
const addressed = await agent(
  [
    `チケット ${id} の、作業者のローカルのレビューの指摘に対応する。あなたは実装役。`,
    `.work/${id}/worker-review.md の次の節が、まだ対応していない作業者の指摘である。書いたのは作業者か、作業者の指示を受けた対話役で、どちらも作業者の指摘として扱う。`,
    headings,
    "",
    `節ごとに、.work/${id}/notes.md に「## <節の見出し> の作業者の指摘への対応」の節を足す。指摘を1件ずつに分けて番号を振り（1つの文に、仕分けの違うことが複数入っていれば分ける）、作業者の文を引用し（言い換えない）、次のどれに仕分けたかと対応を書く。仕分けは AGENTS.md の「作業者の指摘の仕分け」のとおり。`,
    "- 直す: 直す前に、指摘が事実として正しいかを確かめ、確かめたことを書く。直して `just check` を通し、コミットする。事実と食い違うと分かったら、直さずに「同意できない」にする",
    "- 説明する: 問い、説明の求め。コードは変えず、説明を書く。問いを、直せという意味に読み替えない",
    "- 作業者が決めること: 設計の案を選ぶなど、作業者の判断があれば範囲の中で直せるもの。直さずに、案を並べて返す",
    "- 完了条件を変える: チケットの「やらないこと」にかかるもの、完了条件と矛盾するものだけ。範囲の中の観点を足すことは、完了条件の変更ではない（完了条件は下限、tickets/README.md）。完了条件は書き換えない",
    "- 範囲外: drafts.md に proposed のチケットの下書きを置く",
    "- 共有の場に出す候補: 別のチケットへの書き足しなど、共有の場への書き込みを求めるもの。drafts.md に、どこに何を書くかの下書きを置く",
    "- 同意できない: 根拠（コードか文書）を書き、直さずに残す。黙って捨てない",
    "",
    "完了条件を変える指摘が1つでもあれば、仕分けを notes.md に書いたところで止め、どれも直さずに criteria_conflict で理由を返す。",
    "直すものがあれば、`just check` を通してコミットする。何度か直しても通らなければ、check_failed で返す。fixed には直した指摘の数を入れる。",
    local,
  ].join("\n"),
  { label: "仕分けて直す", phase: "仕分けて直す", schema: WORK },
);
if (addressed?.status !== "passed")
  return stop(
    "仕分けて直す",
    addressed ?? { reason: "仕分けて直す段が結果を返さなかった" },
  );

// 直したものがあるときだけ、修正の差分をレビュー役が1回レビューする。ここで残った指摘は直さない。
// 報告は、レビュー役の定義の hook が .work/<ID>/ai-review.md に原文のまま残す
if (addressed.fixed > 0) {
  phase("レビュー");
  await agent(`チケット: ${id}\nレビューの範囲: ${base}..HEAD`, {
    label: "レビュー",
    phase: "レビュー",
    agentType: "reviewer",
  });

  phase("仕分け");
  const recorded = await agent(
    [
      `.work/${id}/ai-review.md の最新の記録（最後の見出し）が、チケット ${id} の、作業者の指摘への修正（${base}..HEAD）のレビューの報告である。`,
      `.work/${id}/notes.md に「## <その記録の見出しの時刻> のレビューの仕分け」の節を足し、指摘の番号ごとに対応を書く。仕分けは AGENTS.md の「指摘の仕分け」のとおり。ただし、範囲外は下書きにし、完了条件と食い違うときはチケットを blocked にせず criteria_conflict で返す。`,
      "ここで残った指摘は直さない。対応の欄には「直さずに作業者に渡す」と書き、直すべきかの見立てを添える。質問には答えを書く。適合の食い違いは仕分けずに並べる。",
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

// 報告。報告役（.claude/agents/reporter.md）は成果物だけを読み、報告を文章で返す。
// 報告は、報告役の定義の hook が .work/<ID>/report.md に原文のまま書く。返り値はスクリプトでは使わない
phase("報告");
await agent(
  `チケット: ${id}\nレビューの範囲: ${base}..HEAD\n作業者のレビュー:\n${headings}`,
  { label: "報告", phase: "報告", agentType: "reporter" },
);
return { report: `.work/${id}/report.md` };
