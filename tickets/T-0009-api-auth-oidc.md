---
id: T-0009
title: OIDC のログイン、コールバック、ログアウト（/auth/*）を作る
type: api
status: doing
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
