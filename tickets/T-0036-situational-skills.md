---
id: T-0036
title: 場面が来たときにエージェントが自分で読むスキルを、pstack からかみくだいて入れる
type: harness
status: proposed
refs: []
---

# T-0036 場面が来たときにエージェントが自分で読むスキルを、pstack からかみくだいて入れる

## なぜやるか

いつも効かせるほどではないが、考え方として持っていてほしいものがある（作業者、2026-12-07）。Claude Code のスキルは、説明文だけをいつも見せ、本文は場面が来たときに読ませられる。AGENTS.md を膨らませずに、場面ごとの約束を持たせる。

## やること

- 次を `.claude/skills/` にかみくだいて置く。`disable-model-invocation` は付けず、説明文に読む場面を書く
  - principle-fix-root-causes（不具合を直すとき。症状が出た場所でなく、最初に誤った場所を直す）
  - principle-attack-the-premise（同じ前提の修正が2回落ちたとき。前提を書き出して確かめる）
  - technical-writing（文書、コミットのメッセージを書くとき。docs/README.md の書き方の約束と重なる分は入れない）
  - poteto-mode/worker.md の PR 本文の型（PR を書くとき。CONTRIBUTING.md と比べて取捨する）

## やらないこと

- AGENTS.md に入口の行を足すこと（このチケットのスキルは説明文が入口）

## 完了条件

- [ ] （レビュー）各スキルの説明文に、読む場面が書いてある
- [ ] （レビュー）technical-writing と PR 本文の型が、docs/README.md と CONTRIBUTING.md の約束と食い違わない。重なる分は書き写さずリンクしている
- [ ] （レビュー）各スキルに pstack の出どころと許諾の表示がある

## メモ

説明文を入口にすると、読むかどうかはエージェントの判断になる。読まれない失敗が起きてから、AGENTS.md に移すかを考える。

pstack の取り込みの共通の前提（取り込み元、3種類の分け方、切ったもの）は T-0035 のメモにある。
