---
id: T-0020
title: ホーム（記事一覧、フィード、タグ、ページング）を作る
type: feature
status: doing
refs: [F-05, F-06, F-07, SC-01]
---

# T-0020 ホーム（記事一覧、フィード、タグ、ページング）を作る

## なぜやるか

SC-01 の画面。[SC-01 ホーム](../docs/architecture/screens.md#sc-01-ホーム)。

## やること

- タブ（Your Feed、Global Feed、タグ）、Popular Tags、記事のプレビュー、ページング
- URL のクエリ（`page`、`feed`）をルートの定義で検証し、表示と同期する（単体テストを置く）
- `navigation.spec.ts`、`url-navigation.spec.ts` を移す

## やらないこと

- ♡ボタンでのお気に入りの切り替え（T-0023）

## 完了条件

- [ ] （検査）タブ、タグでの絞り込み、ページング、URL との同期を確かめる E2E がある
- [ ] （検査）URL のクエリの検証の単体テストが通る

## メモ

前提: T-0013, T-0016, T-0019

`navigation.spec.ts` には記事やプロフィールへ移るテストがある。先に入れる画面がないときは、そのテストを該当する画面のチケットで通す。
