---
id: T-0015
title: コメントの一覧、投稿、削除を作る
type: api
status: doing
refs: [F-09, F-16, F-17, QS-04]
---

# T-0015 コメントの一覧、投稿、削除を作る

## なぜやるか

コメントの API。`comments.hurl`、`errors_comments.hurl` と、`errors_authorization.hurl` のコメントの部分を移植する。

## やること

- `GET`／`POST /articles/{slug}/comments`、`DELETE /articles/{slug}/comments/{id}` を作る
- 投稿者だけが削除できることをドメイン関数で判定する
- 上の Hurl を移す

## やらないこと

- コメントの編集（スコープ外）

## 完了条件

- [ ] （検査）コメントの一覧、投稿、削除の契約テストがある
- [ ] （検査）更新・削除の操作すべてに、他人のセッションで呼ぶと 403 を返してデータを変えないテストがある（[QS-04](../docs/requirements/quality.md#一覧)）
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （検査）記事を削除するとコメントも消えることを、結合テストで確かめる
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0012
