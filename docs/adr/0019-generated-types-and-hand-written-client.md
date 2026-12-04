# ADR-0019 OpenAPI からは型と Zod のスキーマだけを生成し、web の API の呼び出しは手で書く

- 状態: Superseded by [ADR-0026](0026-generate-paths-with-openapi-typescript-and-zod-with-orval.md)
- 日付: 2026-12-02

## 背景

[ADR-0018](0018-contract-first-openapi.md) で、API 契約は OpenAPI を先に書き、api の入力の検証に使う Zod のスキーマはそこから生成すると決めた。web の側も、同じ OpenAPI から型を作る必要がある。
API の操作は20ほどで、web から API を呼ぶ処理に複雑なものはない。呼び出しのコードまで生成すると、生成の道具への依存と、生成物の量が増える。

## 決定

- OpenAPI から生成するのは、リクエストと応答の型と、Zod のスキーマだけにする。生成の道具は、両方を出せるもの1つにそろえる。どの道具にするかは、実装のときに確かめてから選ぶ。
- web の API の呼び出しは、薄いラッパーを手で書く。共通の呼び出しは、OpenAPI の `paths` の型から、パスとメソッドに対する引数と応答の型を決める形にする。パスと型の対応を手で書かず、OpenAPI が変わったら型のエラーで気づけるようにするため。
- 生成の道具の版は固定し、上げるときは生成し直した差分と契約テストで確かめる。

## 検討した案

- **呼び出しのコードと TanStack Query の options まで生成する（Hey API の SDK とプラグイン、Orval）**: 手で書く量は減るが、生成物が増え、道具の変化に左右される。Hey API は版が 1.0 より前で、変更が速い。
- **openapi-typescript の型と openapi-fetch**: 薄くてよいが、api の側の Zod には別の道具が要る。openapi-fetch には、保守だけにする案が出ている（2026年のロードマップの議論）。
- **操作ごとの関数を、生成した型を指定して手で書く**: 最も単純だが、パスと応答の型の対応を手で書くので、OpenAPI が変わっても型のエラーにならない。

## 影響

- api-contract のパッケージが持つもの（[全体構成](../overview.md#全体構成)）。
- web の api/client の作り方（[web の構造](../architecture/web.md#実装までの決定事項)）。
