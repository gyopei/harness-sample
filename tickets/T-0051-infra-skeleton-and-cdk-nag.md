---
id: T-0051
title: infra の骨組みを作り、synth と cdk-nag を just check に入れる
type: harness
status: proposed
refs: []
---

# T-0051 infra の骨組みを作り、synth と cdk-nag を just check に入れる

## なぜやるか

AWS の構成を CDK で書く（[ADR-0008](../docs/adr/0008-iac.md)）。スタックを足す前に、置き場所、コマンド、ベストプラクティスの検査を作っておく。AWS のベストプラクティスから外れたところを、cdk-nag の抑制とその理由として一覧で見えるようにする。構成は T-0050 で書く [デプロイ](../docs/architecture/deployment.md) に従う。

## やること

- `infra/` を pnpm のワークスペースに足し、CDK（TypeScript）のアプリを置く
- 環境名を CDK のコンテキストで受け取り、リソースの名前に含める。常設のスタックと一時のスタックを、別々にデプロイできる形にする
- synth を `just` のコマンドに足し、`just check` に入れる。synth に AWS の認証情報が要らないようにする（lookup を使わない）
- cdk-nag の AwsSolutions のルールを synth のときに当て、違反があれば落とす。抑制するときは理由を書く
- CDK のアサーションのテストを Vitest で書ける形にする
- `cdk.out` を git の管理から外す

## やらないこと

- 個々のリソース（T-0052 から）
- デプロイのコマンドとワークフロー（T-0060）

## 完了条件

- [ ] （検査）AwsSolutions に違反するリソースを置くと `just check` が落ち、直すか、理由を書いて抑制すると通る
- [ ] （検査）AWS の認証情報がない環境（CI）で `just check` が通る

## メモ

前提: T-0050
