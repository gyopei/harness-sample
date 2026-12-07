---
id: T-0004
title: Drizzle でスキーマとマイグレーションを作り、GET /healthz を返す
type: api
status: blocked
refs: []
---

# T-0004 Drizzle でスキーマとマイグレーションを作り、GET /healthz を返す

## なぜやるか

すべての API の操作が依存するテーブルを先にそろえる。`/healthz` は、DB まで通っていることを確かめる最小の入口で、E2E の土台（T-0007）でも使う。

## やること

- [テーブル定義](../docs/architecture/data-model.md#テーブル定義) のとおりに Drizzle でスキーマを書き、drizzle-kit で SQL のマイグレーションを作る（[ADR-0005](../docs/adr/0005-orm-and-migration.md)）
- マイグレーションを流すコマンドを `just` に足す。マイグレーションのエントリーは api とは別にする（[api の構造](../docs/architecture/api.md#組み立て方-1)）
- 設定を環境変数から読み、Zod で起動時に検証する（[ログ、設定、シークレット](../docs/concepts/operations.md)）
- `GET /healthz` を作る。DB に接続できれば 200
- api の開発サーバー（Node.js のアダプター）を `just` から起動できるようにし、README のローカルでの動かし方に足す。設計書の `pnpm dev` の記述（[デプロイ](../docs/architecture/deployment.md)）を、just のコマンドに合わせる（[ADR-0022](../docs/adr/0022-just-as-single-entrypoint.md)）
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- API の操作（T-0008 以降）
- Lambda のエントリーと IAM 認証での接続（infra で扱う）

## 完了条件

- [ ] （検査）一意制約、外部キーの削除の連鎖、自分自身のフォローの禁止を確かめる結合テストがある
- [ ] （検査）DB に接続できれば `GET /healthz` が 200 を返すことを確かめるテストがある
- [ ] （レビュー）生成された SQL のマイグレーションを読み、テーブル定義と合っている

## メモ

`blocked` にした（2026-12-06）。T-0031 のマージを待つ。このブランチは T-0031 のブランチの上に切ってあり、T-0031 のワークフローの通しの走りに使った。T-0031 が main に入ったら、main の上に載せ直す。

`doing` に戻した（2026-12-07）。T-0031 は main に入った。T-0032 のワークフロー（作業者の指摘への対応）の通しの走りに使うため、このブランチは T-0032 のブランチの上に載せ直した。T-0032 が main に入ったら、main の上に載せ直す。

前提: T-0001, T-0002

`blocked` にした（2026-12-07）。T-0032 の通しの走りを終えた。T-0032 のマージを待ち、main の上に載せ直す。
