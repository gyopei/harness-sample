# ADR-0026 OpenAPI から、型は openapi-typescript で、Zod のスキーマは Orval で生成し、web の API の呼び出しは手で書く

- 状態: Accepted
- 日付: 2026-12-04
- [ADR-0019](0019-generated-types-and-hand-written-client.md) と [ADR-0025](0025-typed-openapi-for-generation.md) を置き換える

## 背景

[ADR-0019](0019-generated-types-and-hand-written-client.md) で、OpenAPI から生成するのは型と Zod のスキーマだけにし、両方を1つの道具で出すと決めた。[ADR-0025](0025-typed-openapi-for-generation.md) では、その道具に typed-openapi を選んだ。メソッドとパスから型を引ける表と、Zod のスキーマを、1つで出せる道具がほかになかったためである。

一方、型と Zod のスキーマは、api と web の両方が長く頼る契約の土台になる。2026-12-04 時点で確かめた typed-openapi のメンテの状況は、次のとおりだった。

- メンテナーは作者1人で、ほかの人のコミットはそれぞれ3件以下。
- リリースは数か月の間を空けてまとめて出る。最後のリリースは 2026-09-16 で、そのあとのコミットはない。
- 依存（oxfmt → tinypool）の critical の脆弱性の報告（2026-10-23）と、Zod の datetime の修正の PR（2026-11-12）が、手を付けられないまま残っている。本PJでも `pnpm audit` に critical が2件出た。
- 週あたりのダウンロード数は約9万。openapi-typescript は約1,800万、Orval は約430万。

「道具を1つにそろえる」ことより、道具のメンテの厚さを重く見ることにした。

## 決定

- OpenAPI から生成するのは、リクエストと応答の型と、Zod のスキーマだけにする（ADR-0019 から変えない）。
- 型は openapi-typescript で、`paths` の型として生成する。パスとメソッドから、引数と応答の型を引ける。
- Zod のスキーマは Orval（`client: zod`）で生成する。操作ごとに、本文、パスの引数、クエリ、応答のスキーマが出る。クライアントは生成しない。
  - Orval は `z.object` で出すので、OpenAPI にないキーは、検証を通った値から捨てられる。OpenAPI の既定（ほかのキーを許す）と食い違わず、書き換えてはいけない項目を本文に足されても、検証を通った値には残らない。
- web の API の呼び出しは、薄いラッパーを手で書く。共通の呼び出しは、`paths` の型から、パスとメソッドに対する引数と応答の型を決める形にする。パスと型の対応を手で書かず、OpenAPI が変わったら型のエラーで気づけるようにするため（ADR-0019 から変えない）。
- 生成の道具の版は固定し、上げるときは、生成し直した差分と契約テストで確かめる（ADR-0019 から変えない）。
- 生成物はコミットし、`openapi.yml` から生成し直したものと一致することを `just check` で確かめる。生成物は整形と lint の対象から外し、道具の出力のまま置く。型の検査の対象には入れる。

## 検討した案

- **typed-openapi で1つにそろえる（ADR-0025）**: メソッドとパスから型を引ける表と Zod のスキーマを、1つで出せる。しかし上のとおり、メンテが作者1人で、止まっている。生成物の型は `// @ts-nocheck` と型の宣言ファイルで出るので、型の検査も通らない。
- **Hey API（`@hey-api/openapi-ts` の typescript と zod のプラグイン）**: 1つの道具で出せて、メンテも活発。しかし型は操作（operationId）ごとで、パスとメソッドから型を引く表がない。web の側でパスと操作の対応を手で書くことになる。版も 1.0 より前（0.99.0）のまま。
- **Kubb**: 型と Zod を出せるが、型は操作ごとの形で、Hey API と同じ問題がある。入れて確かめてはいない。
- **openapi-typescript の型と openapi-fetch**: 呼び出しまで型付きにできるが、api の側の Zod には別の道具が要る。openapi-fetch には、保守だけにする案が出ている（ADR-0019 で検討した）。

## 影響

- 生成のコマンド（[justfile](../../justfile) の `gen`）と、生成の設定（[packages/api-contract/scripts/generate.ts](../../packages/api-contract/scripts/generate.ts)）。
- 生成物のずれの検査（[packages/api-contract/test/generated.test.ts](../../packages/api-contract/test/generated.test.ts)）。
- 依存のインストールのスクリプトの扱い（[pnpm-workspace.yaml](../../pnpm-workspace.yaml)。Orval 経由で入る esbuild）。
- 技術の選定の表と品質目標の方針（[概要](../overview.md#技術の選定)）、web の api/client の作り方（[web の構造](../architecture/web.md#実装までの決定事項)）。
