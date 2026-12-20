---
id: T-0064
title: GitHub Actions のワークフローの安全を検査する
type: harness
status: todo
refs: []
---

# T-0064 GitHub Actions のワークフローの安全を検査する

## なぜやるか

T-0060 で、ワークフローが AWS のデプロイ用のロールを引き受けるようになる。そこから先は、ワークフローのファイルが守りの境界になる。公開のリポジトリなので、PR の値を `run:` にそのまま埋め込む書き方や、広すぎる `permissions` は、外から悪用される。方向性は T-0062。

## やること

- ワークフローを検査する道具を選び、`just check` に入れる。候補: zizmor（注入、権限、action の固定、危険なトリガー）、actionlint（書き方の誤り）
- 今の `.github/workflows/check.yml` の指摘を直すか、理由を書いて除く
- オンラインの照会が要る検査（GitHub に問い合わせるもの）は外す。外のデータに照らすので、`just check` の基準（T-0062）を満たさない

## やらないこと

- デプロイのワークフロー（T-0060）

## 完了条件

- [ ] （検査）ワークフローの `run:` に `${{ github.event.pull_request.title }}` を埋め込むと `just check` が落ち、`env:` を通す形に直すと通る
- [ ] （検査）ワークフローから `permissions` を外すと `just check` が落ち、戻すと通る

## メモ

前提: T-0062

T-0060 の前に入れる。
