---
id: T-0017
title: 移植を終えた Hurl と Bruno のファイルを削除する
type: debt
status: doing
refs: [R-01, D-01]
---

# T-0017 移植を終えた Hurl と Bruno のファイルを削除する

## なぜやるか

Hurl は移植が終わるまで残す約束になっている（[Hurl からの移植](../docs/concepts/testing.md#hurl-からの移植)）。終わったら、二重の持ち物をなくす。

## やること

- `spec/realworld/api/` の Hurl、Bruno、実行スクリプトを削除する
- [テストと品質ゲート](../docs/concepts/testing.md) の「Hurl からの移植」の節と、Hurl への言及を消す
- [リスクと技術的負債](../docs/risks.md) の R-01 と D-01 の行を消し、D-04 と D-06 から Hurl の部分を消す。消した ID を参照している箇所も直す
- `spec/realworld/UPSTREAM.md` を、残っているものに合わせて直す

## やらないこと

- E2E の移植（T-0019 以降）

## 完了条件

- [ ] （検査）`just check` が通る（消したファイルへのリンクが残っていない）
- [ ] （レビュー）OpenAPI のすべての操作に契約テストがある

## メモ

前提: T-0009〜T-0016
