---
id: T-0035
title: エージェントがいつも守る出力の約束と心構えを、pstack からかみくだいて入れる
type: harness
status: proposed
refs: []
---

# T-0035 エージェントがいつも守る出力の約束と心構えを、pstack からかみくだいて入れる

## なぜやるか

T-0031 と T-0032 のワークフローの出力が、作業の実態に見合わない量になり、作業者の認知を圧迫した（T-0034、取り下げ）。ワークフローは凍結し、pstack の考え方（1つのエージェントを深く使い、書き手と検証役を分ける）で組み直す。その最初として、エージェントがいつも守る、返事の書き方と心構えを入れる。T-0034 の目的（作業者が読む量を減らす）を引き継ぐ。

## やること

- 次を `.claude/skills/` にかみくだいて置き、AGENTS.md に場面とスキルの名前を指す1行ずつを足す
  - 返事と文書の書き方: 次の2つを組み合わせた、日本語の書き方のスキルを1つ置く
    - 手順は explain-before-shorten（https://zenn.dev/microsoft/articles/explain-before-shorten）から取る。伝えたいことを一文で決め、口頭での説明を組み立ててから短くし、完成文だけで伝わるかを確かめる
    - 削る対象の一覧は unslop から取る。日本語に当てはまる規則だけを残す（英語の文法に固有の規則は落とす）
    - 2つが食い違うところは、作業者と決める（例: unslop は括弧を言い換えに使わないとするが、本PJの文書は（）を使う）
  - poteto-mode の「Writing the reply」（短い平叙文、主張に根拠か「確かめた／推測」の区別、確かめを人に渡さない）
  - 率直な判断: poteto-mode の「No is an acceptable answer」（作業者に合わせず、推奨と異論を言う）
  - principle-prove-it-works（本物で確かめる。代わりの手がかりでは確かめたことにしない）
  - principle-subtract-before-you-add（足す前に削る。起きていないことには備えない）
- tickets/README.md に状態 `dropped` を足す（T-0034 で使い、まだ定義していない）
- T-0034 のメモに、引き継ぎ先としてこのチケットの ID を書き足す
- AGENTS.md の「作業の流れ」を、ワークフロー（ticket-implement、ticket-address-review）を凍結した状態に合わせる

## やらないこと

- 場面が来たら効かせるもの、人が呼ぶものを入れること（別のチケット）
- 凍結したワークフローのスクリプトと、レビュー役、報告役の定義を直すこと
- pstack の文をそのまま写すこと

## 完了条件

- [ ] （レビュー）AGENTS.md に足した行が、場面とスキルの名前だけで、本文をスキルの側に置いている
- [ ] （レビュー）日本語の書き方のスキルが、explain-before-shorten の手順と、日本語に当てはまる unslop の規則でできている
- [ ] （レビュー）各スキルに出どころがある。pstack は許諾の表示もある。explain-before-shorten は許諾が分からないので、文を写さずに考え方だけを取り、記事へのリンクを残す
- [ ] （レビュー）tickets/README.md の状態の図と表に `dropped` がある
- [ ] （レビュー）AGENTS.md の「作業の流れ」が、凍結したワークフローを使う前提で書かれていない

## メモ

T-0034 の相談から（作業者、2026-12-07）。T-0036、T-0037、T-0038 と合わせて、pstack の取り込みの4枚。共通の前提をここに書く。

- 取り込み元: [pstack](https://github.com/cursor/plugins/tree/main/pstack)（MIT License）。コピーせず、本PJの言葉にかみくだく
- 入口で3種類に分ける

| 種類 | 入口 | チケット |
|---|---|---|
| いつも守るもの | AGENTS.md に、場面とスキルの名前を指す1行。本文はスキルの側 | T-0035 |
| 場面が来たら効かせるもの | スキルの説明文（`disable-model-invocation` を付けない） | T-0036 |
| 人が呼ぶもの | スラッシュコマンド（`disable-model-invocation: true`） | T-0037、T-0038 |

- pstack では、ほぼすべてのスキルが人が呼ぶもので、poteto-mode が振り分け役になって初めて自律的に使われる。本PJは振り分け役を作らない。段が増え、1つのエージェントを深く使う考え方に反するため
- 切ったもの: 実装の方法論（architect、tdd、typescript-best-practices、blast-radius、interrogate、no-comments、benchmark-checklist、コードの書き方の principle-*、poteto-mode の playbooks）、生成とオーケストレーションの制御（arena、swarm、figure-it-out、show-me-your-work、poteto-mode のサブエージェントとモデルの割り当て）、検証の仕組みの生成（verification と formal-verification の各スキル、statechart、make-bot-ui）、pstack 自体の運用（setup-pstack、poteto-help、ketchup-video、automations、agents）、how（サブエージェントが前提）、automate-me、principle-laziness-protocol（「最小の差分」は AGENTS.md にある）、principle-guard-the-context-window、principle-never-block-on-the-human（共有の場には作業者の指示で書く、と食い違う）
