# ADR-0009 ローカルとCIの環境を Docker Compose で揃える

- 状態: Accepted
- 日付: 2026-12-01

## 背景

新しい開発者が1コマンドで起動できること（QS-01）と、CIでAPIテストとE2Eを、ビルド済みの web と api を組み合わせた形で流すこと（[テストと品質ゲート](../concepts/testing.md)）を両立したい。

## 決定

- `compose.yaml` に PostgreSQL と、模擬の OIDC サーバー（mock-oauth2-server。[ADR-0014](0014-authentication-with-cognito.md)）を定義する。開発中は web と api をホストで `pnpm dev` で動かす（再読み込みが速いため）。
- Compose の `full` プロファイルで、api のコンテナと、ビルド済みの web を配信するコンテナも起動できるようにする。CI はこのプロファイルでE2Eを流す。APIテスト（Vitest）は PostgreSQL と mock-oauth2-server を起動して流す（ログインのコールバックの契約テストに、模擬の IdP が要るため）。
- シードデータは api のスクリプトで投入する（[テストと品質ゲート](../concepts/testing.md)）。

## 検討した案

- 全部をコンテナで動かす: 開発中の再読み込みが遅くなる。
- Dev Container: エディタに依存する。必要になったら追加する。
- ローカルの PostgreSQL をそのまま使う: バージョンが人によってずれる。

## 影響

- local と ci は Docker Compose で動かす（[デプロイ](../architecture/deployment.md#local--ci)）。
