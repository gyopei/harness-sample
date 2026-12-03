---
id: T-0002
title: Compose で PostgreSQL と mock-oauth2-server を起動し、DB を使うテストを just check で流せるようにする
type: harness
status: doing
refs: []
---

# T-0002 Compose で PostgreSQL と mock-oauth2-server を起動し、DB を使うテストを just check で流せるようにする

## なぜやるか

API の契約テストと結合テストは、実際の PostgreSQL で流す（[テストと品質ゲート](../docs/concepts/testing.md)）。ローカルと CI の両方で、同じ `just check` で流せるようにしておく。構成は [local / ci](../docs/architecture/deployment.md#local--ci)。

## やること

- `compose.yaml` に PostgreSQL と mock-oauth2-server を定義する
- Compose の起動と停止を `just` のコマンドにする
- テストから DB に接続する設定と、テストごとにデータを分ける仕組みを決める
- CI で Compose を起動してから `just check` を流す
- README にローカルの起動手順を書く
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- スキーマとマイグレーション（T-0004）
- api と web のコンテナ（`full` プロファイル。T-0007）

## 完了条件

- [ ] （検査）DB に接続して問い合わせる仮のテストが `just check` で流れる。Compose を止めていると、Compose を起動するように伝えるメッセージで落ちる
- [ ] （検査）CI でも `just check` が通る

## メモ

前提: T-0001
