---
id: T-0052
title: アカウントの常設の部分（bootstrap の実行ポリシー、GitHub の OIDC とデプロイ用のロール、Budgets）を作る
type: harness
status: proposed
refs: []
---

# T-0052 アカウントの常設の部分（bootstrap の実行ポリシー、GitHub の OIDC とデプロイ用のロール、Budgets）を作る

## なぜやるか

GitHub Actions から長期のアクセスキーを持たずにデプロイするための土台を作る。どれも外から届く口を持たず、費用がほぼかからないので常設にする（T-0050）。CDK の bootstrap の実行ロールは、既定では AdministratorAccess なので絞る。消し忘れなどで費用が出たときに気づけるようにする。

## やること

- GitHub の OIDC のプロバイダーと、デプロイ用のロールを CDK で作る
  - 信頼ポリシーで `aud`、`sub`（このリポジトリと environment）、`ref`（main）を絞る。`sub` が名前の形か数値の ID の形かを確かめる
  - ロールの権限は、CDK の bootstrap のロールを引き受けることだけにする
- CDK の bootstrap で、CloudFormation の実行ロールのポリシーを絞る（`--cloudformation-execution-policies`）。`--trust` を自分のアカウントに限る
- AWS Budgets で、月の予算を超えそうなときにメールで知らせる
- 最初の1回は、管理者の権限を持つ人が手元から流す。その手順を README に書く

## やらないこと

- GitHub の environment と、ワークフローの側の設定（T-0060）
- ネットワークとデータ（T-0055）

## 完了条件

- [ ] （検査）デプロイ用のロールの信頼ポリシーから、`aud`、`sub`、`ref` の条件のどれかを外すと落ちるテストがある
- [ ] （検査）デプロイ用のロールが、bootstrap のロールを引き受けること以外の権限を持たないことを確かめるテストがある
- [ ] （レビュー）管理者が一度だけ流す手順が README にあり、その手順で作れる

## メモ

前提: T-0051

信頼ポリシーの絞り方は、[GitHub の文書](https://docs.github.com/actions/deployment/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services) と [AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/terraform-aws-provider-best-practices/security.html) による。bootstrap の実行ポリシーで、ロールを作る権限を持たせると権限を広げられる。permissions boundary を付けるかは、実装のときに決める。
