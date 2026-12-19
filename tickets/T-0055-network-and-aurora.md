---
id: T-0055
title: 常設のネットワーク（VPC、Egress-only IGW）と Aurora Serverless v2 を作る
type: harness
status: proposed
refs: []
---

# T-0055 常設のネットワーク（VPC、Egress-only IGW）と Aurora Serverless v2 を作る

## なぜやるか

Aurora は作成と削除に毎回10〜15分ずつかかるので、常設にする（T-0050）。プライベートサブネットの中に置き、外から届く口を持たせない。使われていない間は 0 ACU で一時停止し、費用はストレージの分だけになる。

## やること

- VPC を、IPv4 と IPv6 の両方を持つプライベートサブネット2つで作る。外への出口は Egress-only インターネットゲートウェイ（IPv6）だけにする（[ADR-0015](../docs/adr/0015-lambda-ipv6-egress.md)）
- Aurora Serverless v2（PostgreSQL）を作る
  - 最小容量 0 ACU、一時停止を有効にする。最大容量は小さくする
  - IAM 認証と RDS Data API を有効にする。管理者のパスワードは RDS に Secrets Manager で管理させる
  - パラメーターグループで `idle_session_timeout` を設定し、TLS を必須にする
  - バックアップの保持は最短にする
- セキュリティグループを作る。Aurora は、api とマイグレーションのグループからの 5432 だけを受ける。api のグループの出口は、Aurora の 5432 と IPv6 の 443 だけにする
- 一時のスタックが参照する値（VPC、サブネット、セキュリティグループ、クラスター）を出す

## やらないこと

- データベースと DB ユーザーの作成（T-0056）
- NAT Gateway と VPC エンドポイント

## 完了条件

- [ ] （検査）Aurora の最小容量が 0 で、IAM 認証が有効であることを確かめる CDK のテストがある
- [ ] （検査）Aurora がパブリックに届かず、決めたセキュリティグループからだけ受けることを確かめる CDK のテストがある

## メモ

前提: T-0051

外への出口を Cognito に絞る仕組みは、費用のため入れない（[R-10](../docs/risks.md#リスク)）。
