---
id: T-0011
title: プロフィールの参照とフォローを作る
type: api
status: review
refs: [F-10, F-14]
---

# T-0011 プロフィールの参照とフォローを作る

## なぜやるか

F-10 と F-14 の API。`profiles.hurl` と `errors_profiles.hurl` を移植する。

## やること

- `GET /profiles/{username}`、`POST`／`DELETE /profiles/{username}/follow` を作る
- 自分自身のフォローを禁じるドメイン関数
- `profiles.hurl`、`errors_profiles.hurl` を移す

## やらないこと

- `image` のアサーション（[D-04](../docs/risks.md#技術的負債)）

## 完了条件

- [ ] （検査）プロフィールの参照とフォロー、その解除の契約テストがある
- [ ] （検査）フォローとその解除を2回続けても結果が変わらないことを、結合テストで確かめる
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0010

### AI レビュー

範囲外で見つけた作業（起票していない）

- なし

実装中に足した観点

- `following` は見ている人から見た値で、向きを取り違えない（フォローされた側から見ても true にならない）ことを確かめた（`apps/api/test/contract/profiles.test.ts:111`）。
- 解除は、ほかの人のフォローも、同じ人がほかのユーザーにしているフォローも消さないことを確かめた（`apps/api/test/contract/profiles.test.ts:300`）。
- 同時に2回フォローしても、どちらも 200 になり、行は1つになることを確かめた（`apps/api/test/integration/follow.test.ts:49`）。
- POST と DELETE のどちらも、いないユーザーに認証なしで送ると、404 より先に 401 を返すことを確かめた（`apps/api/test/contract/profiles.test.ts:250`、`347`）。
- username は大文字と小文字を区別して引き、URL エンコードした名前でも引けることを確かめた（`apps/api/test/contract/profiles.test.ts:141`、`150`）。

判断したこと

- `following` は、リポジトリの問い合わせで、フォローの行があるかを引いて出す（`apps/api/src/modules/profiles/repositories/profiles.ts:32`）。[api の構造](../docs/architecture/api.md#層) の層の表で、リポジトリ層の責務を「一覧の集約（favoritesCount、following）」としているため。この定義は記事の著者とフィードでも使うので、T-0012 で1か所に切り出す（T-0012 のメモ）。
- フォローは、行がすでにあれば何もしない（`ON CONFLICT DO NOTHING`、`apps/api/src/modules/profiles/repositories/profiles.ts:66`）。OpenAPI の「すでにフォローしていても、エラーにせず今の状態を返す」に合わせ、同時に送られても一意制約の違反で 500 にしないため。
- ログインを求める判定（`requireUserId`）を、users と profiles のルートで使うので、`apps/api/src/http/require-user.ts` に移した。

気づいたが手を付けなかった観点

- 自分自身のフォローの解除は、エラーにせず following を false にして返す。OpenAPI は自分自身のフォローだけを 422 にしていて、解除については書いていないため。テストも置いていない。
- web の nginx は `/healthz` だけを api に転送するので、`/api/profiles` も web のポートからは 404 になる。T-0007 で、`/api` の下を通す E2E ができるまで転送しないと決めたもの。起動したコンテナで確かめたときは、api のコンテナの中から呼んだ。

見ていない範囲

- レビュー役は、`docs/concepts/errors.md`、`apps/api/src/shared/errors.ts`、テストのヘルパー（`createSession`、`createClient`）を読んでいない。差分で変わっていないため。
