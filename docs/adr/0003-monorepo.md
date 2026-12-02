# ADR-0003 pnpm workspaces のモノレポにする

- 状態: Accepted
- 日付: 2026-12-01
- 一部を [ADR-0022](0022-just-as-single-entrypoint.md) で変更: 「タスクの実行は pnpm のスクリプトで行う」

## 背景

web、api、インフラ（CDK）、共有する型をすべて TypeScript で書く。設計書と仕様も同じリポジトリに置き、1つのPRで設計・実装・テストをまとめて変更できるようにしたい。

## 決定

pnpm workspaces でモノレポにする。構成は `apps/web`、`apps/api`、`packages/api-contract`、`infra`。タスクの実行は pnpm のスクリプトで行い、Turborepo などは必要になるまで入れない。

## 検討した案

- リポジトリを分ける: 型の共有やPRの連携に手間がかかり、エージェントが全体を見渡せない。
- Nx / Turborepo を最初から入れる: この規模では設定の手間が利点を上回る。

## 影響

- リポジトリの配置（[全体構成](../overview.md#全体構成)）。
