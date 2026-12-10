---
id: T-0019
title: 起動時の認証状態、ヘッダー、ログイン画面を作り、E2E を模擬 IdP でログインできるようにする
type: feature
status: doing
refs: [F-01, F-02, SC-02, D-02, D-06]
---

# T-0019 起動時の認証状態、ヘッダー、ログイン画面を作り、E2E を模擬 IdP でログインできるようにする

## なぜやるか

ほかの画面のチケットの E2E は、ログイン済みの状態を必要とする。決まりは [起動時の認証状態の決定](../docs/concepts/auth.md#起動時の認証状態の決定)、画面は [SC-02](../docs/architecture/screens.md#sc-02-ログイン) と [共通部品](../docs/architecture/screens.md#共通部品)。

## やること

- auth（AuthProvider、`loading`／`authenticated`／`unauthenticated`／`unavailable`、ルートガード、`__conduit_debug__`）
- ヘッダーと「Connecting」の表示、SC-02
- E2E のログインを mock-oauth2-server の画面を通す形にし、セットアップで1回だけ行う
- E2E の web（`apps/web/nginx.conf`）で `/api` を api にプロキシする。Cookie と `Origin` をそのまま渡す（[デプロイ](../docs/architecture/deployment.md)）
- `auth.spec.ts`（ログアウトを除く）、`user-fetch-errors.spec.ts`、`health.spec.ts` の残りを移し、トークンとパスワードを前提にした部分を書き換えるか削除する
- SELECTORS.md の LocalStorage の節を削除する
- [リスクと技術的負債](../docs/risks.md) の D-02 の行を消し、D-06 から E2E のログインの部分を消す
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- ログアウト（設定画面にボタンがあるので T-0024）
- 新規登録の画面（IdP の画面で行う）

## 完了条件

- [ ] （検査）ログイン、起動時の認証状態の分岐、未ログインでの保護された画面からの移動を確かめる E2E がある
- [ ] （レビュー）削除したテストと、その理由（D-02、D-06）が PR に書いてある

## メモ

前提: T-0007, T-0009, T-0010, T-0018
