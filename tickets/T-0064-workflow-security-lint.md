---
id: T-0064
title: GitHub Actions のワークフローの安全を検査する
type: harness
status: done
refs: []
---

# T-0064 GitHub Actions のワークフローの安全を検査する

## なぜやるか

T-0060 で、ワークフローが AWS のデプロイ用のロールを引き受けるようになる。そこから先は、ワークフローのファイルが守りの境界になる。公開のリポジトリなので、PR の値を `run:` にそのまま埋め込む書き方や、広すぎる `permissions` は、外から悪用される。方向性は T-0062。

## やること

- ワークフローを検査する道具を選び、`just check` に入れる。候補: zizmor（注入、権限、action の固定、危険なトリガー）、actionlint（書き方の誤り）
- 今の `.github/workflows/check.yml` の指摘を直すか、理由を書いて除く
- オンラインの照会が要る検査（GitHub に問い合わせるもの）は外す。外のデータに照らすので、`just check` の基準（T-0062）を満たさない
- すべての action を、タグではなくコミットの SHA で指し、版をコメントに残す。`actions/*` も含める
- actionlint は、PATH に shellcheck があれば `run:` の中も調べる。ローカルと CI で結果をそろえるため、shellcheck も `mise.toml` で版を固定する
- 検査する対象と、オンラインの照会を外したために見ない範囲を、[テストと品質ゲート](../docs/concepts/testing.md) に書く

## やらないこと

- デプロイのワークフロー（T-0060）
- 固定した SHA を新しい版に上げる仕組み（Dependabot の version updates など）。別のチケットにする

## 完了条件

- [x] （検査）ワークフローの `run:` に `${{ github.event.pull_request.title }}` を埋め込むと `just check` が落ち、`env:` を通す形に直すと通る
- [x] （検査）ワークフローから `permissions` を外すと `just check` が落ち、戻すと通る
- [x] （検査）action をタグで指すと `just check` が落ち、SHA に戻すと通る

## メモ

前提: T-0062

T-0060 の前に入れる。

SHA での固定と shellcheck の固定は、着手前に足した（作業者、2026-12-20）。出どころ: [GitHub の Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions#using-third-party-actions)、[OpenSSF Scorecard の Pinned-Dependencies](https://github.com/ossf/scorecard/blob/main/docs/checks.md#pinned-dependencies)

### AI レビュー

- 判断したこと: actionlint と zizmor を併用する。actionlint は `permissions` の書き忘れとタグで指した action を見つけない。zizmor は `--offline` で流し、設定ファイルは置かない（1.33.1 の既定で、すべての action を SHA で指させる）。候補の比較は [ADR-0038](../docs/adr/0038-workflow-security-with-zizmor-and-actionlint.md)
- 判断したこと: `check.yml` の SHA は、`git ls-remote` で引いた、それまでのメジャーのタグと同じコミットにした。動く版は変わらない
- 実装中に足した観点: checkout に `persist-credentials: false` を足した（zizmor の artipacked）。`just versions` を、`mise.toml` の `[tools]` のすべての版を比べる形にまとめた
- 気づいたが手を付けなかった観点: 検査の設定（zizmor の設定ファイル、`--min-severity`、`--persona`、justfile の `lint` の行）を弱める変更は、機械では止めない。差分を人が見る。T-0063 と同じ扱い
- 気づいたが手を付けなかった観点: 固定した SHA を新しい版に上げる仕組みはない。チケットはまだ起こしていない
- 見ていない範囲: 固定した SHA がその action のリポジトリのコミットか、既知の脆弱性のある版か（オンラインの監査を外したため）。auditor の persona だけで出る指摘（名前のないワークフロー、`concurrency` の書き忘れ）。`mise.lock` のチェックサムが上流と合うか
