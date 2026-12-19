---
id: T-0050
title: AWS の構成（Web Functions、常設と一時の分け方、立てて確かめて消す CD、GitHub Actions に寄せること）を ADR と設計書に書く
type: docs
status: proposed
refs: [QS-05, QS-06]
---

# T-0050 AWS の構成（Web Functions、常設と一時の分け方、立てて確かめて消す CD、GitHub Actions に寄せること）を ADR と設計書に書く

## なぜやるか

インフラのチケット（T-0051〜T-0061）を起こす前に、[デプロイ](../docs/architecture/deployment.md#stgaws) の構成を、AWS の公式資料、最小権限、費用で見直した（作業者、2026-12-17）。作業者の要望は次の3つで、今の設計（常に置いておく stg、main へのマージで自動でデプロイ、自動の切り戻し）は2つ目と3つ目に合わない。

- 費用をかけない
- CD の仕組みを作ってみたい
- 作業していない間に、外から入れる口を AWS に置かない

見直しで、次のことを作業者と決めた。実装の前に ADR と設計書に書き、チケットからは設計書を参照できるようにする。

- api は Lambda Web Functions で動かす。[ADR-0020](../docs/adr/0020-function-url-oac.md) が乗り換えの条件にしていた2点（VPC の中に置けること、使っていない間の費用がほぼ0であること）を満たした。Hono を Node.js のサーバーのまま動かせ、OAC を使っても web が本文のハッシュを送らなくてよい。1つの関数で動かす形（Lambdalith）は変えない
- AWS に置くものを、外から入れる口と費用で分ける
  - 常設: CDK の bootstrap、GitHub の OIDC とデプロイ用のロール、AWS Budgets、VPC、Aurora Serverless v2（0 ACU で一時停止）。外から届く口がなく、費用は月数セント
  - 一時: Cognito、api の Web Function、マイグレーションの Lambda、S3、CloudFront、環境ごとのデータベースと DB ユーザー。作業の間だけ置く
- CD は「立てて、確かめて、消す」にする。main へのマージで一時の部分を立て、マイグレーション、シード、スモークテスト、Cognito でのログインの確認を流して消す。自分で触るときは手動で立て、期限を過ぎたら定期実行のワークフローが消す
- 環境名を渡して環境ごとに回す（例: CD は `ci`、手動は `stg`）。DB は Aurora のクラスターの中に環境ごとのデータベースを作り、立てるたびに作り直す
- CI と CD は GitHub Actions に寄せる。CodePipeline と CodeBuild は使わない
- cdk-nag（AwsSolutions のルール）を `just check` に入れる

## やること

- ADR を足す
  - api を Lambda Web Functions で動かす。ADR-0020 を置き換え、[ADR-0007](../docs/adr/0007-aws-hosting.md) の関数 URL の部分を変える
  - 常設と一時に分け、CD を立てて確かめて消す形にする。[ADR-0021](../docs/adr/0021-rollback-by-redeploy.md) を置き換える。PR で `cdk diff` を出すこと（[ADR-0008](../docs/adr/0008-iac.md)）をやめるかもここで決める
  - CI と CD を GitHub Actions に寄せる。Code シリーズを足す条件（デプロイの権限を AWS の外に出せない決まりができた、CI から VPC の中に直接届く必要ができた）を書く
- [品質要求](../docs/requirements/quality.md#一覧) の QS-05 と QS-06 を、立てて確かめて消す形に書き直す
- 次の設計書を、決めたことに合わせて直す
  - [デプロイ](../docs/architecture/deployment.md)（環境の一覧、stg の図と表、通信の経路、デプロイと切り戻し、実装までの決定事項）
  - [認証と認可](../docs/concepts/auth.md#csrf-対策)、[web の構造](../docs/architecture/web.md)（本文のハッシュをやめる）
  - [api の構造](../docs/architecture/api.md#組み立て方)（Lambda のアダプターがなくなる）
  - [ログ、設定、シークレット](../docs/concepts/operations.md)、[テストと品質ゲート](../docs/concepts/testing.md)
  - [リスクと技術的負債](../docs/risks.md)（R-05、R-06、R-07、R-09）
  - [概要](../docs/overview.md) の組織的制約（AWS の環境の使い方）
- 最小権限で決めたことを、デプロイの「実装までの決定事項」に書く
  - GitHub の OIDC の信頼ポリシーで `aud`、`sub`（environment）、`ref`（main）を絞る。デプロイ用のロールは CDK の bootstrap のロールを引き受けることだけにする
  - bootstrap の CloudFormation の実行ロールを AdministratorAccess から絞る
  - DB ユーザーをマイグレーション用とアプリ用に分ける
- 公開のリポジトリで Actions のログに出る値（アカウント ID、ARN、CloudFront の URL）の扱いを書く

## やらないこと

- `infra/` のコードと、アプリのコードの変更（T-0051 から）
- prod の環境の設計

## 完了条件

- [ ] （レビュー）足した ADR が、置き換える ADR（ADR-0020、ADR-0021）と変える ADR（ADR-0007、ADR-0008）を参照し、置き換えられる側にもその旨がある
- [ ] （レビュー）設計書のどこにも、関数 URL、本文のハッシュ、常に置いておく stg、自動の切り戻しを前提にした記述が残っていない
- [ ] （レビュー）QS-05 と QS-06 が、立てて確かめて消す形で、合否を測れる書き方になっている

## メモ

確かめた公式資料（2026-12-17）:

- Lambda Web Functions: [発表](https://aws.amazon.com/about-aws/whats-new/2026/10/aws-lambda-web-functions/)、[ネットワーク](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-networking.html)、[スケーリング](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-scaling.html)、[CloudFront の OAC](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-lambda-web.html)、[料金](https://aws.amazon.com/lambda/pricing/)。NetworkConnector（DualStack）で VPC と Egress-only インターネットゲートウェイにつなげる。使われていなければ実行環境が0になる。OAC では `x-amz-content-sha256` が要らない。無料枠はなく、実行環境がある間はメモリに課金される。1日1時間使うと月 $0.5 ほど（US East の単価で計算。東京の単価は確かめていない）
- 予約同時実行数: [Lambda の文書](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html)。予約できるのは、アカウントの未予約分から 100 を引いた数まで。R-06 の対策を見直す
- Secrets Manager: [IPv4 と IPv6](https://docs.aws.amazon.com/secretsmanager/latest/userguide/asm_access.html)。通常のエンドポイントが IPv6 に対応している。R-09 は Cognito のドメインだけが残る
- GitHub Actions の OIDC: [GitHub の文書](https://docs.github.com/actions/deployment/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)。2026-07-15 より後に作ったリポジトリなどでは、`sub` に数値の ID が入る。このリポジトリの形を確かめる
- CDK の bootstrap: [AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/addf-security-and-operations/built-in-security-features.html)。実行ロールの既定は AdministratorAccess
- Code シリーズ: [CodePipeline の料金](https://aws.amazon.com/codepipeline/pricing/)、[CodeBuild のランナー](https://docs.aws.amazon.com/codebuild/latest/userguide/action-runner-overview.html)。GitHub Actions に寄せると、デプロイの権限を AWS の外に預けることになる。信頼ポリシーと environment の保護で絞る

Aurora だけを常設にするのは、作成と削除に毎回10〜15分ずつかかるため。一時の部分を消せば接続が残らないので、R-07 はほぼなくなる。
