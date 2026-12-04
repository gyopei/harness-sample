# リスクと技術的負債

今あるリスクと技術的負債だけを書く。運用の約束:

- 解消したら行を消す。経緯は PR とコミットの履歴に残る。解消のために設計の判断を変えたなら、ADR に残す。
- 構成上なくならないリスク（例: R-02、R-05）は、対策を書いたまま残す。消すのは、原因がなくなったときだけ。
- main に入った ID は、振り直さず、再利用もしない。消した行の ID も、main の履歴や PR から参照されているため。行を消すときは、その ID を参照している箇所も同じPRで直す。
- 作業ブランチの上で足し、main に入る前に消した行の ID は、使い直してよい。

## リスク

| ID | リスク | 影響 | 対策 |
|---|---|---|---|
| R-01 | Hurl から Vitest に移植するときに、判定が抜けたり変わったりする | 以前は検出できた不具合を見逃す | 移植のPRで、Hurl のアサーションと Vitest の期待値を1対1で突き合わせてレビューする。移植が終わるまで Hurl は消さない（[ADR-0011](adr/0011-api-test-with-vitest.md)） |
| R-02 | XSS が起きると、その間はユーザーのブラウザから任意の操作をされる（HttpOnly Cookie でもこれは防げない） | ユーザーになりすました投稿、削除、設定変更 | [XSS 対策](concepts/xss.md)の多重の対策（HTML の文字列を差し込まない描画、CSP、lint）。セッションIDは盗まれないので、被害はXSSが起きている間に限られる |
| R-03 | 同じサイトの別のサブドメインが乗っ取られると、SameSite をすり抜けて CSRF される | 同上 | Origin の検証（[CSRF 対策](concepts/auth.md#csrf-対策)）。今は CloudFront の既定ドメインを使う。`cloudfront.net` は Public Suffix List に載っているので、他人の配信は別のサイトとして扱われる。独自ドメインにするときは、管理していないサブドメインを置かない |
| R-04 | 一覧のSQLが複雑になり、件数が増えると遅くなる | 一覧の表示が遅くなる | インデックス（[データモデル](architecture/data-model.md)）。負荷テストはしないので、遅いと分かったときに測って直す |
| R-05 | Aurora が一時停止している状態からの最初のアクセスが、再開に約15秒（24時間以上止まっていると30秒以上）かかる。Lambda のコールドスタートも重なる | 最初の表示やスモークテストがタイムアウトする | SPA は `unavailable` として扱い、再接続できるようにする（[起動時の認証状態の決定](concepts/auth.md#起動時の認証状態の決定)）。api の DB 接続のタイムアウトを30秒より長くする。スモークテストは、最初に `/healthz` を呼んで再開を待ってから流す |
| R-06 | Lambda の同時実行が増えると、Aurora への接続が増えすぎる | 接続数の上限で失敗する | Lambda の予約同時実行数で上限を決め、1つの実行環境では接続を1本だけ使い回す |
| R-07 | Lambda の実行環境が接続を開いたまま残ると、Aurora が一時停止しない | 使っていない間も Aurora の費用がかかり続ける | DB 側の `idle_session_timeout` で、使われていない接続を切る。ACU の使用量をアラームで見る |
| R-08 | 模擬の OIDC サーバーと Cognito で、ID トークンの中身や振る舞いが違う | local と CI では通るのに、stg でだけログインに失敗する | ID トークンから使う claim を `sub` と `email` に絞る。Cognito 固有の部分はアダプターに閉じ込め、デプロイのあとの、Cognito でのログインの確認で確かめる（[テストと品質ゲート](concepts/testing.md)） |
| R-09 | Cognito のユーザープールのドメインや Secrets Manager に、Lambda から IPv6 で届かない | stg で、api がクライアントシークレットを読めないか、認可コードをトークンと交換できず、ログインできない | stg を最初に作るときに確かめる。Cognito に届かなければ、コールバックだけを VPC の外の Lambda で受ける形に切り替える（[ADR-0015](adr/0015-lambda-ipv6-egress.md)）。Secrets Manager に届かなければ、VPC エンドポイントを置く |
| R-10 | api の Lambda から、インターネット（IPv6）の任意の宛先に通信できる | api のコードや依存パッケージに悪意のある処理が入ると、DB のデータを外へ持ち出される | 外から始まる通信は Egress-only インターネットゲートウェイが通さない。宛先を Cognito に絞る仕組みは今はない（[ADR-0015](adr/0015-lambda-ipv6-egress.md)） |

## 技術的負債

D-01〜D-04 と D-06 は、取り込んだテストが現在の仕様とずれているもの。テストの持ち主は本PJなので、実装に合わせて直す。D-05 は、設計として将来改善するもの。

| ID | 内容 | 原因 | 対応 |
|---|---|---|---|
| D-01 | Hurl のテストが `Authorization: Token` ヘッダーと応答の `token` フィールドを前提にしている | [ADR-0014](adr/0014-authentication-with-cognito.md) で認証方式を変えた | Vitest に移植するときに、Cookie を保持するクライアントで書き直す（[ADR-0011](adr/0011-api-test-with-vitest.md)） |
| D-02 | E2E が `localStorage` の `jwtToken` と `__conduit_debug__.getToken()` を前提にしている（`auth`、`user-fetch-errors`、`helpers/` など） | 同上 | 「トークンを直接入れて状態を作る」部分を、ログイン操作か `context.addCookies()` に置き換える。SELECTORS.md の LocalStorage の節を削除する |
| D-03 | E2E の一部（`TEST_MODE=spa`）が RealWorld のデモ用データ（`johndoe` など）を前提にしている。シードとずれると、E2E が不安定に落ちる | 取り込んだまま | 当面は、シードデータ（`apps/api/seed/`）に前提のデータを入れて満たす。テストの中で必要なデータを作る形に書き換える |
| D-04 | Hurl と E2E の一部が `image` フィールドを前提にしている（`auth.hurl`、`profiles.hurl`、E2E の `settings`、`null-fields`、`xss-security`、`helpers/`）。SELECTORS.md に `input[name="image"]` と「`image` が空なら既定のアバター」の約束が残っている | [ADR-0012](adr/0012-no-external-resources.md) でプロフィール画像をなくした | Hurl は、移植するときに `image` の確認と画像を更新する流れを移さない。E2E は画像を設定するテストと画像URLへの XSS テストを削除し、既定のアバターのテストは「常に `default-avatar.svg`」として残す。SELECTORS.md を同じ内容に直す |
| D-05 | 多要素認証と、漏えいしたパスワードの拒否がない（NIST SP 800-63B-4、OWASP が推奨） | 費用を最小にするため、Cognito の無料のプラン（Essentials）の範囲にした。漏えいしたパスワードの拒否は有料の Plus のプランの機能 | 公開するときに入れる。多要素認証は Essentials の範囲で、認証アプリかパスキーで足せる（SMS は SNS の料金がかかる） |
| D-06 | Hurl と E2E が、パスワードでのログインと登録の API（`/users/login`、`/users`）と画面（`/register`、ログインのフォーム）を前提にしている（`auth.hurl`、`errors_auth.hurl`、各 Hurl のユーザー作成、E2E の `auth`、`settings`、`helpers/`） | [ADR-0014](adr/0014-authentication-with-cognito.md) で認証を IdP に任せた | Hurl は、移植するときに、ユーザーとセッションをテストの準備で DB に直接作る形にする。パスワードの検証のテストは移さない。E2E は、ログインを mock-oauth2-server の画面を通す形に書き換え、セットアップで1回だけ行う。設定画面のメールアドレスとパスワードの変更のテストは削除する |
