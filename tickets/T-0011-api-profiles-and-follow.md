---
id: T-0011
title: プロフィールの参照とフォローを作る
type: api
status: doing
refs: [F-10, F-14]
---

# T-0011 プロフィールの参照とフォローを作る

## なぜやるか

F-10 と F-14 の API。`profiles.hurl` と `errors_profiles.hurl` を移植する。

## やること

- `GET /profiles/{username}`、`POST`／`DELETE /profiles/{username}/follow` を作る
- 自分自身のフォローを禁じるドメイン関数
- `profiles.hurl`、`errors_profiles.hurl` を移す

## やらないこと

- `image` のアサーション（[D-04](../docs/risks.md#技術的負債)）

## 完了条件

- [ ] （検査）プロフィールの参照とフォロー、その解除の契約テストがある
- [ ] （検査）フォローとその解除を2回続けても結果が変わらないことを、結合テストで確かめる
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0010
