---
id: T-0013
title: 記事一覧、フィード、ページングを作る
type: api
status: review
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

### AI レビュー

範囲外で見つけた作業（起票していない）

- なし

実装中に足した観点

- 並び順は作成の時刻で決め、古い記事を更新しても前に出ず、ID の順にも依らないことを確かめた（`apps/api/test/contract/article-list.test.ts:128`）。同じ時刻なら ID の大きいものを先にする（`:113`）。
- 記事の件数を1件から15件に増やしても、一覧、絞り込んだ一覧、フィードのクエリの数が変わらないことを確かめた（`apps/api/test/integration/article-list.test.ts:84`）。記事ごとに別の著者と別のお気に入りの人を作り、著者やお気に入りの人ごとに問い合わせる実装でも落ちるようにした。
- 絞り込みを重ねたら全部に合う記事だけを返すこと、favorited と author.following が見ている人から見た値であること、ほかの人のフォローやフォローの解除がフィードに混ざらないことを確かめた（`apps/api/test/contract/article-list.test.ts:209`、`243`、`376`、`388`）。

判断したこと

- クエリの数は、生成の段で数に変える。生成のスクリプトを Orval の API の呼び出しに変え、`override.zod.coerce.query: ['number']` を渡す（`packages/api-contract/scripts/generate.ts:26`）。Orval の文書（v8.51.0 の output.mdx、guides/zod.mdx）と Issue orval-labs/orval#3608 を見て、作業者と決めた。
- limit は 1〜20、デフォルト 20 にした（OpenAPI の `limitParam`）。上限はあとで上げても使い手を壊さないので小さく始める。下限の 1 は、移した Hurl が `limit=1` を使うので残す。値の列挙（10、20、50、100 など）は、Orval 8.51.0 が整数の enum に coerce を付けずに生成するので、しない（作業者と決めた）。
- coerce は `Number()` で変えるので、`?limit=1e1` は10件、`?limit=0x14` は20件として通る。正しい値と同じ結果になるだけなので、弾かない。弾くなら、入力層で検証の前に元の文字列を見る（作業者と決めた）。
- 数の範囲の外れは `is invalid` にした（`apps/api/src/http/input.ts:95`）。OpenAPI の GenericError の説明で、`is too long` は maxLength と maxItems のときだけと書いているため。空の値（`?limit=`）には `can't be blank` だけを返し、ほかの誤りを重ねない（`apps/api/src/http/input.ts:44`）。
- 値が空の `tag`、`author`、`favorited` は、共通の約束（空白だけなら `can't be blank`）のとおり 422 にする。絞り込みなしとしては扱わない。
- 一覧は、記事の行と件数の2本のクエリで取る（`apps/api/src/modules/articles/repositories/articles.ts:132`）。単体の記事と同じ項目の組み立て（`summaryColumns`、`:90`）を使い、一覧では body を除く。フィードの条件は `followingOf` を使う（`:196`）。

気づいたが手を付けなかった観点

- フィードの 422 のテストは `limit=21` と `offset=-1` だけ。一覧と同じ形のスキーマと同じ `parseInput` を通るので、ほかの値は一覧のテストで足りると判断した。
- favorites.hurl の `GET /api/articles?favorited=...`（2か所）は、T-0014 で移す。このチケットでは、favorited の絞り込みを、お気に入りの行を DB に直接入れて確かめた。

人に判断してほしいこと（[コードのコメント](../docs/concepts/code-comments.md) との食い違い）

- `apps/api/src/http/input.ts:93` の「長さと件数の上限だけを is too long にし、数の範囲の外れは is invalid にする（OpenAPI の GenericError）」は、処理をなぞる説明に当たるかもしれない。
- `apps/api/src/modules/articles/repositories/articles.ts:89` の「記事ごとにクエリを投げず、相関サブクエリで1本の SELECT にまとめる」は、結合テストで守っていることをコメントでも言っている。

見ていない範囲

- レビュー役は、`apps/api/src/db/schema.ts`（降順の索引）、`followingOf` と `favoritedBy` の本体、セッションのミドルウェアを読んでいない。差分で変わっていないため。
- 一覧の速さは測っていない（[一覧クエリの方針](../docs/architecture/data-model.md#一覧クエリの方針) のとおり、遅いと分かってから考える）。
