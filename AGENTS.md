# AGENTS.md

## このリポジトリ

RealWorld（Conduit）を題材にした、ハーネスエンジニアリングのサンプル。設計書、仕様、テスト、コードを1つのリポジトリで持つ（[README](README.md)）。

## 完了条件

- `just check` が通ること。通るまで完了と報告しない。

## コマンド

- 必ず `just` から実行する。一覧は `just --list`。
- prettier、eslint、tsc、vitest を直接叩かない。足りないコマンドは justfile に足す。

## チケット

- 作業はチケットから取る。チケットは `tickets/` にある（本来は外部のタスク管理ツール）。書式と状態の約束は [tickets/README.md](tickets/README.md)。
- `doing` のチケットは常に1つだけ。

## 作業の流れ

1. チケットを1つ `doing` にする
2. 完了条件を確かめるテストを先に書き、落ちることを確かめる
3. 実装して `just check` を通す
4. 完了条件の「（検査）」をすべて満たしたら `review` にする。実装中に足した観点と、気づいたが手を付けなかった観点をチケットのメモに書く（[完了条件は下限](tickets/README.md#完了条件は下限)）。`done` にするのは人

- チケットにない作業を見つけたら、手を付けずに `proposed` のチケットとして起こす。
- 完了の定義とコミットの書き方は [作業の約束](CONTRIBUTING.md)。

## 地図

- 設計書の地図と書き方の約束: [docs/README.md](docs/README.md)。全体像は [概要](docs/overview.md)
- 設計判断の理由: [docs/adr/](docs/adr/README.md)
- API 契約の正本: [packages/api-contract/openapi.yml](packages/api-contract/openapi.yml)
- 取り込んだテストと資料（まだ移していないもの）: [spec/realworld/](spec/realworld/UPSTREAM.md)

## 禁止

- テストの削除や skip で `just check` を通すこと
- `just check` を通さずに完了報告すること
- チケットの完了条件を書き換えること
- チケットなしで `spec/realworld/` を書き換えること
