set shell := ["bash", "-cu"]

# 一覧を表示
default:
    @just --list

# 依存と、E2E で使う Chromium を入れる（lockfile は書き換えない）。CI では Chromium が要る OS のパッケージも入れる
install:
    pnpm install --frozen-lockfile
    pnpm --filter @conduit/web exec playwright install {{ if env("CI", "") != "" { "--with-deps" } else { "" } }} chromium

# ローカル環境（PostgreSQL と模擬の IdP）を起動し、使えるようになるまで待つ
up:
    docker compose up -d --wait

# ローカル環境を止める（データは残す）。E2E の api と web のコンテナも止める
down:
    docker compose --profile full down

# ローカルの DB の接続先。環境変数 DATABASE_URL で差し替えられる。既定は compose.yaml の PostgreSQL
database_url := env("DATABASE_URL", "postgres://conduit:conduit@localhost:5432/conduit")

# api の待ち受けのポート。環境変数 PORT で差し替えられる
api_port := env("PORT", "3000")

# Compose を起動してマイグレーションを流し、web と api の開発サーバーを並べて起動する。どちらもファイルを変えると反映する。片方が止まると両方止める
dev: up migrate
    #!/usr/bin/env bash
    set -euo pipefail
    trap 'kill 0' EXIT
    DATABASE_URL={{quote(database_url)}} PORT={{quote(api_port)}} APP_ORIGIN=http://localhost:5173 OIDC_ISSUER=http://localhost:8080/default OIDC_CLIENT_ID=conduit OIDC_CLIENT_SECRET=conduit node --watch apps/api/src/adapters/node.ts &
    API_ORIGIN=http://localhost:{{api_port}} pnpm --filter @conduit/web exec vite &
    wait -n

# DB にマイグレーションを流す（流し済みのものは飛ばす）
migrate:
    DATABASE_URL={{quote(database_url)}} node apps/api/src/adapters/node-migrate.ts

# DB に、動かして確かめるためのシードデータを入れる（入れ済みの記事は飛ばす）。先に just migrate を流しておく
seed:
    DATABASE_URL={{quote(database_url)}} node apps/api/seed/node-seed.ts

# スキーマ（apps/api/src/db/schema.ts）から SQL のマイグレーションを生成する（apps/api/drizzle に足す）。生成した SQL は読んでからコミットする
gen-migration *args:
    cd apps/api && pnpm exec drizzle-kit generate {{args}}

# OpenAPI から、api の Zod のスキーマと web の fetch の関数を生成する（packages/api-contract/src/generated と apps/web/src/api/client/generated を書き換える）
gen:
    node packages/api-contract/scripts/generate.ts

# 整形する（ファイルを書き換える）
fmt:
    pnpm exec prettier --write . --log-level warn
    pnpm exec eslint --fix .

# 静的検査（書き換えない）: 整形、lint、Markdown のリンク、型、秘密の漏えい
lint:
    pnpm exec prettier --check . --log-level warn
    pnpm exec eslint .
    pnpm exec remark . --quiet --frail --no-stdout
    pnpm -r --if-present typecheck
    betterleaks fs . --config .betterleaks.toml --ignore-file .betterleaksignore --no-allow-signatures --validate=false --analyze=false --redact --no-banner

# テスト（引数で絞り込み可: just test openapi）
test *args:
    pnpm exec vitest run {{args}}

# E2E（引数で絞り込み可: just e2e health）。web をビルドし、Compose の full プロファイルで api と web のコンテナを起動し直してから流す
e2e *args: migrate
    pnpm --filter @conduit/web exec vite build
    docker compose --profile full up -d --wait --force-recreate api web
    pnpm --filter @conduit/web exec playwright test {{args}}

# 道具の版が mise.toml の宣言と同じかを確かめる（Node、just、Betterleaks、E2E の api のコンテナの Node）
versions:
    #!/usr/bin/env bash
    set -euo pipefail
    node_version=$(mise config get -f mise.toml tools.node)
    just_version=$(mise config get -f mise.toml tools.just)
    betterleaks_version=$(mise config get -f mise.toml tools.betterleaks)
    if [ "$(node --version)" != "v$node_version" ]; then
      echo "Node の版が mise.toml の宣言（$node_version）と違う: $(node --version)。mise install で入れ、mise の PATH の Node を使う" >&2
      exit 1
    fi
    if [ "$({{just_executable()}} --version)" != "just $just_version" ]; then
      echo "just の版が mise.toml の宣言（$just_version）と違う: $({{just_executable()}} --version)。mise install で入れ、mise の PATH の just を使う" >&2
      exit 1
    fi
    if [ "$(betterleaks -V)" != "$betterleaks_version" ]; then
      echo "Betterleaks の版が mise.toml の宣言（$betterleaks_version）と違う: $(betterleaks -V)。mise install で入れ、mise の PATH の Betterleaks を使う" >&2
      exit 1
    fi
    if ! grep -qF "image: node:$node_version-alpine" compose.yaml; then
      echo "compose.yaml の api のイメージの Node の版を、mise.toml の宣言（$node_version）に合わせる" >&2
      exit 1
    fi

# 完了条件。これが通れば終わり（DB を使うテストがあるので、先に just up で起動しておく）
check: versions lint test e2e
