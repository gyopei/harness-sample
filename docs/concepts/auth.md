# 認証と認可

ログインの仕組み、セッション、認可、CSRF 対策をまとめる。判断の理由は [ADR-0014](../adr/0014-authentication-with-cognito.md) に、セッションとログイン中の照合値を持つテーブルは [データモデル](../architecture/data-model.md) にある。

## 方針

- 認証は IdP（AWS では Cognito、local と CI では mock-oauth2-server）に任せ、api は OIDC のクライアントとして ID トークンを検証したあと、サーバー側セッションを HttpOnly Cookie で発行する（[ADR-0014](../adr/0014-authentication-with-cognito.md)）。トークンはブラウザに渡さず、保存もしない。ID トークンから使うのは `sub` と `email` だけ。
- api は汎用の OIDC クライアントとして作り、接続先は発行者の URL の設定だけで変える。Cognito 固有の部分（ログアウトの URL）だけをアダプターにする。テストのためにログインを素通りさせる裏口は作らない。
- SPA はセッションIDに触れず、ログインしているかどうかは `GET /api/user` の結果で決める（[起動時の認証状態の決定](#起動時の認証状態の決定)）。
- 認証が任意の操作は、セッションがなければ閲覧者なしとして扱う（`following`、`favorited` は `false`）。セッションが無効なら 401 を返し、Cookie を失効させる。
- セッションの有効期限は最大7日。14日を超えて使われなかったセッションは無効にする。
- DB にはセッションIDそのものを保存せず、ハッシュだけを保存する。DB が漏れても、セッションを乗っ取られないようにするため。
- 認可（記事とコメントは作成者だけが変更できる）は、API のドメイン層のドメイン関数で判定する。画面で隠すことには頼らない。
- 守り方: APIの契約テストで、更新・削除の系の操作すべてに「他人のセッションで呼ぶ」テストを置く（QS-04）。

## IdP に任せること

- ログイン、新規登録、パスワードの規則は、Cognito の管理されたログイン画面で行う。メールアドレスとパスワードの変更も Cognito で行う。
- api は OIDC の認可コードフロー（PKCE 付き）のクライアントになる。`/api/auth/callback` で認可コードをトークンと交換し、ID トークンを検証してから、自前のセッションを発行する。
- 試行回数の制限とパスワードの最低の長さは、Cognito の設定で満たす。多要素認証と、漏えいしたパスワードの拒否は、今は入れていない（[D-05](../risks.md#技術的負債)）。

## CSRF 対策

- Lambda の関数 URL は、CloudFront を通ったリクエストだけを受け付ける。
- `SameSite=Strict` に加え、更新系（POST、PUT、DELETE）では `Origin` が自分のオリジンと一致しなければ 403 を返す（RFC 10017 §6.1.3.3）。
- ログインのコールバック（`GET /api/auth/callback`）は IdP からの別サイトの遷移なので、Origin では守れない。代わりに `state`（ログイン用の Cookie と照合）、PKCE、`nonce` で守る。ログイン用の Cookie だけは `SameSite=Lax` にする。
- CORS は設定しない。GET は、このコールバックを除き、状態を変えない操作だけに使う。
- 守り方: 契約テストで、更新系の操作すべてに「Origin が違う」テストを置く（QS-07）。

## ログイン、以降のリクエスト、ログアウトの流れ

ログインは IdP に任せ、api が自前のセッションを発行する。トークンはブラウザに渡さず、セッションIDは HttpOnly Cookie でやり取りする。個々のAPIの入出力は [OpenAPI](../../packages/api-contract/openapi.yml) を正とする。

```mermaid
sequenceDiagram
  participant B as ブラウザ（Cookie）
  participant W as web
  participant A as api
  participant I as IdP
  participant D as db
  B->>A: /api/auth/login（画面の遷移）
  A->>D: state、nonce、code_verifier を保存
  A-->>B: IdP へリダイレクト、Set-Cookie（ログイン用、Lax）
  B->>I: ログイン（新規登録もここ）
  I-->>B: /api/auth/callback へリダイレクト（認可コード）
  B->>A: コールバック（ログイン用の Cookie が付く）
  A->>D: state を照合し、行を消す
  A->>I: 認可コードをトークンと交換
  A->>A: ID トークンを検証し、sub と email を取り出す
  A->>D: ユーザーを探す（なければ作る）、セッションを保存
  A-->>B: / へリダイレクト、Set-Cookie（セッション、Strict）
  B->>W: SPA を起動
  W->>A: GET /api/user（同一サイトなので Cookie が付く）
  Note over B,A: 以降のリクエスト
  W->>A: API を呼ぶ（Cookie をブラウザが自動で付ける）
  A->>D: セッションを引く（期限切れなら 401）
  A-->>W: 応答
  Note over B,A: ログアウト
  W->>A: ログアウト
  A->>D: セッションを削除
  A-->>W: Cookie を失効、IdP のログアウトの URL
  W->>I: ログアウト（画面の遷移）
  I-->>B: / へリダイレクト
```

IdP から `/` へのリダイレクトは別のサイトから始まった遷移なので、`SameSite=Strict` のセッションの Cookie は、その HTML の取得には付かない。HTML は静的で、ログインの状態は SPA が起動したあとの `GET /api/user`（同一サイトのリクエスト）で決めるので、問題にならない。

## 起動時の認証状態の決定

SPA は Cookie を読めないので、ログインしているかどうかを API に問い合わせて決める。起動すると `loading` になり、`GET /api/user` を呼んで、その結果で分岐する。E2E（`user-fetch-errors.spec.ts`）で確かめる。

```mermaid
stateDiagram-v2
  loading: loading（GET /api/user を呼ぶ）
  [*] --> loading: 起動
  loading --> authenticated: 200
  loading --> unauthenticated: 4xx（401 はセッションなし、または期限切れ）
  loading --> unavailable: 5xx、通信エラー、空の応答、不正なJSON
  unavailable --> loading: 再接続（利用者の操作か再読み込み）
  unauthenticated --> authenticated: ログインか登録に成功
  authenticated --> unauthenticated: ログアウト、またはいずれかのAPIが401
```

- `unavailable` の間は「Connecting」と表示し、ログインが要らない画面（Global Feed、タグ、記事の閲覧）は使えるようにする。
- `/settings`、`/editor`、`/?feed=following` は、未ログインなら `/login` に移る。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

### ユーザー

- 初めてログインしたユーザーは、ID トークンの `sub` をキーにして作る。ユーザー名は意味のない名前を自動で作り、設定画面で変えられる（作り方は [api の構造](../architecture/api.md#業務のルール)）。
- `email` は ID トークンの値の写しで、ログインのたびに更新する。

### セッション

- セッションIDは、推測できない32バイトの乱数にする。ハッシュは SHA-256。
- 認証のたびに最終アクセス日時を更新する（書き込みは1時間に1回まで）。
- ログインのたびに新しいIDを発行する（セッション固定攻撃への対策）。
- 期限切れのセッションの行は、定期的に消す。
- Cookie は `__Host-session=<id>; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=604800`。
- ログアウト（`POST /api/auth/logout`）では、DB のセッションを削除して Cookie を失効させ、Cognito のログアウトの URL を返す。SPA はその URL に移り、Cognito 側のログインの状態も終わらせる。
- ログインを始めてから IdP から戻るまでの照合値（`state`、`nonce`、PKCE の `code_verifier`）は DB に保存する。ブラウザには、それを引くためのランダムなIDだけを、`__Host-login` の Cookie（`SameSite=Lax`、10分）で渡す。コールバックで使った行は消し、期限切れの行は定期的に消す。
- ローカル開発は `http://localhost` で動かす。主要なブラウザは localhost を安全なコンテキストとして扱うので、`Secure` と `__Host-` の Cookie を使える。

### CSRF 対策

- 自分のオリジンは、ローカルでは環境変数で、AWS では CloudFront Function が付ける `X-Forwarded-Host` で決める（独自ドメインを使わないため。[ADR-0007](../adr/0007-aws-hosting.md)）。
- Lambda の関数 URL は IAM 認証にし、CloudFront の OAC が署名したリクエストだけを受け付ける。署名のない直接の呼び出しは、Lambda が起動する前に AWS が拒否する。そのため SPA は、POST と PUT で本文の SHA-256 を `x-amz-content-sha256` ヘッダーで送る（[ADR-0020](../adr/0020-function-url-oac.md)）。
