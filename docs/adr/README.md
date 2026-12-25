# ADR（Architecture Decision Records）

設計判断を1件1ファイルで記録する。

## ADR の役割

- ADR は、判断の記録である。判断したときの背景、決めたこと、選ばなかった案、その判断の影響を残す。
- ADR は、現行の仕様やルールの正本ではない。現行の内容は、それぞれの置き場所（[設計書](../README.md)、OpenAPI、テスト、[作業の約束](../../CONTRIBUTING.md)）に書く。ADR を読み合わせないと現行の内容が分からない状態にしない。
- 設計書からは、理由の説明として ADR にリンクする。
- まだ実装していない決定事項も、ADR に積まない。設計書の「実装までの決定事項」の節に書く（[書き方の約束](../README.md#書き方の約束)）。

## 書き方の約束

- 書式は Michael Nygard 形式（状態、背景、決定、結果）に「検討した案」を足したもの。「結果」の見出しは「影響」とする。
- 「影響」には、この決定の結果が、リポジトリのどこに記録されたか、またはこれから記録されるかを書き、その場所へリンクする。記録先は、設計書、リスクと負債、仕組み（lint、CI、インフラのコード）など。同じPRで直せるところは直す。派生したルールの中身は、記録先に書く。
- リポジトリのどこにも記録されないものは、「影響」に書かない。例えば「コードが読みやすくなる」「1つのPRで検証できる」のような感想や期待、記録先のない予測。判断の根拠（費用の見積もり、確かめた事実）は「決定」か「背景」に書く。
- 構造や品質目標に関わる判断だけを書く。小さな判断までは書かない。
- Accepted の ADR の本文は書き換えない。判断を変えるときは、新しい ADR を書く。
  - 丸ごと変えるとき: 古い ADR の状態を `Superseded by ADR-XXXX` にする。
  - 一部を変えるとき: 新しい ADR の冒頭に「ADR-XXXX の『…』を変える」、古い ADR の冒頭に「一部を ADR-YYYY で変更: …」と書く。索引の状態の欄も「Accepted（一部を ADR-YYYY で変更）」にする。
  - どちらも、同じPRで、現行の内容を書いた設計書を直す。
- 古い ADR で書き換えてよいのは、冒頭の状態とつながりの行だけ。その記録が今どういう位置づけかを示し、新しい ADR へたどれるようにするため。
- 本文のリンク先のファイルを消したときは、そのリンクをパスの文字（`` `.claude/agents/reporter.md` ``）に替えてよい。判断の中身は変えない。消したファイルは git の履歴からたどる。

## 状態

- `Proposed`: 提案中。PJオーナーの確認待ち
- `Accepted`: 採用
- `Superseded by ADR-XXXX`: 別のADRで置き換えられた

## 索引

| ADR | 題目 | 状態 | 関連する品質特性 |
|---|---|---|---|
| [0001](0001-record-architecture-decisions.md) | 設計判断をADRで記録する | Accepted | 保守性 |
| [0002](0002-vendor-upstream-spec.md) | RealWorldの仕様を出発点として取り込み、自分たちの仕様として持つ | Accepted | 機能適合性、保守性 |
| [0003](0003-monorepo.md) | pnpm workspaces のモノレポにする | Accepted（一部を ADR-0022 で変更） | 保守性 |
| [0004](0004-api-framework.md) | Hono の上でAPIをどう組み立てるか | Accepted（一部を ADR-0017、ADR-0018 で変更） | 保守性、機能適合性 |
| [0005](0005-orm-and-migration.md) | DBアクセスに Drizzle ORM を使う | Accepted | 保守性、性能効率性 |
| [0006](0006-authentication.md) | 認証はサーバー側セッションにし、セッションIDを HttpOnly Cookie で渡す | Superseded by ADR-0014 | セキュリティ |
| [0007](0007-aws-hosting.md) | AWSでは CloudFront＋S3 と Lambda＋Aurora Serverless v2 で構成する | Accepted（一部を ADR-0015、ADR-0020、ADR-0021 で変更） | 運用性、セキュリティ |
| [0008](0008-iac.md) | IaC に AWS CDK（TypeScript）を使う | Accepted | 運用性、保守性 |
| [0009](0009-local-environment.md) | ローカルとCIの環境を Docker Compose で揃える | Accepted | 保守性 |
| [0010](0010-spa-stack.md) | SPAは React＋Vite＋TanStack Router＋TanStack Query で作る | Accepted（一部を ADR-0042 で変更） | 保守性、機能適合性 |
| [0011](0011-api-test-with-vitest.md) | APIのテストは Vitest で書き、取り込んだHurlテストは移植してから削除する | Accepted | 機能適合性、保守性 |
| [0012](0012-no-external-resources.md) | ブラウザに外部のリソースを読み込ませない（プロフィール画像は持たない） | Accepted | セキュリティ、保守性 |
| [0013](0013-harness-and-docs-in-one-repo.md) | 設計書とコードを1つのリポジトリで持ち、ハーネスで正しさを確かめながら開発する | Accepted | 保守性 |
| [0014](0014-authentication-with-cognito.md) | 認証は Cognito（OIDC）に任せ、API がサーバー側セッションを HttpOnly Cookie で発行する | Accepted（一部を変更し、一部を ADR-0031 で変更） | セキュリティ |
| [0015](0015-lambda-ipv6-egress.md) | VPC の中の Lambda は、IPv6 で Cognito に接続する | Accepted | 運用性 |
| [0016](0016-docs-structure-by-concern.md) | 設計書は arc42 の章立てではなく、関心事ごとの木構造で持つ | Accepted | 保守性 |
| [0017](0017-transaction-script-with-pure-domain.md) | 業務ロジックはトランザクションスクリプトで書き、業務のルールは純粋なドメイン関数に集める | Accepted（一部を ADR-0029 で変更） | 保守性 |
| [0018](0018-contract-first-openapi.md) | API 契約は OpenAPI を先に書き、検証のスキーマはそこから生成する | Accepted | 機能適合性、保守性 |
| [0019](0019-generated-types-and-hand-written-client.md) | OpenAPI からは型と Zod のスキーマだけを生成し、web の API の呼び出しは手で書く | Superseded by ADR-0025 | 保守性、機能適合性 |
| [0020](0020-function-url-oac.md) | Lambda の関数 URL は、CloudFront の OAC からだけ呼べるようにする | Accepted | セキュリティ、運用性 |
| [0021](0021-rollback-by-redeploy.md) | stg の切り戻しは、最後に合格したコミットをデプロイし直して行う | Accepted | 運用性 |
| [0022](0022-just-as-single-entrypoint.md) | コマンドの入口を just にし、完了条件を `just check` にそろえる | Accepted（一部を ADR-0040 で変更） | 保守性 |
| [0023](0023-tickets-as-stand-in-for-external-tracker.md) | チケットは外部のタスク管理ツールの代わりとして tickets/ に置き、差し替えられるようにする | Accepted（一部を ADR-0024 で変更し、ADR-0026 で元に戻した） | 保守性 |
| [0024](0024-local-ai-review-before-human-review.md) | 人のレビューの前に、ローカルで AI レビューを通し、報告の原文をチケットに残す | Accepted（一部を ADR-0026、ADR-0027 で変更） | 保守性、セキュリティ |
| [0025](0025-orval-for-zod-and-fetch-client.md) | OpenAPI からの生成は Orval にそろえ、Zod のスキーマと web の fetch のクライアントを出す | Accepted | 保守性、機能適合性 |
| [0026](0026-keep-ai-review-records-local.md) | AI レビューの記録と作業者とのやり取りは、共有のチケットではなく、作業者のローカルに置く | Accepted | 保守性、セキュリティ |
| [0027](0027-ticket-implement-workflow.md) | チケットの実装から AI レビューまでを Claude Code のワークフローで回し、チェックポイントのレビューをやめる | Accepted（一部を ADR-0030 で変更） | 保守性 |
| [0028](0028-address-worker-review-workflow.md) | 作業者のローカルのレビューの指摘を、ファイルに書いてワークフローで対応させ、却下せずに仕分ける | Accepted（一部を ADR-0030、ADR-0041 で変更） | 保守性 |
| [0029](0029-db-as-separate-element.md) | DB のスキーマ、接続、マイグレーションを、機能のモジュールの外の要素 db に置き、リポジトリ層とアダプターからだけ使う | Accepted | 保守性、セキュリティ |
| [0030](0030-one-session-instead-of-workflows.md) | 作業の流れをワークフローの段に分けず、1つのセッションで進め、ワークフローを消す | Accepted | 保守性 |
| [0031](0031-fixed-session-lifetime.md) | セッションの有効期限をログインから7日に固定し、使われていない期間では切らない | Accepted | セキュリティ |
| [0032](0032-sessions-in-postgresql-without-cleanup.md) | セッションとログインの照合値は PostgreSQL に置き、期限切れの行は消さない | Accepted | 運用性、保守性 |
| [0033](0033-transaction-boundary-in-transaction-scripts.md) | トランザクションはトランザクションスクリプトで張り、リポジトリにはその tx を渡す | Accepted | 保守性、機能適合性 |
| [0034](0034-web-features-own-ui.md) | web の features に、API と認証状態を使い、複数の画面で使う部品を置く | Accepted | 保守性 |
| [0035](0035-web-wait-for-auth-before-render.md) | web は、認証状態が決まるまでヘッダーも画面も出さない | Accepted | 保守性、機能適合性 |
| [0036](0036-pin-tool-versions-with-mise.md) | 道具の版を mise.toml の1か所で宣言し、ローカルと CI でそろえる | Accepted | 保守性 |
| [0037](0037-secret-detection-with-betterleaks.md) | 秘密の検出は Betterleaks で作業ツリーを調べ、`just check` で止める | Accepted | セキュリティ |
| [0038](0038-workflow-security-with-zizmor-and-actionlint.md) | GitHub Actions のワークフローは zizmor と actionlint で検査し、`just check` で止める | Accepted | セキュリティ |
| [0039](0039-dependency-supply-chain-with-pnpm-settings.md) | 依存のサプライチェーンは pnpm の設定で守り、弱められていないかを `just check` で確かめる | Accepted | セキュリティ |
| [0040](0040-format-before-check-instead-of-hook.md) | 整形は編集のたびの hook をやめ、`just check` の前に `just fmt` で流す | Accepted | 保守性 |
| [0041](0041-skip-review-for-doc-only-fixes.md) | 作業者の指摘への修正が文書だけなら、レビュー役を呼ばない | Accepted | 保守性 |
| [0042](0042-shadcn-ui-and-tailwind.md) | web の見た目は shadcn/ui と Tailwind CSS で作る | Accepted | 保守性、セキュリティ |

## 新しいADRの作り方

1. 連番で `NNNN-kebab-case-title.md` を作る。
   - main に入った番号は、置き換えられた ADR のものも含めて、振り直さず、再利用もしない。ほかの ADR や設計書、PR から、その番号で参照されているため。
   - 作業ブランチの上で書き、main に入る前にやめた ADR は、ファイルを消し、その番号を使い直してよい。検討した経緯は、代わりに採った ADR の「検討した案」に書く。
2. 「状態」「背景」「決定」「検討した案」「影響」の見出しを入れる。
3. この README の索引に1行足す。
4. 現行の内容が変わるなら、その置き場所の設計書を同じPRで直す。
