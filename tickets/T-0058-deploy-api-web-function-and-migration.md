---
id: T-0058
title: api の Web Function とマイグレーションの Lambda を一時の部分としてデプロイする
type: harness
status: proposed
refs: []
---

# T-0058 api の Web Function とマイグレーションの Lambda を一時の部分としてデプロイする

## なぜやるか

api を Lambda Web Functions で動かす（T-0050、T-0053）。1つの関数でアプリ全体を動かし、マイグレーションだけを別の関数にする。どちらの権限も、要るものだけにする。

## やること

- api の Web Function を作る。NetworkConnector（DualStack）で常設の VPC につなぐ。Arm64 にする
- エンドポイントは IAM 認証にし、CloudFront の OAC からだけ呼べるようにする（結ぶのは T-0059）
- マイグレーションの Lambda を作り、デプロイの中で api より先に流す。続けてシードを入れる
- 実行ロールを絞る
  - api: アプリ用の DB ユーザーへの `rds-db:connect`、1つのシークレットの読み取り、ログ
  - マイグレーション: マイグレーション用の DB ユーザーへの `rds-db:connect`、ログ
- ロググループの保存期間を短くし、スタックと一緒に消す
- Aurora への接続数の上限を、Web Functions の1環境あたりの並行数と Aurora の側で決める（[R-06](../docs/risks.md#リスク)）
- Lambda から IPv6 で Cognito のドメインと Secrets Manager に届くことを確かめる（[R-09](../docs/risks.md#リスク)）

## やらないこと

- CloudFront と S3（T-0059）
- デプロイのワークフロー（T-0060）

## 完了条件

- [ ] （検査）api のロールが、アプリ用の DB ユーザーへの接続と1つのシークレットの読み取りしか持たないことを確かめる CDK のテストがある
- [ ] （検査）マイグレーションの Lambda が、api の更新より先に流れることを確かめる CDK のテストがある

## メモ

前提: T-0053, T-0056, T-0057

予約同時実行数で接続を抑える今の対策は、新しいアカウントでは使えない場合がある。予約できるのは、アカウントの未予約分から 100 を引いた数までのため（[Lambda の文書](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html)）。
