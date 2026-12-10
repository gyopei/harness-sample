---
id: T-0013
title: 記事一覧、フィード、ページングを作る
type: api
status: doing
refs: [F-05, F-06, F-10]
---

# T-0013 記事一覧、フィード、ページングを作る

## なぜやるか

一覧の API。`feed.hurl`、`pagination.hurl` と、`articles.hurl` の一覧の部分を移植する。N+1 を避ける方針は [一覧クエリの方針](../docs/architecture/data-model.md#一覧クエリの方針)。

## やること

- `GET /articles`（tag、author、favorited、ページング）と `GET /articles/feed` を作る
- 絞り込み、並べ替え、集約を、記事ごとにクエリを投げずに取る
- 上の Hurl を移す

## やらないこと

- `favoritesCount` の非正規化（遅いと分かってから）

## 完了条件

- [ ] （検査）記事一覧（tag、author、favorited、ページング）とフィードの契約テストがある
- [ ] （検査）記事の件数を増やしても、一覧1回あたりのクエリの数が変わらないことを結合テストで確かめる
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0012

- 生成した Zod のスキーマ（`@conduit/api-contract/zod` の `GetArticlesQueryParams`、`GetArticlesFeedQueryParams`）の `offset` と `limit` は整数を求め、文字列を数に変えない。HTTP のクエリの値は文字列なので、そのまま検証すると `?limit=20` が落ちる。Orval の設定（`coerce`）で生成の段に入れるか、ここで変換を挟むかを、着手の前に決める（T-0003 のレビューで見つけた）
