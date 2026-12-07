---
id: T-0036
title: 場面が来たときにエージェントが自分で読むスキルを、pstack からかみくだいて入れる
type: harness
status: review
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

### AI レビュー

- 範囲外で見つけた作業: なし
- 実装中に足した観点
  - fix-root-causes は、範囲の外の同じ誤りを直さずに `drafts.md` に下書きを置く形にした。AGENTS.md の約束に合わせた（作業者と決めた）
  - technical-writing の置き場所の表を指す行は、設計書（`docs/`）を書くときに限った。表が `docs/` の中しか扱わないため
- 判断したこと（作業者と決めた）
  - technical-writing の Diátaxis（1つの文書に1つのモード）は入れず、置き場所の表を指す1行にした。本PJは文書を関心事で分け、決まりは設計書、理由は ADR、手順は README と justfile に置いている。混ざっているのは AGENTS.md と tickets/README.md で、決まりの横の理由はエージェントの判断に役立つので分けない
  - PR 本文の型は、本PJの PR の形に「なぜ」を足し、40行までにした。pstack の Scope、Tradeoffs、Blast Radius は、チケットの「やること」「やらないこと」とメモにあるので立てない
  - PR の本文は `Refs` を先頭に置く。squash の設定（`COMMIT_MESSAGES`）では squash コミットの本文はコミットの一覧になり、PR の本文は入らないので、コミットの本文の最後に置く約束（CONTRIBUTING.md）と食い違わない
- 気づいたが手を付けなかった観点
  - 説明文を入口にしたスキルが、場面で実際に読まれるかは確かめていない。読まれない失敗が起きてから、AGENTS.md に移すかを考える（このチケットのメモのとおり）
  - technical-writing と docs/references/documentation-principles.md の重なりは見ていない
- 見ていない範囲
  - レビュー役は、ネットワークを使わないため pstack の原文を読んでいない。かみくだいたかどうかは原文と並べていない
