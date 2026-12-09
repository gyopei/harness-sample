---
id: T-0009
title: OIDC のログイン、コールバック、ログアウト（/auth/*）を作る
type: api
status: review
refs: [F-01, F-02, F-03, D-06]
---

# T-0009 OIDC のログイン、コールバック、ログアウト（/auth/*）を作る

## なぜやるか

ログインと登録は IdP に任せ、api は OIDC のクライアントとしてセッションを発行する（[ADR-0014](../docs/adr/0014-authentication-with-cognito.md)、[認証と認可](../docs/concepts/auth.md)）。local と CI では mock-oauth2-server を相手にする。

## やること

- `/auth/login`、`/auth/callback`、`/auth/logout` を OpenAPI のとおりに作る
- 汎用の OIDC クライアントにし、接続先は発行者の URL の設定だけで変える。IdP 固有の部分（ログアウトの URL）はアダプターにする
- `state`、`nonce`、`code_verifier` を `login_attempts` に保存し、`__Host-login` の Cookie で照合する
- 初めてのログインでユーザーを作る。ユーザー名を作るドメイン関数（[業務のルール](../docs/architecture/api.md#業務のルール)）
- ログインのたびに新しいセッションIDを発行する
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- パスワードでのログインと登録の API（作らない。[D-06](../docs/risks.md#技術的負債)）
- Cognito のアダプター（infra のチケットで、stg で確かめる）

## 完了条件

- [ ] （検査）mock-oauth2-server を相手に、ログイン、コールバック、ログアウトを確かめる契約テストがある
- [ ] （検査）`state` が合わない、期限切れ、使い済みのコールバックで、セッションが発行されないことを確かめるテストがある
- [ ] （検査）ユーザー名を作るドメイン関数の単体テストが通る
- [ ] （レビュー）`errors_auth.hurl` のうち、移すものと移さないもの（パスワードの検証）の区分けが PR に書いてある

## メモ

前提: T-0008

### AI レビュー

範囲外で見つけた作業（起票していない）

- `OIDC_ISSUER` に http の URL を渡せ、そのとき openid-client の http の禁止も外れる（`apps/api/src/shared/oidc.ts`）。模擬の IdP のために許している。stg で http を設定の誤りにするかは、Lambda のアダプターを作るときに決める。

実装中に足した観点

- コールバックの URL は、api が受け取った URL ではなく、IdP に登録した戻り先にクエリを付け直して作る。受け取った URL のホストは戻り先と違うことがあり（CloudFront の後ろ、`app.request()`）、トークンの交換が断られるため。
- 照合値の行は、コールバックの成否にかかわらず消し、ログイン用の Cookie も失効させる。
- 使い済みのコールバックは、IdP が同じ state で出した新しい認可コードでも確かめた。同じコードを送り直すと IdP が先に断り、api の照合を確かめられないため。
- ID トークンに `email` がなければ、ログインを失敗にする（`users.email` は必須）。
- ユーザー名が使われていたら乱数を引き直すことを、乱数を差し替えた結合テストで確かめた。引き直しは5回まで。
- T-0008 のメモで残した「有効期限がログインから7日に固定されていること」を、ログインで作ったセッションで確かめた。
- OIDC の設定（`OIDC_ISSUER`、`OIDC_CLIENT_ID`、`OIDC_CLIENT_SECRET`）を必須にし、`just dev` と Compose の api に模擬の IdP の値を入れた。

判断したこと

- OIDC のクライアントに openid-client 6.9.1 を使った。ID トークンの検証、PKCE、discovery を自前で書かないため。
- IdP の discovery は最初のログインのときに取り、失敗したら次のログインで取り直す。api の起動に IdP を要らないようにするため。
- IdP が断ったもの（エラーの応答、正しくない認可コード、トークンの検証の失敗）はログインの失敗にする。IdP に届かないなどの想定外のものは 500 にする。
- ログアウトの URL の既定は、OpenID Connect の RP-Initiated Logout（`end_session_endpoint` に `client_id` と `post_logout_redirect_uri`）。Cognito は、差し替える関数（`LogoutUrlBuilder`）で作る。
- ユーザーの作成とセッションの作成を、1つのトランザクションにしていない。ユーザー名の一意制約の違反でトランザクションが中断し、引き直せなくなるため。ユーザーだけが作られても害はない。
- 期限切れの `sessions` と `login_attempts` の行は消さない（やらないこと）。AWS の環境は2〜3時間を数回動かす想定で、行はほとんど増えない。理由は [ADR-0032](../docs/adr/0032-sessions-in-postgresql-without-cleanup.md)（作業者、2026-12-09）。
- session の middleware を `/api/auth/login` と `/api/auth/callback` から外さない。T-0008 のメモで、このチケットで決めるとしていたもの。無効なセッションの Cookie を持ったままログインを始めると 401 になるが、SPA は起動時の `GET /api/user` の 401 で Cookie を消すので、画面からはほぼ起きない（作業者、2026-12-09）。
- ログインの照合値のIDの生成とハッシュに、セッションIDの関数（`apps/api/src/shared/session-id.ts`）をそのまま使った。

気づいたが手を付けなかった観点

- Compose の api の `OIDC_ISSUER` は `http://mock-oauth2-server:8080/default` にした。mock-oauth2-server は、発行者と認可エンドポイントのホストを、リクエストの Host から決める。そのため、api が IdP へ送るリダイレクトの先はブラウザから開けない。画面からのログイン（T-0019）で、api とブラウザの両方から同じ発行者の URL で届く形を決める。
- ユーザー名を英小文字だけで作る実装でも、テストは通る。ユーザー名の形に依存するもの（OpenAPI の約束、形を読むコード）がないので確かめない（作業者、2026-12-09）。
- nonce が合わない ID トークンを拒むことは、テストで確かめていない。openid-client の照合に任せている。
- ログインに失敗した理由（state の不一致、期限切れ、IdP の拒否）は、ログに出していない。

見ていない範囲

- レビュー役は `just check` を流していない（読み取りだけの役のため）。結果は実装役が流して確かめた。
- レビュー役は、openid-client と mock-oauth2-server の実装を読んでいない。mock-oauth2-server 7.0.1 が PKCE の `code_verifier` を検証することは、実装役が curl で確かめた。
- Cognito とのログインは確かめていない（やらないこと）。
