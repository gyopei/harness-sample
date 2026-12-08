---
id: T-0006
title: apps/web の骨組みを作り、ブロックの依存の向きと dangerouslySetInnerHTML を lint で検査する
type: harness
status: doing
refs: [QS-03]
---

# T-0006 apps/web の骨組みを作り、ブロックの依存の向きと dangerouslySetInnerHTML を lint で検査する

## なぜやるか

web のブロックの依存の向きと XSS の入り口の禁止を、最初の画面が入る前から機械で守るため。ブロックの定義は [web の構造](../docs/architecture/web.md#ブロック)、XSS は [XSS 対策](../docs/concepts/xss.md)。

## やること

- `apps/web` を作る（Vite、React、TanStack Router（ルートはコードで定義）、TanStack Query、QueryClient）
- 取り込んだ `styles.css`、npm から取り込むフォントとアイコン、`default-avatar.svg` を自前で配信する（[ADR-0012](../docs/adr/0012-no-external-resources.md)）
- Vite の proxy で `/api` を api に転送する
- web の開発サーバーを `just` から起動できるようにし、README のローカルでの動かし方に足す。設計書の `pnpm dev` の記述（[デプロイ](../docs/architecture/deployment.md)）を、just のコマンドに合わせる（[ADR-0022](../docs/adr/0022-just-as-single-entrypoint.md)）
- eslint-plugin-boundaries でブロックの依存を図の矢印だけにし、`dangerouslySetInnerHTML` を禁じる
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 画面の中身（T-0019 以降）
- api/client（T-0018）
- CSP のヘッダー（配信の設定として infra で扱う）

## 完了条件

- [ ] （検査）`dangerouslySetInnerHTML` を書くと `just lint` が落ち、消すと通る
- [ ] （検査）components から api/client を import すると `just lint` が落ち、消すと通る
- [ ] （レビュー）開発サーバーで、外部のオリジンへのリクエストが1つもない

## メモ

前提: T-0001

web の開発サーバーは、別の名前のコマンドを作らず、`just dev` に足す。`just dev` は、Compose の起動（`just up`）とマイグレーションを流してから、web と api をホストで並列に起動するコマンドにする（[ADR-0009](../docs/adr/0009-local-environment.md) のとおり、アプリはホストで動かす）。api だけ、web だけを起動するコマンドは、必要になるまで作らない。T-0004 の作業者のレビュー（2026-12-07）から。
