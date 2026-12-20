# ADR-0038 GitHub Actions のワークフローは zizmor と actionlint で検査し、`just check` で止める

- 状態: Accepted
- 日付: 2026-12-20

## 背景

T-0060 で、ワークフローが AWS のデプロイ用のロールを引き受けるようになる。そこから先は、ワークフローのファイルが守りの境界になる。リポジトリは公開なので、PR のタイトルのような外から入る値を `run:` にそのまま埋め込むと、PR を出した人がコマンドを流せる。`permissions` を書き忘れると、ジョブはリポジトリの既定の権限で動く。タグで指した action は、上流がタグを付け替えると中身が変わる。

`just check` に入れる検査は、次の基準を満たすものにしている（T-0062）。

1. 変更したリポジトリの中身だけで結果が決まる。日々変わる外のデータに照らさない
2. ローカルでも CI でも同じに流れる
3. リポジトリに宣言的に書ける。GitHub の画面の設定に頼らない
4. その作業の中で、AI が直せる

ブランチの保護はないので、CI だけで回す検査はマージを止めない。止められるのは `just check` だけになる。

## 決定

- zizmor と actionlint を `mise.toml` で入れ、`just lint` で流す。どちらかが見つけたら `just check` が落ちる。
- 受け持ちを分ける。actionlint は、構文や式の誤り、`run:` の中のシェル（shellcheck）、`run:` への値の埋め込みを見る。zizmor は、`run:` への値の埋め込み、`permissions` の書き忘れ、タグで指した action、checkout の認証情報の残し方などの安全の観点を見る。入れた時点で確かめたところ、`permissions` を消しても、action をタグで指しても、actionlint は通った。
- zizmor は `--offline` で流す。GitHub に問い合わせる監査（impostor-commit、known-vulnerable-actions、ref-confusion、stale-action-refs）は、外のデータに照らすので基準の1つ目を満たさない。既定では、GitHub のトークンの環境変数があるとオンラインになり、CI の中では結果が変わるので、明示して止める。
- zizmor の設定ファイルは置かず、既定（regular の persona）で流す。1.33.1 の既定は、`actions/*` を含むすべての action を SHA で指さないと落とす。auditor の persona だけで出る指摘（名前のないワークフロー、`concurrency` の書き忘れ）は、安全の境界にかからないので見ない。
- すべての action をコミットの SHA で指し、版をコメントに残す（`# v7.0.1`）。GitHub の [Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions#using-third-party-actions) と、OpenSSF Scorecard の [Pinned-Dependencies](https://github.com/ossf/scorecard/blob/main/docs/checks.md#pinned-dependencies) が勧める形。
- shellcheck も `mise.toml` で版を固定する。actionlint は、PATH に shellcheck があるときだけ `run:` の中を調べ、ないと黙って飛ばす。固定しないと、ローカルと CI で結果が変わり、基準の2つ目を満たさない。`just versions` が `mise.toml` の `[tools]` のすべての版を比べるので、shellcheck がないか版が違えば、そこで落ちる。

入れた時点の指摘は、`check.yml` の4件だった。タグで指した action が3件と、checkout が認証情報を残す設定が1件。どれも直し、除いたものはない。SHA は `git ls-remote` で引いた、それまでのメジャーのタグと同じコミットにしたので、動く版は変わっていない。

## 検討した案

- **actionlint だけ**: `permissions` の書き忘れと、タグで指した action を見つけない。この2つは、T-0064 の完了条件に入れている。
- **zizmor だけ**: 構文や式の誤りと、`run:` の中のシェルの誤りは、actionlint の受け持ちになる。T-0060 で、デプロイのワークフローに長いシェルが入る。
- **poutine**: パイプラインの設定の誤りを調べる道具で、GitHub Actions のほかに GitLab CI などにも対応する。`analyze_local` でトークンなしに流せる。しかし既定では、24時間に1回、版の確認を外に送る。見るものが zizmor と重なり、両方入れても見つけるものが増える根拠がない。
- **octoscan**: GitHub Actions のワークフローを調べる道具で、ローカルで流せる。見るものが zizmor と重なる。ライセンスは GPL-3.0。
- **OpenSSF Scorecard の CLI**: GitHub の API に認証して問い合わせ、リモートのリポジトリを調べる。ブランチの保護など GitHub の画面の設定も見る。基準の1つ目と3つ目を満たさない。ワークフローを見る検査（Dangerous-Workflow、Token-Permissions、Pinned-Dependencies）は、zizmor でオフラインに見られる。
- **CodeQL の GitHub Actions の解析**: CodeQL の CLI の利用条件は、OSI が認めたライセンスで公開したコードと、GitHub Advanced Security の契約のある場合に限られる。このリポジトリには LICENSE のファイルがない。SAST として CodeQL を使うかは T-0067 で決める。
- **zizmor のオンラインの監査を、ローカルでだけ流す**: 同じ変更でも、ローカルと CI で結果が変わる。基準の1つ目と2つ目を満たさない。

## 影響

- 道具の版（[mise.toml](../../mise.toml)、[mise.lock](../../mise.lock)）、検査と版の確かめ（[justfile](../../justfile) の `lint` と `versions`）、ワークフローの action の固定（[check.yml](../../.github/workflows/check.yml)）。
- 検査の対象と、オンラインの監査を外したために見ない範囲（[テストと品質ゲート](../concepts/testing.md)）。
