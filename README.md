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
| `packages/harness/` | `just check` の検査のうち、テストを付けて TypeScript で書くもの | `just --list` |
| `spec/realworld/` | RealWorld から取り込んだものの出どころとライセンス | [取り込み元の記録](spec/realworld/UPSTREAM.md) |
| `CONTRIBUTING.md` | 作業の約束（コミット、PR） | [CONTRIBUTING.md](CONTRIBUTING.md) |
| `AGENTS.md` | AI エージェントの入口（地図） | [AGENTS.md](AGENTS.md) |
| `tickets/` | チケット。本来は外部のタスク管理ツールで管理するもので、サンプルとして見せるために置いている | [チケットの README](tickets/README.md) |
| `justfile` | コマンドの入口。`just check` が完了条件 | `just --list` |

## ローカルでの動かし方

必要なもの: [mise](https://mise.jdx.dev/)、pnpm、Docker（Compose を含む）。Node.js、[just](https://github.com/casey/just)、検査の道具は、`mise.toml` に書いた版を mise が入れる。シェルで mise を有効にしておく（[mise activate](https://mise.jdx.dev/cli/activate.html)）。

```sh
mise trust     # このリポジトリの mise.toml を信頼する（初回だけ）
mise install   # mise.toml に書いた版の道具を入れる
just install   # 依存と、E2E で使う Chromium を入れる
just up        # PostgreSQL と模擬の IdP（mock-oauth2-server）を Compose で起動する
just migrate   # DB にマイグレーションを流す
just seed      # 動かして確かめるためのデータ（ユーザー3人、記事12件）を入れる。入れ済みの記事は飛ばす
just dev       # Compose の起動とマイグレーションのあと、web と api の開発サーバーを起動する（web は http://localhost:5173）
just check     # 完了条件（整形、lint、型、秘密の漏えい、ワークフロー、テスト、E2E）
just down      # 止める
```

- `just check` は、最初に `mise.toml` に書いた道具と、E2E の api のコンテナの Node.js の版が `mise.toml` と同じかを確かめ、違えば落ちる。
- 道具の版を上げるときは、`mise upgrade --bump` で `mise.toml` と `mise.lock` を上げ、compose.yaml の api のイメージのタグを合わせる（[ADR-0036](docs/adr/0036-pin-tool-versions-with-mise.md)）。
- Compose を起動せずに `just check` を流すと、DB を使うテストが `just up` を促すメッセージで落ちる。
- PostgreSQL は `localhost:5432`、mock-oauth2-server は `localhost:8080` で待ち受ける。テスト、`just migrate`、`just dev` の接続先は `DATABASE_URL` で変えられる。api の待ち受けのポートは `PORT` で変えられる。web の開発サーバーは `/api` へのリクエストを api に転送する。
- シードのユーザーとしてログインするには、模擬の IdP のログイン画面のユーザー名に `seed-alice`、`seed-bob`、`seed-carol` のどれかを入れる。E2E はシードに頼らず、使うデータをテストの中で作る。
- E2E（`just e2e`）は、web をビルドし、Compose の `full` プロファイルで api と、ビルドした web を配信するコンテナを起動し直してから流す。web のコンテナは `localhost:4173` で待ち受ける。
- スキーマを変えたら、`just gen-migration` で SQL のマイグレーションを作り、読んでからコミットする（[マイグレーション](docs/architecture/data-model.md#マイグレーション)）。
