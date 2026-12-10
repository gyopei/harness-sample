---
id: T-0015
title: コメントの一覧、投稿、削除を作る
type: api
status: review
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

### AI レビュー

範囲外で見つけた作業（起票していない）

- なし

実装中に足した観点

- 記事の著者でも、他人のコメントは消せず 403 を返すことを確かめた（`apps/api/test/contract/comments.test.ts`）。
- ほかの記事に付いたコメントの ID で消そうとすると、404 を返して消さないことを確かめた。
- 投稿と記事の削除が重なっても、500 でなく 404 にすることを、結合テストで確かめた（`apps/api/test/integration/comments.test.ts`）。
- コメントの body は、前後の空白と改行を含めて受け取ったまま保存することを確かめた。

判断したこと

- コメントは comments のモジュールに置き、記事は articles のリポジトリで引く（[api の構造](../docs/architecture/api.md) のモジュールの表）。
- 削除できるのは投稿者だけにした。記事の著者でも他人のコメントは消せない。OpenAPI の説明に書いた。
- 一覧は作成の新しい順にした。DB の索引と、[画面](../docs/architecture/screens.md) の SC-07 の「コメントは新しい順」に合わせた。OpenAPI の説明に書いた。
- 削除の ID が整数でなければ 422（`id: is invalid`）にした。PostgreSQL の integer の上限を超える ID は、問い合わせずに 404 にする。

気づいたが手を付けなかった観点

- なし

見ていない範囲

- レビュー役は、`apps/api/src/shared/errors.ts` とエラーハンドラーの中身を読んでいない。403、404、422 の応答は契約テストで確かめている。
