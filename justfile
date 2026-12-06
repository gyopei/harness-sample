set shell := ["bash", "-cu"]

# 一覧を表示
default:
    @just --list

# 依存を入れる（lockfile は書き換えない）
install:
    pnpm install --frozen-lockfile

# ローカル環境（PostgreSQL と模擬の IdP）を起動し、使えるようになるまで待つ
up:
    docker compose up -d --wait

# ローカル環境を止める（データは残す）
down:
    docker compose down

# ローカルの DB の接続先。環境変数 DATABASE_URL で差し替えられる。既定は compose.yaml の PostgreSQL
database_url := env("DATABASE_URL", "postgres://conduit:conduit@localhost:5432/conduit")

# api の開発サーバー（Node.js のアダプター）を起動する。ファイルを変えると再起動する（先に just up と just migrate）
dev:
    DATABASE_URL={{quote(database_url)}} node --watch apps/api/src/adapters/node.ts

# DB にマイグレーションを流す（流し済みのものは飛ばす）
migrate:
    DATABASE_URL={{quote(database_url)}} node apps/api/src/adapters/node-migrate.ts

# スキーマ（apps/api/src/shared/db/schema.ts）から SQL のマイグレーションを生成する（apps/api/drizzle に足す）。生成した SQL は読んでからコミットする
gen-migration *args:
    cd apps/api && pnpm exec drizzle-kit generate {{args}}

# OpenAPI から型と Zod のスキーマを生成する（packages/api-contract/src/generated を書き換える）
gen:
    node packages/api-contract/scripts/generate.ts

# 整形する（ファイルを書き換える）
fmt:
    pnpm exec prettier --write . --log-level warn
    pnpm exec eslint --fix .

# 静的検査（書き換えない）: 整形、lint、Markdown のリンク、型
lint:
    pnpm exec prettier --check . --log-level warn
    pnpm exec eslint .
    pnpm exec remark . --quiet --frail --no-stdout
    pnpm -r --if-present typecheck

# テスト（引数で絞り込み可: just test openapi）
test *args:
    pnpm exec vitest run {{args}}

# 完了条件。これが通れば終わり（DB を使うテストがあるので、先に just up で起動しておく）
check: lint test
