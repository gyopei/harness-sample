---
id: T-0004
title: Drizzle でスキーマとマイグレーションを作り、GET /healthz を返す
type: api
status: review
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

`doing` に戻した（2026-12-07）。T-0032 が main に入ったので、main の上に載せ直した。

### AI レビュー

- 範囲外で見つけた作業: 起票なし。T-0006、T-0007、T-0008 のメモに書き足した（just dev の形、アダプターの配線の E2E、モジュールの境界）。トランザクションスクリプト層から DB のパッケージへの直接の依存は T-0030 のメモにまとめた。DB の接続と問い合わせのタイムアウト（`apps/api/src/db/client.ts` の `pg.Pool` に上限がない。Lambda のタイムアウトに合わせて決めるので「やらないこと」にかかる）は下書きのまま
- 実装中に足した観点
  - スキーマとマイグレーションのずれで `just check` が落ちる（`apps/api/test/integration/migrations.test.ts`）
  - DB を要素 db（`apps/api/src/db/`）に移し、HTTP層から DB の接続に行けた穴を層の lint で塞いだ（ADR-0029）
  - 存在しない行を外部キーで参照できない、NULL を許す列と既定値、comments.id の型、一覧の並びの索引で並べ替えを省けること、`/healthz` の 503 と応答に原因を出さないこと、設定の検証
- 気づいたが手を付けなかった観点
  - `apps/api/src/adapters/node.ts` の配線を通るテストはない（T-0007 の E2E で守る想定）
  - 一覧の並び以外の索引5つは、消してもテストが落ちない
  - SQL やスナップショットを手で書き換えたことは、ずれの検出で捕まえられない（必要になるまで待つ）
  - `just dev` の起動は手で確かめただけ
- 判断したこと
  - `/healthz` は失敗時に 503 `{"status":"unavailable"}` を返し、原因は出さない。`/api` の外に置き、OpenAPI には載せない
  - 設計書の `DESC` は PostgreSQL の意味とし、降順の索引に `NULLS FIRST` を明記する（data-model.md の「一覧クエリの方針」）
  - id は `GENERATED ALWAYS`。`article_tags.tag_id` は ON DELETE NO ACTION（タグは消さない）
  - 設定は `DATABASE_URL` と `PORT` だけ。IdP の設定は認証のチケットで足す。空の `PORT=` は起動を失敗させる
- 適合の食い違い（人が判断する）
  - docs/architecture/deployment.md「local / ci」は「web の開発サーバーも `just dev` から起動する」。justfile の `dev` は api だけ（web はまだない。T-0006 で、Compose の起動とマイグレーションを流してから web と api を並列に起動する形にする。T-0006 のメモに書いた）
  - docs/concepts/operations.md「実装までの決定事項」は IdP の設定も含めるとしている。`apps/api/src/shared/config.ts` は `DATABASE_URL` と `PORT` だけ
- 見ていない範囲
  - `apps/api/drizzle/meta/` のスナップショット（生成物）と pnpm-lock.yaml
