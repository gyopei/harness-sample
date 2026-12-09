---
id: T-0008
title: セッションの認証、CSRF、エラーの共通ハンドラーの middleware を作る
type: api
status: review
refs: [QS-07]
---

# T-0008 セッションの認証、CSRF、エラーの共通ハンドラーの middleware を作る

## なぜやるか

すべての操作が通る共通の部品を、操作より先にそろえる。決まりは [認証と認可](../docs/concepts/auth.md)、[エラー処理と入力検証](../docs/concepts/errors.md)、[ログ、設定、シークレット](../docs/concepts/operations.md)。

## やること

- middleware（requestId、logger、csrf、session、error handler）と shared（config、session-id、errors）を作る（[モジュール](../docs/architecture/api.md#モジュール)）
- セッションIDの生成とハッシュ、有効期限の判定（[セッション](../docs/concepts/auth.md#セッション)）
- 更新系で Origin を検証する。自分のオリジンは環境変数で決める（[CSRF 対策](../docs/concepts/auth.md#csrf-対策)）
- ドメインエラーからステータスと `GenericErrorModel` への変換。想定外のエラーは 500 にして詳細を返さない
- 文字列の入力の前後の空白の扱いを、HTTP 層の1か所で検証の前に行う（[入力検証](../docs/concepts/errors.md#入力検証)）
- ロガーを選び、構造化ログを出す（[ログと可観測性](../docs/concepts/operations.md#ログと可観測性)）。Cookie、セッションID、トークン、本文は出さない
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- OIDC のログイン（T-0009）
- `X-Forwarded-Host` によるオリジンの決定（CloudFront 側の設定と一緒に infra で扱う）

## 完了条件

- [ ] （検査）セッションIDの生成とハッシュ、Origin の判定、エラーからステータスへの変換を確かめる単体テストがある
- [ ] （検査）期限切れのセッションで 401 になり Cookie が失効することを、結合テストで確かめる
- [ ] （レビュー）ロガーを選んだ理由が、設計書か ADR に書いてある

## メモ

前提: T-0005

api.md の「モジュール」は OpenAPI のタグに合わせた分け方で、分ける理由は ADR にない。lint は層の間だけを区切り、同じ層ならモジュールをまたいだ import を許す。一方、データは1つのモデルで（T-0004 で、DB をモジュールの外の要素 db に置く。ADR-0029）、Article の author が Profile（following）を埋め込むなど、読む側はモジュールをまたぐ。最初のモジュールを作る前に、モジュールの間の import を lint で絞るか、Profile の組み立てをどこに置くかを決める。T-0004 の作業者との議論（2026-12-07）から。

モジュールの間の import は、今は lint で絞らないと決めた（作業者、2026-12-08）。このチケットで作った最初のモジュール `auth` は、ほかのモジュールを読まない。Profile の組み立てをどこに置くかは、初めて要る T-0011 か T-0012 で決める。

### AI レビュー

範囲外で見つけた作業（起票していない）

- 想定外のエラーのログに、drizzle-orm のエラーのメッセージが入れるクエリのパラメーターが載る。本文を書くクエリが DB のエラーで落ちると、本文がログに出る。今のクエリのパラメーターはセッションIDのハッシュだけ。
- 不正な JSON の本文と Hono の `HTTPException` が、500 になりエラーのログに出る。本文を読むルートはまだない（T-0010 から）。

実装中に足した観点

- Error でない値が投げられても 500 にする。Hono 4.13 は Error でないものを `onError` に渡さず、アプリの外へ投げ直すため（`wrapNonErrors`）。
- どのルートにも当たらないパスも `GenericErrorModel` の 404（キーは `route`）にし、エラーの共通のハンドラーを通す。
- requestId は、リクエストの `X-Request-Id` を使わず、いつも api が作る。
- マイグレーションのエントリーは `APP_ORIGIN` を求めない（`loadMigrationConfig` で設定の読み込みを分けた）。
- pino を import できるのはアダプターだけにし、層の lint で止めた。ほかの層は shared のロガーの型で受け取る。
- 層の lint の `"hono/**"`、`"drizzle-orm/**"`、`"pino/**"` は、eslint-plugin-boundaries 7.4.5 がパッケージ名に切り詰めてから照合するので、どの import にも当たらなかった。消して、サブパスと `@hono/*` のパッケージで落ちることをテストで確かめた。

判断したこと

- CSRF は Hono の組み込み（`hono/csrf`）を使わず、自前にした。組み込みは本文がフォームの形のときだけ Origin を見るので、JSON の POST と PUT を通す。仕様（[CSRF 対策](../docs/concepts/auth.md#csrf-対策)）はすべての更新系で照合する。
- ロガーは pino。選んだ理由は [ログと可観測性](../docs/concepts/operations.md#ログと可観測性)。
- 業務の失敗は、ドメイン関数が値で返し、トランザクションスクリプトが種類つきのエラーにして投げ、HTTP 層の共通のハンドラーがステータスに変える（[エラー処理](../docs/concepts/errors.md#エラー処理)）。ドメイン層をほかの層に依存させないため。
- セッションの有効期限をログインから7日に固定し、14日の未使用の判定と `sessions.last_seen_at` を消した（[ADR-0031](../docs/adr/0031-fixed-session-lifetime.md)）。完了条件とやることは作業者が直した。
- 401 ではいつもセッションの Cookie を失効させる。Cookie を持たずに来た場合も同じで、失効させる処理を1か所にするため。
- csrf を session より前に置いた。Origin の違う更新系は、Cookie やパスに関係なく 403 になる。

気づいたが手を付けなかった観点

- 有効期限がログインから7日に固定されていることを確かめるテストはない。テストは `expires_at` を直接入れている。セッションを作る T-0009 で確かめる。
- session の middleware は `/api/*` のすべてに付いている。`GET /api/auth/login` と `/api/auth/callback` も、古い Cookie が残っていると 401 になり、ログインを始められない。T-0009 で、付けるパスを決める。
- 認証が要るかは、ルートごとに `userId` を見て書く。書き忘れは型や lint では気づけず、契約テストで気づく。共通の部品にするかは、最初の認証の要るルート（T-0010）で決める。
- トランザクションスクリプト層は、今も drizzle-orm を直接 import できる（層の lint は HTTP 層だけを止める）。トランザクションを使う最初のチケットで、db への依存と一緒に決める。
- `toErrorResponse` は `instanceof` を並べているので、エラーの種類を足して変換を書き忘れても、型では気づけず 500 になる。
- OpenAPI の、セッションがあれば使う操作（記事やプロフィールの GET）は `security` を書いておらず、Cookie で結果が変わることを型で表していない。

人に判断してほしいこと

- 業務の失敗の渡し方（[エラー処理](../docs/concepts/errors.md#エラー処理)）を ADR にするか。
- session の middleware が auth モジュールのトランザクションスクリプトを呼ぶ形は、[モジュール](../docs/architecture/api.md#モジュール) の auth の責務（セッションの発行と破棄）に照合が入っていない。
- やることの「ドメインエラーからステータスへの変換」は、実装ではエラーを shared に置き、ドメイン層はエラーを投げない。言葉が合っていない。

見ていない範囲

- レビュー役は `just check` を流していない（読み取りだけの役のため）。結果は実装役が流して確かめた。
- レビュー役は、drizzle-kit が生成したスナップショット（`apps/api/drizzle/meta/0001_snapshot.json`）と `pnpm-lock.yaml` の差分を読んでいない。
- 設計書の NIST SP 800-63B-4 の数字（AAL1 で30日以内）は、実装役が NIST のページで確かめた。レビュー役は確かめていない。
