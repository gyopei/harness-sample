# AGENTS.md

## このリポジトリ

RealWorld（Conduit）を題材にした、ハーネスエンジニアリングのサンプル。設計書、仕様、テスト、コードを1つのリポジトリで持つ（[README](README.md)）。

## 完了条件

- `just check` が通ること。通るまで完了と報告しない。

## コマンド

- 必ず `just` から実行する。一覧は `just --list`。
- prettier、eslint、tsc、vitest を直接叩かない。足りないコマンドは justfile に足す。

## 作業の流れ

1. 方針と変更箇所を `docs/plans/<YYYY-MM-DD>-<名前>.md` に書く（小さな修正は省略可）
2. 失敗するテストを先に書く
3. 実装して `just check` を通す
4. Plan に結果と残課題を追記する

仕様（OpenAPI）、テスト、設計書は同じ変更で直す。コミットの書き方などは [作業の約束](CONTRIBUTING.md)。

## 地図

- 設計書の地図と書き方の約束: [docs/README.md](docs/README.md)。全体像は [概要](docs/overview.md)
- 設計判断の理由: [docs/adr/](docs/adr/README.md)
- API 契約の正本: [packages/api-contract/openapi.yml](packages/api-contract/openapi.yml)
- 取り込んだテストと資料（まだ移していないもの）: [spec/realworld/](spec/realworld/UPSTREAM.md)
- 進行中の計画: [docs/plans/](docs/plans/)

## 禁止

- テストの削除や skip で `just check` を通すこと
- `just check` を通さずに完了報告すること
- Plan なしで `spec/realworld/` を書き換えること
