---
id: T-0010
title: 自分のユーザー情報の参照と更新（/user）を作る
type: api
status: todo
refs: [F-04, D-01, D-04, D-06]
---

# T-0010 自分のユーザー情報の参照と更新（/user）を作る

## なぜやるか

F-04 の API。`auth.hurl` のうち `/user` の部分を移植する。

## やること

- `GET /user` と `PUT /user` を OpenAPI のとおりに作る（トランザクションスクリプト、ドメイン関数、リポジトリ）
- `auth.hurl` から `/user` のアサーションを Vitest の契約テストに移す

## やらないこと

- パスワード、トークン、`image` のアサーション（移さない。[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）

## 完了条件

- [ ] （検査）`GET /user` と `PUT /user` の契約テストがある
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0009
