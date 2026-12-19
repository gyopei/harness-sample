# ADR-0036 道具の版を mise.toml の1か所で宣言し、ローカルと CI でそろえる

- 状態: Accepted
- 日付: 2026-12-19

## 背景

ローカルと CI で道具の版が違うと、同じコードで片方だけ `just check` が落ちる。npm の依存は `pnpm-lock.yaml`、pnpm は `package.json` の `packageManager` でそろっていた。一方、次のものはずれていた。

- Node.js: `.node-version` はメジャーの版（`26`）だけで、CI はその時点の最新の 26.x を入れていた。E2E の api のコンテナは `node:26.14.0-alpine` で、手元の 26.15.0 と違っていた
- just: 版の指定がなく、CI はその時点の最新を入れていた

これから入れる品質ゲートの道具（gitleaks、zizmor、actionlint など）は npm 以外の単体のバイナリで、版を書く場所がなかった。

## 決定

- Node.js、just、npm の依存でない道具の版を、リポジトリのルートの `mise.toml` に patch の版まで書く。`mise lock` で `mise.lock` を作り、プラットフォームごとのダウンロード先とチェックサムを残す。`mise install` はロックと違うチェックサムの取得を止める。
- 人もエージェントも、mise で入れた道具を使う。CI は `jdx/mise-action` で同じ `mise.toml` と `mise.lock` から入れる。
- `just check` の最初に、動いている Node.js と just の版、E2E の api のコンテナの Node.js の版を `mise.toml` と比べ、違えば落とす。compose.yaml の版は宣言から生成しない。`docker compose` を just なしでも動かせるようにしておくため。
- Compose のイメージはタグで指定し、ダイジェストでは固定しない。ダイジェストを上げる道具（bot）がなく、使うのはローカルと E2E だけのため。
- 版は手で上げる。`mise upgrade --bump` で `mise.toml` と `mise.lock` を上げ、compose.yaml の api のイメージのタグを合わせる。Renovate や Dependabot は入れない。

## 検討した案

- **言語ごとのファイル**: `.node-version` を patch の版まで固定し、just の版は CI の workflow に書く。足す道具はない。しかし just の版を書く場所がローカルと CI で1つにならず、npm 以外の道具を書く場所もない。
- **aqua**: CLI の道具はチェックサムを確かめて入れられる。しかし Node.js は別の仕組みが要り、版を書く場所が2つになる。
- **Dev Container か Nix**: OS のライブラリまで含めて、環境ごと固定できる。しかし固定したいのは道具の版だけで、そこまでの固定は要らない。

## 影響

- 版の宣言とロック（[mise.toml](../../mise.toml)、[mise.lock](../../mise.lock)）、版の検査（[justfile](../../justfile) の `versions`）、CI（[check.yml](../../.github/workflows/check.yml)）。
- 必要なものと手順（[README](../../README.md#ローカルでの動かし方)）、道具を足すときの約束（[AGENTS.md](../../AGENTS.md#コマンド)）、リポジトリ上の配置（[概要](../overview.md#全体構成)）。
