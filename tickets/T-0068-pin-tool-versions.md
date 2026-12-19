---
id: T-0068
title: ローカルと CI の道具の版を、リポジトリの1か所の宣言でそろえる
type: harness
status: proposed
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
