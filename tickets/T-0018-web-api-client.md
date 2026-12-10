---
id: T-0018
title: api/client を作り、API のエラーを1つの型にそろえる
type: harness
status: doing
refs: []
---

# T-0018 api/client を作り、API のエラーを1つの型にそろえる

## なぜやるか

画面のチケットが共通で使う通信の部品。エラーの扱いを1か所にそろえる（[web の構造](../docs/architecture/web.md#ブロック)、[エラー処理と入力検証](../docs/concepts/errors.md)）。

## やること

- OpenAPI から Orval（`client: fetch`）で fetch の関数を生成し、`just gen` に足す。生成物が本PJで使用に耐えるかを確かめ、耐えなければ人に戻す（[ADR-0025](../docs/adr/0025-orval-for-zod-and-fetch-client.md)）
- web に共通の処理を、Orval の `fetch` の差し替え口（`mutator`）に1か所で書く
- 422 と 409 の `errors`、401、403、404、5xx、通信エラー、空の応答、不正な JSON を1つの型にそろえる
- POST と PUT で本文の SHA-256 を `x-amz-content-sha256` ヘッダーで送る（[ADR-0020](../docs/adr/0020-function-url-oac.md)）
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 画面からの呼び出し（各画面のチケット）

## 完了条件

- [ ] （検査）エラーの種類ごとに、そろえた型になることを確かめる単体テストがある

## メモ

前提: T-0003, T-0006
