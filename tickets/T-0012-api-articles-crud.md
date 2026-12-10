---
id: T-0012
title: 記事の作成、取得、更新、削除と、著者だけが変更できる認可を作る
type: api
status: review
refs: [F-08, F-11, F-12, F-13, QS-04]
---

# T-0012 記事の作成、取得、更新、削除と、著者だけが変更できる認可を作る

## なぜやるか

記事の書き込みの API。`articles.hurl`（一覧を除く）、`errors_articles.hurl`、`errors_authorization.hurl` を移植する。認可はドメイン層で判定する（[認証と認可](../docs/concepts/auth.md#方針)）。

## やること

- `POST /articles`、`GET`／`PUT`／`DELETE /articles/{slug}` を作る
- slug を作るドメイン関数（ランダムな部分は引数で受け取る）と、著者かどうかを判定するドメイン関数
- タグの付け替えを記事の作成・更新と同じトランザクションで行い、入力順を保つ
- 上の Hurl のうち、該当する部分を移す
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 一覧とフィード（T-0013）
- お気に入り（T-0014）

## 完了条件

- [ ] （検査）記事の作成、取得、更新、削除の契約テストがある
- [ ] （検査）更新・削除の操作すべてに、他人のセッションで呼ぶと 403 を返してデータを変えないテストがある（[QS-04](../docs/requirements/quality.md#一覧)）
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （検査）slug と認可のドメイン関数の単体テストが通る
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0011

タグ名の正規化（大文字・小文字、前後の空白、全角・半角）と、タイトルを更新したときに slug を変えるかは、まだ決めていない。このチケットで決め、外から見える振る舞いは OpenAPI の `tagList` の説明に書く。

記事の著者の `following` は、プロフィールの `following` と同じ定義（follower が見ている人で、followee が著者のフォローの行がある）で出す。この定義は今、profiles のリポジトリの `findProfile` の1か所にある。記事の問い合わせに SQL を写さず、条件を作る関数を profiles のリポジトリに切り出して両方から使う。T-0013 のフィードの絞り込みも同じ定義を使う（作業者、2026-12-10）。

リポジトリが SQL の条件に持つものと、ドメイン関数に移す時期は、[api の構造](../docs/architecture/api.md#層) に書いた（作業者、2026-12-10）。

### AI レビュー

範囲外で見つけた作業（起票していない）

- slug にタイトルを含めず、タイトルを変えても URL が変わらない形にする案。作業者があるべき形として挙げた。RealWorld の仕様と違うので、起こすかは人が決める。

実装中に足した観点

- 同じ記事のタグを同時に置き換えても、タグが混ざらないことを確かめた（`apps/api/test/integration/articles.test.ts:45`）。更新は先に記事の行を UPDATE してロックを取る（`apps/api/src/modules/articles/repositories/articles.ts:148`）。tagList だけの更新でも UPDATE を飛ばさないことを、updatedAt が進むことで確かめた（`apps/api/test/contract/articles.test.ts:521`）。
- 同じ新しいタグを付けた記事を同時に作っても、どれも成功してタグの行は1つになることを確かめた（`apps/api/test/integration/articles.test.ts:28`）。
- 著者の following は見ている人から見た値で、favoritesCount はほかの記事へのお気に入りを数えないことを確かめた（`apps/api/test/contract/articles.test.ts:355`、`371`）。
- 更新と削除は、いない slug でも、セッションがなければ 404 より先に 401 を返すことを確かめた（`apps/api/test/contract/articles.test.ts:632`、`742`）。
- 日本語のタイトルの slug を URL エンコードして引けることと、NFD の濁点などの結合文字を slug でハイフンに変えないことを確かめた（`apps/api/test/contract/articles.test.ts:414`、`apps/api/test/unit/article.test.ts`）。

判断したこと

- タグ名は前後の空白を除くだけにし、大文字と小文字、全角と半角を区別する。同じ tagList の重複は、最初の位置の1つにまとめる（作業者と決めた）。OpenAPI の tagList の説明に書いた。
- タイトルが今と違えば、slug を作り直す。RealWorld の仕様に合わせた（作業者と決めた）。前の slug は 404 になる。
- slug は、タイトルを小文字にし、文字、結合文字、数字以外の並びをハイフン1つにしたものに、乱数の8文字を付ける。日本語は残す。長さは切り詰めていない（タイトルの上限の200文字に8文字とハイフンを足した長さまで）。
- 項目が1つもない更新は、`PUT /user` に合わせて 422（`article: can't be blank`）にした。OpenAPI の UpdateArticleRequest の説明に書いた。
- 著者の following は、profiles のリポジトリに切り出した `followingOf`（`apps/api/src/modules/profiles/repositories/profiles.ts:30`）で出す。リポジトリが SQL の条件に持つのはデータの事実だけ、と [api の構造](../docs/architecture/api.md#層) に書いた。
- 10個のタグの上限は、重複をまとめる前の個数で数える。OpenAPI の `maxItems` は送った配列の上限と読んだ。テストは置いていない。

人に判断してほしいこと（[コードのコメント](../docs/concepts/code-comments.md) との食い違い）

- `replaceTags` の前の「tagList に同じ名前を入れない」は、呼ぶ側への前提条件。約束では、不変条件は型か DB の制約かテストで守り、コメントには書かない。
- `apps/api/src/modules/articles/http/routes.ts:46` の「PUT /api/user と同じく、項目が1つもない更新は誤りとして返す」は、処理をなぞる説明に当たるかもしれない。
- `replaceTags` の「名前の順に作る」理由のコメント（`apps/api/src/modules/articles/repositories/articles.ts:166`）は、PostgreSQL のロックの振る舞いを「書くもの」の外部の制約と読むかで、残すかが決まる。

見ていない範囲

- レビュー役は、`docs/concepts/errors.md`、`docs/concepts/xss.md`、テストのヘルパー（`apps/api/test/support/`）を読んでいない。差分で変わっていないため。
- web の nginx は `/healthz` だけを api に転送するので、起動したコンテナで確かめたときは、api のコンテナの中から呼んだ。
