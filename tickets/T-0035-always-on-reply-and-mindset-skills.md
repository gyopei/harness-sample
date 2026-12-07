---
id: T-0035
title: エージェントがいつも守る出力の約束と心構えを、pstack からかみくだいて入れる
type: harness
status: review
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

### AI レビュー

- 範囲外で見つけた作業: 起票なし。`.work/` に取ってきた上流の JS を eslint が検査して `just check` が落ちたので、作業者の指示でこのブランチで直した（`eslint.config.js` の ignores に `.work/`）
- 「やらないこと」を越えたもの（作業者の指示）
  - ワークフロー2本、報告役の定義、hook の報告役向けの上書き、ESLint のワークフロー向けの宣言を消した。チケットは「凍結」だったが、使わないものはノイズで、git の履歴から戻せるため。判断は ADR-0030
  - レビュー役の定義の hook の引数から `append` を外した
- 実装中に足した観点
  - 日本語の書き方の出どころに、3つ目として yomiyasu を足した（作業者と決めた）。語のリストは作らず、文の組み立ての原則だけを取った。lint と検査の手順は取っていない
  - 作業者と決めた食い違い: 括弧は文の途中に別の話を挟む使い方だけを禁じる。明らかな主語は省いてよい。間を作るだけの読点は、これから書く文で打たない。規則の番号は振り直した
  - 状態の図に、`review` を含む4つの状態から `dropped` への線を引いた
  - ADR の README に、本文のリンク先のファイルを消したときはリンクをパスの文字に替えてよい、と足した（作業者と決めた）
- 判断したこと
  - `writing-japanese` の規則7（コロン）に「ラベルと値の間」を足した。本PJの文書が `**直す**: ...` の形を使い、yomiyasu もこの形を残すため
- 気づいたが手を付けなかった観点
  - explain-before-shorten の文を写していないかは、手順の各段の見出しと否定形の段落の冒頭でだけ比べた。記事の全文は手元に取れなかった。`.claude/skills/writing-japanese/SKILL.md` の「手順」を記事と並べて見てほしい
  - hook の追記を確かめる自動テストはない。変えた hook が追記することは、本物のレビュー役で確かめた
  - 新しい読点の規則に合わない既存の文書は直していない
- 見ていない範囲
  - レビュー役は、ネットワークを使わないため pstack、yomiyasu、記事の原文を読んでいない。かみくだいたかどうかは原文と並べていない
