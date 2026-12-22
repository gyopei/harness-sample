---
id: T-0070
title: 編集のたびの整形の hook をやめ、just check の前に just fmt を流す
type: harness
status: proposed
refs: []
---

# T-0070 編集のたびの整形の hook をやめ、just check の前に just fmt を流す

## なぜやるか

整形の hook は、Edit と Write のたびにリポジトリ全体を整形し、約7秒かかる。`/doctor` の目安は、編集ごとに動く hook で2秒以内。Bash での書き換えでは動かない。最近の書き換えは3分の2ほどが Bash なので、hook があっても整形の漏れは残る。漏れは `just lint` が止めている。測った結果は T-0069。

## やること

- `.claude/settings.json` から、`just fmt` を流す PostToolUse の hook を消す。秘密の置き場所の拒否ルールは残す
- `AGENTS.md` の作業の流れに、`just check` の前に `just fmt` を流すことを書く。レビューの指摘を直したあとも同じ
- ADR-0022 の「エージェントがファイルを編集したら、hooks で自動で走らせる」を変える ADR を書き、ADR-0022 の冒頭と索引を直す

## やらないこと

- `just fmt` と `just check` の中身を変えること
- レビュー役の報告を残す hook を変えること

## 完了条件

- [ ] （検査）整形の崩れたファイルを置くと `just lint` が落ち、`just fmt` を流すと通る
- [ ] （レビュー）Edit でファイルを変えても、整形が走らない
- [ ] （レビュー）整形を流す時点が、`AGENTS.md` だけを読んで分かる

## メモ

前提: T-0069。設定はセッションの開始時に読まれることがあるので、完了条件の2つ目は、セッションを始め直してから確かめる。
