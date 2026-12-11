---
id: T-0019
title: 起動時の認証状態、ヘッダー、ログイン画面を作り、E2E を模擬 IdP でログインできるようにする
type: feature
status: review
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

### AI レビュー

範囲外で見つけた作業

- テストを置く層の選び方が設計書から読み取りにくく、起動時の認証状態の対応を E2E で網羅していた。単体テストに移し、選び方を設計書に書く提案を下書きにした（起票は作業者の指示を待つ）
- 画面側の予期しない例外で出すエラー画面がない。`/error` か `pages/error-page.tsx` を使う前提で下書きにした（起票は作業者の指示を待つ）

実装中に足した観点

- 起動時の `GET /api/user` が 200 で、JSON として読めるが形の違う本文（`null`、`{}`、`{"user":{}}`）も `unavailable` にする。以前は `loading` のまま止まるか、ヘッダーの描画で落ちた（`apps/web/src/auth/startup.ts`）
- E2E の web（nginx）が `Origin` をそのまま渡すことを、CSRF の検査の結果（401 と 403）で確かめる（`apps/web/e2e/health.spec.ts`）
- `/login` が `/api/auth/login` を fetch ではなく画面ごと開くことを、リクエストの種類で確かめる

判断したこと

- エラーの扱いの基本の考え方を決めた。5xx（サーバー側のエラー）は画面では解決できないのでエラー画面に移し、4xx はその画面に留まってナビを残す。認証の系（401 でログインの画面へ）は別扱い。画面の操作中の 5xx は [エラー処理と入力検証](../docs/concepts/errors.md) の表と食い違うので、T-0025 で決める
- `unavailable` になったら、ヘッダーの「Connecting」ではなく、ヘッダーのないエラー画面（`/error`）に移す（「やること」の「Connecting の表示」を置き換えた）。`/error` は api を呼ばない静的な画面で、Back to home はページごと読み込み直す。ログインが要らない画面も api を使うので、`unavailable` の間に使えるようにはしない。R-05 の再開待ちの間は、未ログインの閲覧もできない
- 起動時の認証状態の対応（ステータスやエラーの種類と状態）は単体テスト（`apps/web/test/auth/startup.test.ts`）で網羅し、E2E は状態ごとに1本にした
- D-02 の行は消さず、トークンを前提にしたまま残る E2E（settings、error-handling、xss-security、`helpers/debug.ts`、SELECTORS.md のデバッグ用インターフェース）に絞った。消すと、この負債がどこにも書かれなくなる
- D-06 の対応に、残りの E2E を移すときはセットアップでログインした状態（`storageState`）を使うことを足した
- E2E のブラウザは、api が送る IdP の URL（`mock-oauth2-server:8080`）を、起動の引数で `127.0.0.1` に向ける（`apps/web/playwright.config.ts`）。api のコンテナとブラウザが同じ発行者の URL を使うため
- `/settings`、`/editor`、`/?feed=following` は中身がまだないので、ルートとログインの確かめだけを置いた。プロフィールへのリンクは、ルートがないので `<a>` にした（T-0023 で Link にする）

気づいたが手を付けなかった観点

- 「いずれかの API が 401」での `unauthenticated` への遷移は作っていない。起動時のほかに API を呼ぶ画面がない。T-0025 の「操作中の 401」で扱う
- 取り込みの `auth.spec.ts` のログアウトのテストは T-0024 に残した
- `/error` から起動したときに状態が `unavailable` になることは、どのテストでも確かめていない。`loading` のままでも E2E は通る。画面には差が出ず、`__conduit_debug__` の値だけが変わる

作業者が決めきれなかった設計への適合の食い違い

- [起動時の認証状態の決定](../docs/concepts/auth.md#起動時の認証状態の決定) は「起動すると `loading` になり、`GET /api/user` を呼ぶ」と書き、図も `[*] --> loading` だが、`/error` から起動したときは api を呼ばずに最初から `unavailable` になる。設計書に例外を書き足すか、今のままにするか

見ていない範囲

- レビュー役は、api の OIDC のコールバックの処理（`apps/api/src/modules/auth/`）、`compose.yaml`、生成した `endpoints.ts` を読んでいない
