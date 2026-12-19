---
id: T-0068
title: ローカルと CI の道具の版を、リポジトリの1か所の宣言でそろえる
type: harness
status: doing
refs: [QS-01]
---

# T-0068 ローカルと CI の道具の版を、リポジトリの1か所の宣言でそろえる

## なぜやるか

ローカルと CI で道具の版が違うと、同じコードで片方だけ `just check` が落ちる（作業者、2026-12-19）。今は次のものがずれうる。

- Node.js: `.node-version` はメジャーの版（`26`）だけで、CI はその時点の最新の 26.x を入れる。E2E の api のコンテナは `node:26.14.0-alpine` で、3か所で版が違いうる
- just: 版の指定がない。CI は `extractions/setup-just` がその時点の最新を入れる
- Compose のイメージ: タグで指定していて、ダイジェストでは固定していない

pnpm（`packageManager`）と npm の依存（`pnpm-lock.yaml`）は、ローカルと CI で同じ版になる。

T-0063〜T-0067 の道具の候補（gitleaks、zizmor、actionlint、Semgrep）は npm 以外の単体のバイナリで、今の仕組みでは版を書く場所がない。それらが入る前に、版を宣言する場所を決める。

## やること

- 版を宣言する仕組みを選ぶ。候補:
  - 言語ごとのファイル（`.node-version` を patch の版まで固定し、`setup-just` に版を渡す）。足すものはないが、npm 以外の道具を書く場所がない
  - mise（`mise.toml` に Node.js、just、npm 以外の道具を書き、`mise.lock` に版とチェックサムを残す。CI は `jdx/mise-action` で同じファイルを読む）
  - aqua（CLI の道具を `aqua.yaml` で宣言し、チェックサムを検証する。Node.js は別に要る）
  - Dev Container か Nix（環境ごと固定する。重い）
- Node.js の版を、ローカル、CI、E2E のコンテナで1つにそろえる
- just の版を固定する
- Compose のイメージをダイジェストで固定するかを決める
- 版を上げる手順を決める。手で上げるか、`.github/dependabot.yml` か Renovate の設定をリポジトリに置くか
- README の「必要なもの」と手順を直す

## やらないこと

- GitHub Actions の action の固定（T-0064）
- ランナーの OS の固定

## 完了条件

- [ ] （検査）宣言と違う版の Node.js で `just check` を流すと落ち、そろえると通る
- [ ] （検査）CI が、ローカルと同じ宣言から Node.js と just の版を決めている
- [ ] （レビュー）README の手順で、まっさらな環境に宣言どおりの版が入る

## メモ

前提なし。T-0063〜T-0067 より先に入れると、それらの道具の版も同じ宣言に書ける。T-0027（README の手順を CI で再現する）とも関わる。

出どころ: [mise の lockfile](https://mise.jdx.dev/dev-tools/mise-lock.html)、[mise の aqua のバックエンド](https://mise.jdx.dev/dev-tools/backends/aqua.html)、[aqua のチェックサムの検証](https://aquaproj.github.io/docs/reference/security/checksum/)

### AI レビュー

- 判断: 版の宣言に mise を選んだ。Compose のイメージはダイジェストで固定せず、版は手で上げる。理由は [ADR-0036](../docs/adr/0036-pin-tool-versions-with-mise.md)
- 判断: 版の検査（justfile の `versions`）は、宣言を `mise config get -f mise.toml` で読む。`mise current` は `MISE_NODE_VERSION` や `mise.local.toml` の上書きを返し、上書きした版で検査を通っていた（9446bcb）
- 手を付けなかった: mise 自身の版は固定していない。CI は、公開から24時間たった最新の mise を入れる（mise-action の既定）。mise の版で入れる道具は変わらないが、ロックの形式が変わると CI だけ落ちうる
- 手を付けなかった: compose.yaml の検査は、ファイルのどこかに `image: node:<宣言の版>-alpine` があれば通る。node のイメージを使うのは api だけなので、今は起きない
- 手を付けなかった: CI で `setup-node` の pnpm のストアのキャッシュがなくなった。時間が延びたら足す
- 範囲外: 版を上げる bot（Renovate か Dependabot）を入れるか。T-0065 と範囲が近い。起票はしていない
- 食い違い: [テストと品質ゲート](../docs/concepts/testing.md) の冒頭の表は `just check` の検査を並べているが、版の検査（justfile の `versions`）がない
- 見ていない範囲: linux-x64 のほかのプラットフォームでの `mise install`。CI でロックのチェックサムが合わないときに落ちること（CI は `mise install --locked` で入れている。手元では、壊したチェックサムで `mise install` が落ちることを確かめた）
