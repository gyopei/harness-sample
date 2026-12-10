---
id: T-0014
title: 記事のお気に入りの登録と解除を作る
type: api
status: doing
refs: [F-15]
---

# T-0014 記事のお気に入りの登録と解除を作る

## なぜやるか

F-15 の API。`favorites.hurl` を移植する。

## やること

- `POST`／`DELETE /articles/{slug}/favorite` を作る
- `favorites.hurl` を移す

## やらないこと

- web のキャッシュの書き換え（T-0023）

## 完了条件

- [ ] （検査）お気に入りの登録と解除の契約テストがある
- [ ] （検査）登録と解除を2回続けても結果が変わらないことを、結合テストで確かめる
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0013
