# ADR-0025 OpenAPI から型と Zod のスキーマを生成する道具に typed-openapi を使う

- 状態: Superseded by [ADR-0026](0026-generate-paths-with-openapi-typescript-and-zod-with-orval.md)
- 日付: 2026-12-04

## 背景

[ADR-0019](0019-generated-types-and-hand-written-client.md) で、OpenAPI から生成するのは型と Zod のスキーマだけにし、両方を1つの道具で出すと決めた。どの道具にするかは、実装のときに確かめてから選ぶことにしていた。

道具に求めることは次のとおり。

- メソッドとパスから、引数と応答の型が決まる型を出す。web の API の呼び出しを、パスと型の対応を手で書かずに作るため（ADR-0019）。
- api の入力の検証に使う Zod のスキーマを、OpenAPI の制約（必須、形式、`maxLength`）どおりに出す（[ADR-0018](0018-contract-first-openapi.md)）。
- OpenAPI 3.1 を読める。Zod は 4 系を使う。

2026-12-04 時点の版で、本PJの `openapi.yml` を実際に入れて確かめた。

## 決定

- typed-openapi を使う。`--runtime zod` で、Zod のスキーマと、メソッドとパスごとの型（`EndpointByMethod`）と、同じ形の Zod のスキーマを出す。
- クライアントは生成しない（`--include-client false`）。web の API の呼び出しは手で書く（ADR-0019）。
- `additionalProperties` を書いていない object は、typed-openapi の既定のまま、OpenAPI にないキーを拒む（`z.strictObject`）。OpenAPI の既定（ほかのキーを許す）に合わせる設定（`--openapi-additional-properties-default`）は使わない。この設定では、検証を通った値に OpenAPI にないキーが残り（`.catchall(z.unknown())`）、そのまま更新に使うと、書き換えてはいけない項目まで書き換えられるため。OpenAPI の既定とは食い違うので、OpenAPI の「共通の約束」に書くかは、別に決める。
- 生成物はコミットし、`openapi.yml` から生成し直したものと一致することを `just check` で確かめる。生成物は整形と lint の対象から外し、道具の出力のまま置く。

## 検討した案

- **Hey API（`@hey-api/openapi-ts` の typescript と zod のプラグイン）**: 型と Zod を1つの道具で出せる。しかし型は操作（operationId）ごとで、メソッドとパスから型を引く表がない。web の側でパスと操作の対応を手で書くことになる。版も 1.0 より前（0.99.0）のまま。
- **openapi-typescript の `paths` の型と、別の道具の Zod**: `paths` の型は最もよく使われている形だが、道具が2つになり、ADR-0019 の「1つにそろえる」に合わない。
- **Kubb、Orval**: 型と Zod を出せるが、型は操作ごとの形で、Hey API と同じ問題がある。今回は入れて確かめていない。

## 影響

- 生成のコマンド（[justfile](../../justfile) の `gen`）と、生成の設定（[packages/api-contract/scripts/generate.ts](../../packages/api-contract/scripts/generate.ts)）。
- 生成物のずれの検査（[packages/api-contract/test/generated.test.ts](../../packages/api-contract/test/generated.test.ts)）。
- 依存のインストールのスクリプトの扱い（[pnpm-workspace.yaml](../../pnpm-workspace.yaml)。typed-openapi が使う tsx 経由で入る esbuild）。
- 技術の選定の表（[概要](../overview.md#技術の選定)）と、入力の検証の決定事項（[エラー処理と入力検証](../concepts/errors.md#実装までの決定事項)）。
