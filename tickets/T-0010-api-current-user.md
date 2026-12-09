---
id: T-0010
title: 自分のユーザー情報の参照と更新（/user）を作る
type: api
status: review
refs: [F-04, D-01, D-04, D-06]
---

# T-0010 自分のユーザー情報の参照と更新（/user）を作る

## なぜやるか

F-04 の API。`auth.hurl` のうち `/user` の部分を移植する。

## やること

- `GET /user` と `PUT /user` を OpenAPI のとおりに作る（トランザクションスクリプト、ドメイン関数、リポジトリ）
- `auth.hurl` から `/user` のアサーションを Vitest の契約テストに移す

## やらないこと

- パスワード、トークン、`image` のアサーション（移さない。[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）

## 完了条件

- [ ] （検査）`GET /user` と `PUT /user` の契約テストがある
- [ ] （検査）更新系の操作すべてに、Origin が違うと 403 を返してデータを変えないテストがある（[QS-07](../docs/requirements/quality.md#一覧)）
- [ ] （レビュー）Hurl のアサーションと Vitest の期待値が1対1で対応している。移さなかったアサーションは、理由（[D-01](../docs/risks.md#技術的負債)、[D-04](../docs/risks.md#技術的負債)、[D-06](../docs/risks.md#技術的負債)）とともに PR に書いている（[R-01](../docs/risks.md#リスク)）

## メモ

前提: T-0009

T-0008 のレビューで見つけた次の2つを、このチケットで議論する（作業者、2026-12-09）。`PUT /user` は、リクエストボディを読む最初のルートで、利用者の書いた文（`bio` など）を DB に書く最初のルートでもある。

- ログに何を出すか。[ログと可観測性](../docs/concepts/operations.md#ログと可観測性) は1リクエスト1行のログで出すものと出さないものを決めているが、想定外のエラーのログで何を出すかは決めていない。今のエラーの共通のハンドラーはエラーをそのまま pino に渡す。drizzle-orm 0.45.4 の `DrizzleQueryError` はメッセージにクエリのパラメーターを入れるので、リクエストボディの値を書くクエリが DB のエラーで落ちると、その値がログに出る。
- 不正な JSON のリクエストボディと Hono の `HTTPException` が、4xx ではなく 500 になり、エラーのログに出る。リクエストボディを読む入口と、返すステータス（422 か 400）、OpenAPI に足すキーと文言を決める。

### AI レビュー

範囲外で見つけた作業（起票していない）

- api のログを、1リクエスト1行に4xx の理由（エラーのキー）、認証のイベント、アプリのバージョンを集める形に見直す。今は4xx の理由と、ログインの成功と失敗がログに残らず、レベルも分けていない。
- api のロググループで、メールアドレスを伏せるデータ保護ポリシーと保存期間を設定する（infra）。500 のときに、利用者の値がログに出るため（下の「判断したこと」）。

実装中に足した観点

- `bio` に空の文字列や空白だけの文字列を送ると 422（`can't be blank`）にした。消すときは null を送る。OpenAPI の共通の約束に合わせ、`UpdateUser.bio` の説明に書いた。auth.hurl は空の文字列を null にするとしていたので、期待を変えた（作業者、2026-12-09）。
- email を送っても変えない。OpenAPI の `UpdateUser` の説明（IdP で管理する）のとおり。auth.hurl は email を変えるとしていたので、期待を変えた。
- username か bio の少なくとも1つを要る。ほかの項目（email）だけなら、キーが `user` の 422 にする。OpenAPI の `UpdateUserRequest` の説明に書いた。
- username の重複（409）、大文字と小文字の区別、自分の今の username、50文字と1000文字ちょうど、username と bio を一緒に送ったときの誤りの形を確かめた。

判断したこと

- 読めない JSON のリクエストボディは 422（キーは `body`）にした。400 にすると、更新系の操作すべての OpenAPI に 400 を足すことになるため。読む入口は `readJsonBody`（`apps/api/src/http/input.ts:14`）の1か所にした（作業者、2026-12-09）。
- 想定外のエラーのログに、DB のクエリのパラメーターを残す。障害を調べるときに、どの値で落ちたかが要るため。秘密（OIDC の `state`、`nonce`、`code_verifier`）を持つ `login_attempts` のクエリでだけ消す（`apps/api/src/http/middleware/error-handler.ts:67`）。CloudWatch のデータ保護は値の形で見つけるので、形に特徴のない OIDC の値は見分けられない。秘密はアプリが出さず、個人情報はログを管理する側で守る、と分けた。[ログと可観測性](../docs/concepts/operations.md#ログと可観測性) に書いた（作業者、2026-12-09）。
- 「username か bio の少なくとも1つ」は、OpenAPI のスキーマ（`anyOf`）でなく説明の文で決め、HTTP 層で確かめる（`apps/api/src/modules/users/http/routes.ts:27`）。`anyOf` にすると、orval 8.51.0 が Zod の union を生成し、username と bio を一緒に送って1項目が誤っているときにも、`user` の誤りが重なるため。`minProperties` は、知らない項目も数えるので使わない（作業者、2026-12-09）。
- 一意制約の違反の判定を、auth と users で使うので `apps/api/src/db/errors.ts` に移した。

気づいたが手を付けなかった観点

- Hono の `HTTPException` は、今も 500 になる（`apps/api/src/http/middleware/error-handler.ts:17`）。今のルートには 4xx の `HTTPException` を投げる処理がなく、確かめるテストを書けないため（作業者、2026-12-09）。
- 秘密を持つテーブルは、テーブル名の並び（`apps/api/src/http/middleware/error-handler.ts:61`）で持つ。秘密を持つテーブルを足したときに、この並びに足すことを忘れても、テストは気づかない。

見ていない範囲

- レビュー役は、session の middleware（無効なセッションのときの `userId`）と、テストのクライアントを読んでいない。範囲の差分で変わっていないため。
