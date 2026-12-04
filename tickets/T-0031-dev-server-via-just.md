---
id: T-0031
title: web と api の開発サーバーを just から起動できるようにする
type: harness
status: proposed
refs: []
---

# T-0031 web と api の開発サーバーを just から起動できるようにする

## なぜやるか

[デプロイ](../docs/architecture/deployment.md#local--ci) では、開発中は web と api をホストで `pnpm dev` で動かすことになっている。一方、コマンドの入口は just にそろえている（[ADR-0022](../docs/adr/0022-just-as-single-entrypoint.md)）。今は `dev` のスクリプトも just のコマンドもなく、開発サーバーの起動を扱うチケットもない。

## やること

- api（Node.js のアダプター）と web（Vite）の開発サーバーを、just のコマンドから起動できるようにする
- 設計書の `pnpm dev` の記述（[デプロイ](../docs/architecture/deployment.md) の環境の表と「実装までの決定事項」）を、just のコマンドに合わせる
- README のローカルでの動かし方に、起動の手順を足す

## やらないこと

- Compose の `full` プロファイル（T-0007）
- シードデータ（T-0026）

## 完了条件

- [ ] （レビュー）README の手順で、api と web の開発サーバーが起動し、web から `/api` が api に届く

## メモ

T-0002 の作業中に、人の指摘で見つけた。api にルートができ（T-0004）、web の骨組みができる（T-0006）までは、起動しても確かめられることが少ない。T-0006 のあとに着手するか、T-0004 と T-0006 にそれぞれ入れるかは、人が決める。
