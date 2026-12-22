---
id: T-0072
title: 使われていない fix-root-causes と、React のスキルの重複したファイルを消す
type: harness
status: proposed
refs: []
---

# T-0072 使われていない fix-root-causes と、React のスキルの重複したファイルを消す

## なぜやるか

`fix-root-causes` は、2026-12-08 からの32セッションで、スキルとして一度も呼ばれていない。Opus 5.6 は、読まずに、再現するテストを先に書いてから直していた（T-0069）。

`react-best-practices` の `AGENTS.md`（108KB）は、`rules/` の規則を1つにまとめたもので、`SKILL.md` と `rules/` があれば要らない。`README.md` と `metadata.json` は、取り込み元の保守のためのもの。

## やること

- `.claude/skills/fix-root-causes/` を消す
- `.claude/skills/react-best-practices/` の `AGENTS.md`、`README.md`、`metadata.json` を消す。消す前に、`rules/` にない中身がないかを確かめる
- `SKILL.md` の、消した `AGENTS.md` を指す節を消す。「本PJでの扱い」の「この節のほかは手を入れていない」を、今の形に合わせて直す

## やらないこと

- 人が呼ぶスキル（`ketchup`、`why`、`teach` など）を消すこと。作業者がこれから使ってみる（作業者、2026-12-22）
- `attack-the-premise` を消すこと
- `rules/` の規則を選び直すこと

## 完了条件

- [ ] （レビュー）消したファイルへの参照が、`tickets/` のほかに残っていない
- [ ] （レビュー）`react-best-practices` に、取り込み元と許諾（MIT License）の表示が残っている

## メモ

前提: T-0069。取り込み元のまま置き、本文に手を入れないという T-0042 の判断を変える。
