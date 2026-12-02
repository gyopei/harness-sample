# ADR-0004 Hono の上でAPIをどう組み立てるか

- 状態: Accepted
- 日付: 2026-12-01
- 一部を [ADR-0017](0017-transaction-script-with-pure-domain.md) で変更: 層の構成（「単純な3層構成」、サービスとリポジトリ）
- 一部を [ADR-0018](0018-contract-first-openapi.md) で変更: 「ルートは `@hono/zod-openapi` で定義する」

## 背景

API のフレームワークは Hono と決まっている（[制約](../overview.md#技術的制約)。PJオーナーの指定）。
API は20の操作と単純な3層構成で、本PJは「作り込みすぎない」ことを品質目標にしている（品質目標1 保守性）。入力の検証と、APIの契約への適合（品質目標3 機能適合性）を、型で支えたい。
Hono は構造の型を強制しないので、その上での組み立て方を決める必要がある。

## 決定

- アプリ（Hono のインスタンス）は動かす場所に依存させない。ローカルとCIは Node.js のアダプター、AWS は Lambda のアダプターで動かす（[ADR-0007](0007-aws-hosting.md)）。エントリーはそれぞれ1ファイルにし、アプリの組み立ては共通にする。
- ルートは `@hono/zod-openapi` で定義し、Zod のスキーマで入力を検証する。
- DI コンテナは使わず、サービスとリポジトリは関数の引数で渡す。
- テストでは `app.request()` でアプリを直接呼ぶ（[ADR-0011](0011-api-test-with-vitest.md)）。

## 検討した案

- ルートを Hono の素の API で書き、検証だけ `@hono/zod-validator` で行う: 手軽だが、ルートの定義と OpenAPI との対応が見えにくい。
- DI コンテナ（tsyringe、InversifyJS など）を入れる: この規模では、層が増えて「10分で全体像」を満たしにくい。

参考: Hono に決まる前は、NestJS、Express、Fastify も比較していた。NestJS はデコレーターと DI の層がこの規模には重く、Express は型の付き方と非同期エラーの扱いが弱い。Fastify は有力だったが、Hono のほうが Web 標準の Request/Response に沿っていて、テストでアプリを直接呼べる。

## 影響

- 構造の規約（層の依存の向き）はフレームワークが強制しないので、別の仕組みで守る必要がある。守り方は [api の構造](../architecture/api.md#層) にある。
