---
id: T-0049
title: 日時を JST にそろえる
type: debt
status: proposed
refs: []
---

# T-0049 日時を JST にそろえる

## なぜやるか

[日時](../docs/concepts/datetime.md) は、タイムゾーンを JST にそろえ、API は `+09:00` を付けて返し、画面はブラウザのタイムゾーンに関係なく JST で表示する、と決めている。実装は食い違っている。

- API は UTC で返す（例: `"createdAt":"2026-12-15T01:56:22.557Z"`）。リポジトリが返す `Date` を、そのまま `c.json()` に渡しているため
- web の `formatDate`（apps/web/src/components/date.ts）は、タイムゾーンを渡していないので、ブラウザのタイムゾーンで日付を出す

## やること

- api の応答の日時（記事とコメントの `createdAt`、`updatedAt`）を、ISO 8601 のミリ秒付きで `+09:00` を付けた形にする。応答の整形なので HTTP 層で変える
- 画面の日付を、ブラウザのタイムゾーンに関係なく JST で表示する
- datetime.md の「実装までの決定事項」を消す

## やらないこと

- DB の型を変えること（`timestamptz` のまま）
- 利用者ごとにタイムゾーンを選べるようにすること

## 完了条件

- [ ] （検査）記事とコメントの応答の日時が `+09:00` 付きで返ることを確かめる契約テストがある
- [ ] （検査）ブラウザのタイムゾーンが JST でなくても、画面の日付が JST の日付で出ることを確かめるテストがある

## メモ

T-0047 の作業で、datetime.md の「実装までの決定事項」（`+09:00` で返す）を照らし合わせて見つけた。

- いったん UTC にそろえる方針で着手したが、作業者の判断で JST にそろえる方針に変えた（2026-12-15）
- JST には夏時間がないので、時差は常に +9 時間
- UTC の値と比べている契約テスト（apps/api/test/contract/articles.test.ts、comments.test.ts）を直す。E2E の日付の確かめは、web と同じ `formatDate` で期待値を作っている（apps/web/e2e/home.spec.ts）
