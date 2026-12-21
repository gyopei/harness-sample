---
id: T-0065
title: 依存のサプライチェーンを守る
type: harness
status: done
refs: []
---

# T-0065 依存のサプライチェーンを守る

## なぜやるか

api の依存に悪意のある処理が入ると、DB のデータを外へ持ち出される（[R-10](../docs/risks.md#リスク)）。AI は存在しないパッケージ名を書くことがあり、その名前で公開された悪意のあるパッケージを入れてしまう手口がある。今は pnpm 12 の既定（公開から1日たっていない版を入れない `minimumReleaseAge`、許していない依存のインストールのスクリプトを止める `strictDepBuilds`）に頼っている。`allowBuilds` は `pnpm-workspace.yaml` に書いてあるが、`minimumReleaseAge` は書いていないので、弱めたり外したりしても差分に出ず、検査も落ちない。方向性は T-0062。

## やること

- 依存の守りの設定を `pnpm-workspace.yaml` に明示し、弱められていないかを `just check` で確かめる。対象を決める。候補: `minimumReleaseAge`、`strictDepBuilds`、`blockExoticSubdeps`、`trustPolicy`
- 依存のライセンスの検査を入れるかを決める
- 決めたことを [テストと品質ゲート](../docs/concepts/testing.md) に書く

## やらないこと

- Dependabot alerts などの GitHub の設定（リポジトリに書けないため）
- 既知の脆弱性の検査。外の脆弱性のデータベースに照らすので、`just check` の基準（T-0062）を満たさない。`just check` と CI で流す検査を分ける運用は、今はしない
- 足した依存が意図した正しいパッケージかを、機械で判断すること。slopsquatting のパッケージは実在するのでインストールは通り、判断には外のデータが要る。PR の差分を人が見る。人の確かめ方を仕組みにするかは、見逃しが起きてから決める

## 完了条件

- [x] （検査）`pnpm-workspace.yaml` の `minimumReleaseAge` を 1440 分より短くするか消すと `just check` が落ち、戻すと通る
- [x] （検査）ほかに対象にした設定についても、弱めると `just check` が落ち、戻すと通る
- [x] （レビュー）入れなかった候補と、その理由が設計書にある

## メモ

前提: T-0062

出どころ: [pnpm の供給網の攻撃への備え](https://pnpm.io/supply-chain-security)、[pnpm 11 のリリースノート](https://pnpm.io/blog/releases/11.0)（`minimumReleaseAge` の既定が 1440 分になった）、[pnpm の依存の解決の設定](https://pnpm.io/settings/dependency-resolution)（既定は `minimumReleaseAge` が 1440、`blockExoticSubdeps` が true、`trustPolicy` が off。`strictDepBuilds` は [ビルドの設定](https://pnpm.io/settings/build) で true）

`minimumReleaseAge` を明示すると、`minimumReleaseAgeStrict` の既定が false から true に変わる（既定の 1440 は、後方互換のために strict でない）。明示するときは、この振る舞いの違いを確かめる

### AI レビュー

- 判断したこと: 設定を明示する理由は、pnpm の版を上げて既定が変わっても守りが変わらないようにするため。既定を弱めるには行を足すしかないので、弱めたこと自体は差分に出る。候補の比較は [ADR-0039](../docs/adr/0039-dependency-supply-chain-with-pnpm-settings.md)
- 判断したこと: `minimumReleaseAge` は 10080（1週間）にした。検査の下限は完了条件どおり 1440。`trustPolicy: no-downgrade` を入れ、止まった `chokidar@4.0.3` は版を指定して除いた
- 判断したこと: 入れなかった候補と理由は ADR-0039 に書き、`docs/concepts/testing.md` には今のルールだけを書いた（作業者、2026-12-21）
- 実装中に足した観点: `trustLockfile: false`、`minimumReleaseAgeStrict`、`dangerouslyAllowAllBuilds` も検査の対象にした。検査は `justfile` ではなく `packages/harness/` の TypeScript で書き、テストを付けた（作業者、2026-12-21）
- 気づいたが手を付けなかった観点: `trustPolicyExclude`、`minimumReleaseAgeExclude`、`trustPolicyIgnoreAfter` に足して緩めることは、機械では止めない。差分を人が見る
- 気づいたが手を付けなかった観点: `just versions` のロジックも `justfile` から切り出す候補。チケットはまだ起こしていない
- 見ていない範囲: pnpm が `pnpm-workspace.yaml` を読むときの YAML の解釈と、検査の `yaml` が同じか。`.npmrc` や環境変数で上書きした値。CI の上で守りがかかるか（ローカルで同じ `pnpm install --frozen-lockfile` を使って確かめた）
