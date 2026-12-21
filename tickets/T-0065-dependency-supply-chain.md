---
id: T-0065
title: 依存のサプライチェーンを守る
type: harness
status: doing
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

- [ ] （検査）`pnpm-workspace.yaml` の `minimumReleaseAge` を 1440 分より短くするか消すと `just check` が落ち、戻すと通る
- [ ] （検査）ほかに対象にした設定についても、弱めると `just check` が落ち、戻すと通る
- [ ] （レビュー）入れなかった候補と、その理由が設計書にある

## メモ

前提: T-0062

出どころ: [pnpm の供給網の攻撃への備え](https://pnpm.io/supply-chain-security)、[pnpm 11 のリリースノート](https://pnpm.io/blog/releases/11.0)（`minimumReleaseAge` の既定が 1440 分になった）、[pnpm の依存の解決の設定](https://pnpm.io/settings/dependency-resolution)（既定は `minimumReleaseAge` が 1440、`blockExoticSubdeps` が true、`trustPolicy` が off。`strictDepBuilds` は [ビルドの設定](https://pnpm.io/settings/build) で true）

`minimumReleaseAge` を明示すると、`minimumReleaseAgeStrict` の既定が false から true に変わる（既定の 1440 は、後方互換のために strict でない）。明示するときは、この振る舞いの違いを確かめる
