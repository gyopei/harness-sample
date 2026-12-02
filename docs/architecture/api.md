# api の構造

api の中を層に分けて、それぞれの責務と、してはいけないことを示す。全体の中での位置づけは [概要](../overview.md#全体構成) にある。

## 層

```mermaid
flowchart TB
  http["HTTP層<br/>middleware、routes"]
  ts[トランザクションスクリプト層]
  dom["ドメイン層<br/>ドメイン関数"]
  repo[リポジトリ層]
  shared["shared<br/>設定、共通の部品"]
  http --> ts --> repo
  ts --> dom
  http --> shared
  ts --> shared
```

依存の向きは図の矢印の向きだけにする。ドメイン層は、どの層にも依存しない。

業務ロジックは、操作ごとに1つのトランザクションスクリプトで書く。業務のルールは、副作用のない純粋な関数（ドメイン関数）としてドメイン層に集める。トランザクションスクリプトは、リポジトリから読み、ドメイン関数で判定し、リポジトリに書く（Functional Core, Imperative Shell）。

| 層 | 責務 | してはいけないこと | 守り方 |
|---|---|---|---|
| HTTP層 | ルーティング、リクエストの検証、認証情報の取り出し、レスポンスの整形、エラーからステータスコードへの変換 | DB に直接アクセスする | lint |
| | | 業務ルールを判定する | レビュー |
| トランザクションスクリプト層 | 操作ごとの手続き、トランザクションの境界 | HTTP の部品（Hono）に依存する | lint |
| | | ステータスコードやヘッダーを前提にする | レビュー |
| | | 業務のルールを、ドメイン関数に切り出さずに書く | レビュー |
| ドメイン層 | 業務のルール（slug の作り方、著者かどうかの認可、フォローの自己参照禁止など） | ほかの層や外部のパッケージに依存する | lint |
| | | DB、HTTP、時刻、乱数に触れる（必要な値は引数で受け取る） | lint とレビュー |
| リポジトリ層 | SQL の組み立て、一覧の集約（favoritesCount、following） | 上の層に依存する | lint |
| | | 業務ルールを判定する | レビュー |

「守り方」が lint のものは、CI の静的検査で止める（[テストと品質ゲート](../concepts/testing.md)）。レビューのものは、機械では判定できないので、人のレビューで見る。

理由は [ADR-0017](../adr/0017-transaction-script-with-pure-domain.md)。

## 組み立て方

- アプリは、動かす場所に依存させない。動かす場所ごとの違いはアダプターに閉じ込め、アダプターの層は薄く保つ。

理由は [ADR-0004](../adr/0004-api-framework.md)。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

### モジュール

HTTP層からリポジトリ層までを、機能単位のモジュールに分ける。ドメイン関数も、モジュールごとに置く。各モジュールが担当する操作の詳細（パス、認証の要否、入出力）は [OpenAPI](../../packages/api-contract/openapi.yml) を正とする。

| モジュール | 責務 | 担当する操作（OpenAPI のタグ） |
|---|---|---|
| auth | IdP とのやり取り（OIDC。Cognito 固有の部分はアダプター）、初回ログインでのユーザー作成、セッションの発行と破棄 | User and Authentication（`/auth/*`） |
| users | 自分の情報の参照と更新 | User and Authentication（`/user`） |
| profiles | プロフィールの表示、フォロー | Profile |
| articles | 記事の作成・更新・削除、一覧、フィード、お気に入り | Articles, Favorites |
| comments | コメントの一覧、投稿、削除 | Comments |
| tags | タグ一覧 | Tags |

middleware は requestId、logger、csrf、session、error handler。shared には config、session-id、oidc、errors を置く。

### 業務のルール

ドメイン関数にする業務のルールのうち、ほかの文書にないもの。

- slug の作り方は [OpenAPI](../../packages/api-contract/openapi.yml) の Article の `slug` のとおり。ランダムな部分は引数で受け取る。
- ユーザー名は、初めてのログインのときに、`user-` とランダムな8文字で自動で作る。メールアドレスから作らないのは、ユーザー名が公開されるため。ランダムな部分は引数で受け取り、すでに使われていれば作り直す。
- 記事で使われなくなったタグは削除しない。`GET /api/tags` では返さない。

### 組み立て方

- ローカルと CI は Node.js のアダプター、AWS は Lambda のアダプターで動かす。エントリーはそれぞれ1ファイルにし、アプリの組み立ては共通にする。
- 入力の検証には、OpenAPI から生成した Zod のスキーマを使う（[エラー処理と入力検証](../concepts/errors.md#入力検証)）。`@hono/zod-openapi` を使うかどうかは、ルートと応答の型付けに役立つかで、実装のときに決める。使っても、そこから生成される OpenAPI は使わない。
- DI コンテナは使わない。リポジトリは関数の引数で渡す。
- テストでは `app.request()` でアプリを直接呼ぶ（[テストと品質ゲート](../concepts/testing.md)）。
- マイグレーションは、api とは別の Lambda のエントリーにする（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。
- 依存の向きは eslint-plugin-boundaries で守る。ファイルを層に分類し、既定ですべての依存を禁止にして、図の矢印だけを許す。ドメイン層からは外部のパッケージへの依存も禁止する。ドメイン層のディレクトリでは、`no-restricted-globals` と `no-restricted-syntax` で `Date` と `Math.random` を禁じる。使う版が ESLint の flat config に対応しているかは、実装のときに確かめる。
