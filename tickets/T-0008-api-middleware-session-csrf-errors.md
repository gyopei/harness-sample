---
id: T-0008
title: セッションの認証、CSRF、エラーの共通ハンドラーの middleware を作る
type: api
status: doing
refs: [QS-07]
---

# T-0008 セッションの認証、CSRF、エラーの共通ハンドラーの middleware を作る

## なぜやるか

すべての操作が通る共通の部品を、操作より先にそろえる。決まりは [認証と認可](../docs/concepts/auth.md)、[エラー処理と入力検証](../docs/concepts/errors.md)、[ログ、設定、シークレット](../docs/concepts/operations.md)。

## やること

- middleware（requestId、logger、csrf、session、error handler）と shared（config、session-id、errors）を作る（[モジュール](../docs/architecture/api.md#モジュール)）
- セッションIDの生成とハッシュ、有効期限と最終アクセス日時の判定（[セッション](../docs/concepts/auth.md#セッション)）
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
- [ ] （検査）期限切れと14日以上使われていないセッションで 401 になり Cookie が失効することを、結合テストで確かめる
- [ ] （レビュー）ロガーを選んだ理由が、設計書か ADR に書いてある

## メモ

前提: T-0005

api.md の「モジュール」は OpenAPI のタグに合わせた分け方で、分ける理由は ADR にない。lint は層の間だけを区切り、同じ層ならモジュールをまたいだ import を許す。一方、データは1つのモデルで（T-0004 で、DB をモジュールの外の要素 db に置く。ADR-0029）、Article の author が Profile（following）を埋め込むなど、読む側はモジュールをまたぐ。最初のモジュールを作る前に、モジュールの間の import を lint で絞るか、Profile の組み立てをどこに置くかを決める。T-0004 の作業者との議論（2026-12-07）から。
