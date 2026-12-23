# 概要

Conduit というシステムの目的、品質目標、制約、外部との境界、品質目標を達成するための方針、技術の選定、全体構成をまとめる。

## 要求の概要

Conduit は、記事を投稿・閲覧・評価できるブログSNSである。機能の出発点は、RealWorld から取り込んだ [Features](https://github.com/realworld-apps/realworld/blob/4248dbe042138a357578c15a655a38c12abba353/docs/src/content/docs/implementation-creation/features.md) と [OpenAPI](../packages/api-contract/openapi.yml)。

| まとまり | 含む機能 | 匿名ユーザー | ログインユーザー |
|---|---|---|---|
| アカウントを管理する | ユーザー登録、ログイン／ログアウト、自分のユーザー情報の参照・更新 | 登録とログインだけ | ○ |
| 記事を探して読む | 記事一覧（全体、タグ別、著者別、お気に入り別）、フィード（フォロー中のユーザーの記事）、記事の閲覧、コメントの閲覧、タグ一覧、プロフィールの閲覧 | フィード以外 | ○ |
| 記事を書く | 記事の作成・更新・削除（著者のみ） | - | ○ |
| 記事やユーザーに反応する | フォロー、お気に入り、コメントの投稿・削除（削除は投稿者のみ） | - | ○ |

個々の機能（ID、使える人）は [機能一覧](requirements/features.md) で管理する。

スコープ外（現時点。必要になれば仕様に足す）: ユーザー削除、コメント編集、メール通知（IdP が送るものを除く）、プロフィール画像（アバターは全員共通。[ADR-0012](adr/0012-no-external-resources.md)）、管理画面。

## 品質目標

設計の判断を左右する品質目標を、優先順に3つに絞る。判断が対立したときは、上位の目標を優先する。

| 優先 | 品質特性（ISO/IEC 25010） | 目標 | 品質要求（[一覧](requirements/quality.md)） |
|---|---|---|---|
| 1 | 保守性（理解容易性・試験性） | 新しく参画した人（開発者、AIエージェント、PM など）が10分で全体像をつかめる。変更の正しさを、速く、機械的に確かめられる | QS-01, QS-02 |
| 2 | セキュリティ | XSSを防ぐ。他人の記事やコメントを変更できない。セッションを盗まれない | QS-03, QS-04, QS-07 |
| 3 | 機能適合性 | API契約とE2Eのテストに全件合格する | -（テストのゲートで確かめる。[テストと品質ゲート](concepts/testing.md)） |

選んだ理由:

- **保守性が1位**: 本PJはハーネスエンジニアリングのサンプルである。構造が読みやすく、テストで速く合否が分かることが、PJの目的そのものになる。RealWorld の [Expectations](https://github.com/realworld-apps/realworld/blob/4248dbe042138a357578c15a655a38c12abba353/docs/src/content/docs/implementation-creation/expectations.md) の「作り込みすぎない」もここに含める。
- **セキュリティが2位**: 認証方式（[ADR-0014](adr/0014-authentication-with-cognito.md)）や Markdown の描画など、構成を変える判断の理由になっている。
- **機能適合性が3位**: 機能が仕様どおりであることは前提だが、テストで担保できるので、構成の判断を左右する場面は少ない。

品質目標に入れなかったもの:

- 運用性（デプロイ容易性、切り戻し）: 品質要求として扱う（QS-05, QS-06）
- 性能効率性: 小規模なサービスを想定しているので、性能のために構成を変える必要は今のところない。負荷テストもしない。設計上の配慮（一覧で N+1 を避ける）だけをする

## ステークホルダー

| 役割 | 関心事 |
|---|---|
| PJオーナー（ハーネス設計者） | 題材として理解しやすいこと。設計・実装・検証の流れを見せられること |
| 開発者（人間とAIエージェント。ジュニアエンジニアを含む） | どこに何を書くかが明確なこと。テストですぐ合否が分かること |
| コードを読まない関係者（PM など） | 機能、品質目標、判断の理由を、コードを読まずに設計書から追えること |
| 読者 | 速く表示されること。不正なスクリプトが動かないこと |
| 投稿者 | 自分の記事やコメントが他人に改変されないこと |
| 運用者 | 1コマンドでデプロイと切り戻しができること。障害の原因を追えること |

## 制約

設計者が自由に決められない前提だけを書く。設計者が選んだこと（API契約、認証方式、画面の約束など）は、それぞれの設計書に書き、理由は ADR に残す。

### 技術的制約

| 制約 | 背景 |
|---|---|
| フロントエンドは React と TypeScript | PJオーナーが普段使う構成で、サンプルとしての前提 |
| バックエンドは Node.js、TypeScript、Hono | 同上。Hono の上での作り方は [api の構造](architecture/api.md#組み立て方) |
| DBは PostgreSQL | 同上 |
| 動かす環境は AWS | 同上 |

### 組織的制約

| 制約 | 背景 |
|---|---|
| 開発は少人数（人間1〜3名程度とAIエージェント）で行う | サンプルPJ |
| AWS の費用は最小限に抑える。使っていない間はほとんど費用がかからないようにする | サンプルPJで、常に動かしておく必要はない。AWS の環境は、2〜3時間動かして試すことを数回する想定で、常に公開して運用することは想定していない |

## コンテキスト

```mermaid
flowchart LR
  anon([匿名ユーザー])
  user([ログインユーザー])
  ops([運用者])
  idp[[IdP: Amazon Cognito]]
  conduit[[Conduit]]
  anon -- 記事・プロフィール・タグの閲覧 --> conduit
  user -- 投稿、コメント、お気に入り、フォロー、設定変更 --> conduit
  conduit -- 記事一覧、フィード、記事本文 --> anon
  conduit -- 同上＋自分向けの状態（following, favorited） --> user
  ops -- デプロイ、監視、切り戻し --> conduit
  anon -- 登録、ログイン --> idp
  idp -- 本人であることの証明（IDトークン） --> conduit
```

| 相手 | 入力 | 出力 |
|---|---|---|
| 匿名ユーザー | 一覧の絞り込み条件（登録とログインは IdP の画面で行う） | 記事一覧、記事本文、プロフィール、タグ一覧 |
| ログインユーザー | 記事、コメント、お気に入り、フォロー、プロフィール更新 | 上記に加え、フィード、自分の状態（`following`, `favorited`） |
| 運用者 | デプロイ指示、設定値 | ログ、メトリクス、アラート |
| IdP（Amazon Cognito） | 認可コード、IDトークン（`sub`、`email`） | 認可のリクエスト、ログアウトの依頼 |

外部システムは IdP（Amazon Cognito）だけ。登録、ログイン、パスワードの管理を任せる（[ADR-0014](adr/0014-authentication-with-cognito.md)）。メール送信（パスワードの再設定など）も Cognito が行う。決済などの連携はない。ブラウザに外部のリソース（画像、フォント、アイコン）を読み込ませない（[ADR-0012](adr/0012-no-external-resources.md)）。

通信の経路とプロトコルは [デプロイ](architecture/deployment.md#通信の経路) にある。

## 品質目標を達成するための方針

| 品質目標 | 品質要求（[一覧](requirements/quality.md)） | 方針 | 詳細 |
|---|---|---|---|
| 1. 保守性 | QS-01, QS-02 | TypeScript で統一する。ローカル環境は1コマンドで起動する。層の依存の向きを lint で検査する。テストは層ごとに役割を分け、失敗した場所がすぐ分かるようにする | [全体構成](#全体構成)、[api の構造](architecture/api.md)、[テストと品質ゲート](concepts/testing.md)、[local / ci](architecture/deployment.md#local--ci)。理由は [ADR-0003](adr/0003-monorepo.md)、[ADR-0009](adr/0009-local-environment.md)、[ADR-0011](adr/0011-api-test-with-vitest.md) |
| 2. セキュリティ | QS-03, QS-04, QS-07 | 認証は IdP（Cognito）に任せ、トークンはブラウザに渡さず、セッションIDを HttpOnly Cookie で渡す。CSRF は SameSite と Origin の検証で防ぐ。認可はAPIのドメイン層で判定する。Markdown は HTML の文字列を経由せずに描画する。外部のリソースを読み込ませず、CSP は `'self'` に限る | [認証と認可](concepts/auth.md)、[XSS 対策](concepts/xss.md)。理由は [ADR-0014](adr/0014-authentication-with-cognito.md)、[ADR-0012](adr/0012-no-external-resources.md) |
| 3. 機能適合性 | - | API の契約テストと E2E を CI の必須ゲートにする。API の型と、api の入力検証のスキーマと、web の API の呼び出しは OpenAPI から生成し、手書きしない | [テストと品質ゲート](concepts/testing.md)、[全体構成](#全体構成)（api-contract）。理由は [ADR-0011](adr/0011-api-test-with-vitest.md)、[ADR-0018](adr/0018-contract-first-openapi.md)、[ADR-0025](adr/0025-orval-for-zod-and-fetch-client.md) |

品質目標には入れていないが、満たすべき品質への方針:

| 品質特性 | 品質要求（[一覧](requirements/quality.md)） | 方針 | 詳細 |
|---|---|---|---|
| 運用性 | QS-05, QS-06 | インフラは CDK でコードにする。デプロイのあとのスモークテストが失敗したら、最後に合格したコミットをデプロイし直して戻す。使っていない間は費用がほぼかからない構成にする | [デプロイ](architecture/deployment.md)。理由は [ADR-0007](adr/0007-aws-hosting.md)、[ADR-0008](adr/0008-iac.md)、[ADR-0021](adr/0021-rollback-by-redeploy.md) |
| 性能効率性 | -（負荷テストはしない） | 一覧の SQL は集約を1クエリで済ませる（N+1 を避ける）。一覧では本文を返さない | [データモデル](architecture/data-model.md) |

## 技術の選定

[制約](#技術的制約)で決まっているもの: React と TypeScript、Node.js、TypeScript、Hono、PostgreSQL、AWS。

それ以外に選んだもの（理由は各 ADR）:

| 層 | 選定 | ADR |
|---|---|---|
| SPA | Vite、TanStack Router、TanStack Query | [ADR-0010](adr/0010-spa-stack.md) |
| SPA の見た目 | shadcn/ui（Base UI 版）、Tailwind CSS。まだ入れていない（[web の構造](architecture/web.md#実装までの決定事項)） | [ADR-0042](adr/0042-shadcn-ui-and-tailwind.md) |
| API | 検証のスキーマは OpenAPI から生成した Zod、DI コンテナなし | [ADR-0004](adr/0004-api-framework.md)、[ADR-0018](adr/0018-contract-first-openapi.md) |
| API の型 | OpenAPI から Orval で、api の検証に使う Zod のスキーマと、web の fetch のクライアントを生成する。web に共通の処理は差し替え口に手で書く | [ADR-0025](adr/0025-orval-for-zod-and-fetch-client.md) |
| DB アクセス | Drizzle ORM、drizzle-kit | [ADR-0005](adr/0005-orm-and-migration.md) |
| ホスティング | CloudFront、S3、Lambda、Aurora Serverless v2 | [ADR-0007](adr/0007-aws-hosting.md)、[ADR-0015](adr/0015-lambda-ipv6-egress.md) |
| 認証 | Amazon Cognito（OIDC）。local と CI は mock-oauth2-server | [ADR-0014](adr/0014-authentication-with-cognito.md) |
| IaC | AWS CDK | [ADR-0008](adr/0008-iac.md) |
| リポジトリ | pnpm workspaces のモノレポ | [ADR-0003](adr/0003-monorepo.md) |
| テスト | Vitest、Playwright | [ADR-0011](adr/0011-api-test-with-vitest.md) |

## 全体構成

SPA、API、DB の3層にし、API は機能単位のモジュールに分ける。20操作の規模に対して、構造を最小にするため（品質目標1）。

```mermaid
flowchart LR
  web["web（SPA）<br/>apps/web"]
  api["api（REST API）<br/>apps/api"]
  db[("db（PostgreSQL）")]
  contract["api-contract<br/>packages/api-contract"]
  spec["OpenAPI<br/>packages/api-contract/openapi.yml"]
  web -- "HTTPS /api（JSON）" --> api --> db
  spec -. 型と Zod のスキーマの生成 .-> contract -. import .-> web
  contract -. import .-> api
  spec -. 契約のテスト（Vitest） .-> api
```

| ブロック | 責務 | 詳細 |
|---|---|---|
| web | 画面の描画、ルーティング、認証状態の保持、APIの呼び出し | [web の構造](architecture/web.md) |
| api | 入力検証、認証（IdP との OIDC とセッション）、認可、業務ルール、永続化 | [api の構造](architecture/api.md) |
| db | データの永続化と整合性（一意制約、外部キー） | [データモデル](architecture/data-model.md) |
| api-contract | API契約（OpenAPI）と、そこから生成したリクエスト・レスポンスの型と Zod のスキーマ | |

リポジトリ上の配置（`infra/` はまだない。理由は [ADR-0003](adr/0003-monorepo.md)）:

```
apps/web/                SPA
apps/api/                API
packages/api-contract/   API契約（OpenAPI）と、そこから生成した型と Zod のスキーマ
packages/harness/        just check の検査のうち、テストを付けて TypeScript で書くもの
infra/                   CDK
spec/realworld/          RealWorld から取り込んだものの出どころとライセンス
docs/                    設計書、ADR
tickets/                 チケット（本来は外部のタスク管理ツール。ADR-0023）
justfile                 コマンドの入口（just check が完了条件）
mise.toml                道具の版の宣言（Node.js、just、npm の依存でない道具）
AGENTS.md                AI エージェントの入口（地図）
compose.yaml             ローカル環境
```

pnpm workspaces のモノレポにする。Turborepo などは必要になるまで入れない。コマンドはすべて `justfile` から実行し、完了条件は `just check` とする（[ADR-0022](adr/0022-just-as-single-entrypoint.md)）。Node.js、just、npm の依存でない道具の版は `mise.toml` に宣言し、ローカルと CI が同じ版を入れる（[ADR-0036](adr/0036-pin-tool-versions-with-mise.md)）。
