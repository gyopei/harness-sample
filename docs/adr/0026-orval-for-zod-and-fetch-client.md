# ADR-0026 OpenAPI からの生成は Orval にそろえ、Zod のスキーマと web の fetch のクライアントを出す

- 状態: Accepted
- 日付: 2026-12-04
- [ADR-0019](0019-generated-types-and-hand-written-client.md) と [ADR-0025](0025-typed-openapi-for-generation.md) を置き換える

## 背景

[ADR-0019](0019-generated-types-and-hand-written-client.md) で、OpenAPI から生成するのは型と Zod のスキーマだけにし、両方を1つの道具で出すと決めた。web の API の呼び出しは、`paths` の型からパスとメソッドに対する型を決める薄いラッパーを、手で書くことにした。API の操作は20ほどで、呼び出しの処理に複雑なものはない。呼び出しを生成するためだけに道具への依存を増やすより、薄いラッパーを手で保守するほうが安いと判断し、呼び出しまで生成する案（Hey API の SDK、Orval）は退けた。

[ADR-0025](0025-typed-openapi-for-generation.md) では、生成の道具に typed-openapi を選んだ。メソッドとパスから型を引ける表と、Zod のスキーマを、1つで出せる道具がほかになかったためである。しかし、2026-12-04 時点で確かめたメンテの状況は、次のとおりだった。

- メンテナーは作者1人で、ほかの人のコミットはそれぞれ3件以下。
- リリースは数か月の間を空けてまとめて出る。最後のリリースは 2026-09-16 で、そのあとのコミットはない。
- 依存（oxfmt → tinypool）の critical の脆弱性の報告（2026-10-23）と、Zod の datetime の修正の PR（2026-11-12）が、手を付けられないまま残っている。本PJでも `pnpm audit` に critical が2件出た。
- 週あたりのダウンロード数は約9万。Orval は約430万、openapi-typescript は約1,800万。

Zod のスキーマを Orval で生成することにすると、Orval は fetch のクライアントも生成できる。操作ごとの関数に、引数、本文、ステータスごとの応答の型が付き、`fetch` を差し替える口（`mutator`）もある。生成された関数がパスと型の対応を持つので、`paths` の型を別の道具で出す必要もなくなる。Zod のスキーマのために Orval への依存を持つことが前提になると、依存を増やさずに、呼び出しを手で保守する手間を減らせる。そこで、呼び出しの生成も含めて、まとめて Orval に任せる。

## 決定

- OpenAPI からの生成は、Orval の1つにそろえる。版は固定し、上げるときは、生成し直した差分と契約テストで確かめる。
- api の入力の検証に使う Zod のスキーマは、Orval（`client: zod`）で生成する。操作ごとに、本文、パスの引数、クエリ、応答のスキーマが出る。型は `z.infer` で取り出す。
  - Orval は `z.object` で出すので、OpenAPI にないキーは、検証を通った値から捨てられる。OpenAPI の既定（ほかのキーを許す）と食い違わず、書き換えてはいけない項目を本文に足されても、検証を通った値には残らない。
- web の API の呼び出しは、Orval（`client: fetch`）で生成した関数を使う。web に共通の処理（`x-amz-content-sha256` のヘッダー、API のエラーを1つの型にそろえること）は、`fetch` の差し替え口に1か所で手で書く。TanStack Query の読み込みの定義（`queryOptions`）は手で書き、生成した関数を使う。Orval の TanStack Query のクライアントの生成は使わない。
  - 生成物が本PJで使用に耐えるかは、web の api/client を作るときに確かめてから入れる。耐えなければ、ADR-0019 の形（`paths` の型と手で書くラッパー）に戻すことを、新しい ADR で決める。
- 生成物はコミットし、`openapi.yml` から生成し直したものと一致することを `just check` で確かめる。生成物は整形と lint の対象から外し、道具の出力のまま置く。型の検査の対象には入れる。

## 検討した案

- **typed-openapi で1つにそろえる（ADR-0025）**: メソッドとパスから型を引ける表と Zod のスキーマを、1つで出せる。しかし上のとおり、メンテが作者1人で、止まっている。生成物の型は `// @ts-nocheck` と型の宣言ファイルで出るので、型の検査も通らない。
- **openapi-typescript の `paths` の型と、Orval の Zod の2つにする**: ADR-0019 の、手で書くラッパーの形をそのまま保てる。しかし道具が2つになり、Orval で済む役割のために道具を1つ増やすことになる。
- **Hey API（`@hey-api/openapi-ts`）**: 型、Zod、fetch のクライアントを1つの道具で出せて、メンテも活発。しかし版が 1.0 より前（0.99.0）のまま。Orval で足りるので、入れて比べてはいない。
- **Kubb**: 型と Zod を出せるが、入れて確かめてはいない。

## 影響

- 生成のコマンド（[justfile](../../justfile) の `gen`）と、生成の設定（[packages/api-contract/scripts/generate.ts](../../packages/api-contract/scripts/generate.ts)）。
- 生成物のずれの検査（[packages/api-contract/test/generated.test.ts](../../packages/api-contract/test/generated.test.ts)）。
- 依存のインストールのスクリプトの扱い（[pnpm-workspace.yaml](../../pnpm-workspace.yaml)。Orval 経由で入る esbuild）。
- 技術の選定の表と品質目標の方針（[概要](../overview.md#技術の選定)）、web の api/client の作り方（[web の構造](../architecture/web.md#実装までの決定事項)）。
