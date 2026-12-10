---
id: T-0014
title: 記事のお気に入りの登録と解除を作る
type: api
status: doing
refs: [F-15]
---

# T-0014 記事のお気に入りの登録と解除を作る

## なぜやるか

F-15 の API。`favorites.hurl` を移植する。

## やること

- `POST`／`DELETE /articles/{slug}/favorite` を作る
- `favorites.hurl` を移す

## やらないこと

- web のキャッシュの書き換え（T-0023）

## 完了条件

- [ ] （検査）お気に入りの登録と解除の契約テストがある
- [ ] （検査）登録と解除を2回続けても結果が変わらないことを、結合テストで確かめる
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0013

### AI レビュー

範囲外で見つけた作業（起票していない）

- なし

実装中に足した観点

- お気に入りにしても、記事の updatedAt を変えないことを確かめた（`apps/api/test/contract/favorites.test.ts` の「記事の updatedAt は変えない」）。
- 登録も解除も、ほかの人のお気に入りと、同じ人のほかの記事のお気に入りを変えないことを確かめた。いない slug の解除も、ほかのお気に入りを消さない。
- 同時に2回登録しても、どちらも成功して行が1つになることを、結合テストで確かめた（`apps/api/test/integration/favorites.test.ts`）。

判断したこと

- 登録と解除は articles のモジュールに置いた（[API の設計](../docs/architecture/api.md) のモジュールの表で、articles がお気に入りを持つ）。
- 自分の記事もお気に入りにできる。favorites.hurl が著者自身で登録しているのに合わせた。

気づいたが手を付けなかった観点

- 記事を引いてから行を作るまでの間に記事が消えると、外部キーの違反（23503）で 500 になる（`apps/api/src/modules/articles/transaction-scripts/favorite-article.ts`）。著者が消すのと同じ瞬間に登録したときだけで、データはおかしくならない。トランザクションの境界をトランザクションスクリプト層にそろえる作業（作業者の指示で `proposed` の下書きを置いた）で直す。フォロー（`follow-user.ts`）も同じ形だが、ユーザーを消す操作がないので、今は起きない。

見ていない範囲

- レビュー役は、Origin を確かめるミドルウェアと `error-handler.ts` の中身を読んでいない。403 と 401 の振る舞いは契約テストで確かめている。
