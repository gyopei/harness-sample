---
id: T-0001
title: apps/api の骨組みを作り、層の依存の向きを lint で検査する
type: harness
status: doing
refs: [QS-02]
---

# T-0001 apps/api の骨組みを作り、層の依存の向きを lint で検査する

## なぜやるか

api の層の依存の向きを、最初のコードが入る前から機械で守るため。後から入れると、違反を直す作業が先に積み上がる。層の定義は [api の構造](../docs/architecture/api.md#層)、理由は [ADR-0017](../docs/adr/0017-transaction-script-with-pure-domain.md)。

## やること

- `apps/api` のパッケージを作る（Hono、Node.js のアダプターのエントリー、動かす場所に依存しないアプリの組み立て）
- 層ごとのディレクトリを決め、eslint-plugin-boundaries で既定ですべての依存を禁止にして、図の矢印だけを許す
- ドメイン層から外部のパッケージへの依存を禁じ、`Date` と `Math.random` を `no-restricted-globals` と `no-restricted-syntax` で禁じる
- eslint-plugin-boundaries が ESLint の flat config に対応しているかを確かめる
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- ルート、DB への接続、認証（T-0004 以降）
- Lambda のアダプター（infra で扱う）
- web の lint（T-0006）

## 完了条件

- [ ] （検査）層の矢印に反する import（例: ドメイン層から HTTP 層）を足すと `just lint` が違反の場所を示して落ち、消すと通る
- [ ] （検査）ドメイン層で `Date` か `Math.random` を使うと `just lint` が落ち、消すと通る
- [ ] （レビュー）ディレクトリと層の対応が、[api の構造](../docs/architecture/api.md#層) の図と読み比べて分かる

## メモ
