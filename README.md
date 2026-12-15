# harness-sample

ハーネスエンジニアリングのサンプルPJです。
ハーネスエンジニアリングや AI 駆動の開発で踏まえておくとよい点を、設計書と実際のコードの両方で示します。

ハーネスエンジニアリングの資料は、方針の解説やスターターキットが多く、動くシステムに組み込んだ例は多くありません。また、ハーネスが整った OSS は、設計書を持たないことがよくあります。一方で実際の現場には、コードを読まない関係者もいます。このリポジトリは、そういう現場で設計書、仕様、テスト、コードを1つのリポジトリでどう管理するかの例を目指しています（[ADR-0013](docs/adr/0013-harness-and-docs-in-one-repo.md)）。

題材は [RealWorld（Conduit）](https://github.com/realworld-apps/realworld)。Medium風のブログSNSで、構成は SPA＋API＋DB＋AWS です。

## リポジトリの構成

| 場所 | 中身 | 入口 |
|---|---|---|
| `docs/` | 設計書と ADR | [設計書の README](docs/README.md)。最初に読むのは [概要](docs/overview.md) |
| `packages/api-contract/` | API契約の正本（OpenAPI） | [openapi.yml](packages/api-contract/openapi.yml) |
| `spec/realworld/` | RealWorld から取り込んだもののうち、まだ移していないもの（テスト、画面の素材、参考資料） | [取り込み元の記録](spec/realworld/UPSTREAM.md) |
| `CONTRIBUTING.md` | 作業の約束（コミット、PR） | [CONTRIBUTING.md](CONTRIBUTING.md) |
| `AGENTS.md` | AI エージェントの入口（地図） | [AGENTS.md](AGENTS.md) |
| `tickets/` | チケット。本来は外部のタスク管理ツールで管理するもので、サンプルとして見せるために置いている | [チケットの README](tickets/README.md) |
| `justfile` | コマンドの入口。`just check` が完了条件 | `just --list` |

## ローカルでの動かし方

必要なもの: Node.js（版は `.node-version`）、pnpm、[just](https://github.com/casey/just)、Docker（Compose を含む）。

```sh
just install   # 依存と、E2E で使う Chromium を入れる
just up        # PostgreSQL と模擬の IdP（mock-oauth2-server）を Compose で起動する
just migrate   # DB にマイグレーションを流す
just seed      # 動かして確かめるためのデータ（ユーザー3人、記事12件）を入れる。入れ済みの記事は飛ばす
just dev       # Compose の起動とマイグレーションのあと、web と api の開発サーバーを起動する（web は http://localhost:5173）
just check     # 完了条件（整形、lint、型、テスト、E2E）
just down      # 止める
```

- Compose を起動せずに `just check` を流すと、DB を使うテストが `just up` を促すメッセージで落ちる。
- PostgreSQL は `localhost:5432`、mock-oauth2-server は `localhost:8080` で待ち受ける。テスト、`just migrate`、`just dev` の接続先は `DATABASE_URL` で変えられる。api の待ち受けのポートは `PORT` で変えられる。web の開発サーバーは `/api` へのリクエストを api に転送する。
- シードのユーザーとしてログインするには、模擬の IdP のログイン画面のユーザー名に `seed-alice`、`seed-bob`、`seed-carol` のどれかを入れる。E2E はシードに頼らず、使うデータをテストの中で作る。
- E2E（`just e2e`）は、web をビルドし、Compose の `full` プロファイルで api と、ビルドした web を配信するコンテナを起動し直してから流す。web のコンテナは `localhost:4173` で待ち受ける。
- スキーマを変えたら、`just gen-migration` で SQL のマイグレーションを作り、読んでからコミットする（[マイグレーション](docs/architecture/data-model.md#マイグレーション)）。

## 状態

2026-12-08 時点: 基本設計（ドラフト）。ハーネス（`just check`: 整形、lint（api の層の依存の向き、web のブロックの依存の向きと `dangerouslySetInnerHTML` の禁止を含む）、型、OpenAPI を読み込めるかのテスト、DB を使うテスト）と、api の骨組み（DB のスキーマとマイグレーション、`GET /healthz`）、web の骨組み（画面の中身はない）、web と api と DB を通した E2E がある。`just check` の前に `just up` で Compose を起動しておく。アプリの機能の実装はまだない。ADRの状態は [ADR の索引](docs/adr/README.md) を参照。
