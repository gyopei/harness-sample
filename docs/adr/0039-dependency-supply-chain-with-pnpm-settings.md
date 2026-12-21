# ADR-0039 依存のサプライチェーンは pnpm の設定で守り、弱められていないかを `just check` で確かめる

- 状態: Accepted
- 日付: 2026-12-21

## 背景

api の依存に悪意のある処理が入ると、DB のデータを外へ持ち出される（[R-10](../risks.md#リスク)）。npm では、メンテナーのアカウントを乗っ取って悪意のある版を出す事故が続いている。2026 年春には、axios の版が乗っ取りで出され、依存に足したパッケージの `postinstall` が遠隔操作のマルウェアを入れた（[Lessons from the Spring 2026 OSS Incidents](https://dev.to/trknhr/lessons-from-the-spring-2026-oss-incidents-hardening-npm-pnpm-and-github-actions-against-1jnp)）。AI は存在しないパッケージ名を書くことがあり、その名前で公開された悪意のあるパッケージを入れてしまう手口（slopsquatting）もある。

外の推奨は、次の守りを重ねる形にそろっている（[pnpm の Mitigating supply chain attacks](https://pnpm.io/supply-chain-security)、[OpenSSF の npm のベストプラクティス](https://github.com/ossf/package-manager-best-practices/blob/main/published/npm.md)）。どれも単独では足りない。

1. lockfile をコミットし、CI では lockfile を書き換えずにインストールする
2. 依存のインストールのスクリプトを、決めたものだけ流す
3. 公開から日の浅い版を入れない
4. 出どころの証明（provenance、trusted publisher）が弱くなった版を入れない

1 は `just install` の `--frozen-lockfile` で、2 は pnpm 12 の既定の `strictDepBuilds` と `pnpm-workspace.yaml` の `allowBuilds` で、すでに守っていた。3 は pnpm 12 の既定の `minimumReleaseAge`（1440 分）が効いていたが、ファイルには書いていなかった。4 は入っていなかった。

pnpm の既定は版によって変わる。pnpm 11 で、`minimumReleaseAge` と `blockExoticSubdeps` の既定が変わった（[pnpm 11 のリリースノート](https://pnpm.io/blog/releases/11.0)）。既定に頼ると、`packageManager` の版を上げただけで守りが変わり、その変化は差分に出ない。

`just check` に入れる検査の基準は、[ADR-0038](0038-workflow-security-with-zizmor-and-actionlint.md) の背景に書いた4つ（リポジトリの中身だけで結果が決まる、ローカルと CI で同じに流れる、リポジトリに宣言的に書ける、AI が直せる）にそろえる。

## 決定

- 守りは pnpm の設定として `pnpm-workspace.yaml` に書く。既定と同じ値も書き、pnpm の版を上げても守りが変わらないようにする。

  | 設定 | 値 | 止めるもの |
  |---|---|---|
  | `minimumReleaseAge` | 10080（1週間） | 公開から1週間たっていない版 |
  | `trustPolicy` | `no-downgrade` | 出どころの証明が前の版より弱い版 |
  | `blockExoticSubdeps` | `true` | 推移的な依存のうち、git や tarball の URL から入るもの |
  | `trustLockfile` | `false` | lockfile に入った項目への、上の3つの検査の省略 |
  | `strictDepBuilds` | `true` | `allowBuilds` で決めていない依存のインストールのスクリプト |

- 守りをかけるのは pnpm で、インストールのときにかかる。`trustLockfile: false` のもとでは、`--frozen-lockfile` でも、lockfile のすべての項目に `minimumReleaseAge`、`trustPolicy`、`blockExoticSubdeps` をかけ直す。入れた時点で、`minimumReleaseAge` を一時的に10年にすると、`pnpm install --frozen-lockfile` が `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` で落ちることを確かめた。CI は毎回 `just install` を流すので、エージェントが書き換えた lockfile も CI で検査を受ける。
- `minimumReleaseAge` を1週間にする。乗っ取りで出た版は、多くが数時間から数日で取り下げられる。外の記事が勧める期間は2日から7日で、pnpm の文書は1週間の例を出している。このリポジトリには依存を自動で上げる仕組みがなく、上げるのは手作業でまれなので、待つ期間を長くしても作業はほとんど増えない。`minimumReleaseAge` を明示すると、`minimumReleaseAgeStrict` の既定が true になり、範囲の中に1週間たった版がないときは、新しすぎる版に落とさずインストールが失敗する。
- `trustPolicy` で止まった版は、`trustPolicyExclude` に版まで指定して足し、1件ごとに理由を書く。入れた時点で止まったのは `chokidar@4.0.3`（remark-cli 経由）の1件だった。4.0.1 まであった provenance が 4.0.2 と 4.0.3 になく、どちらも同じメンテナーが 2024-12 に出した版で、5.0.0 からは trusted publisher で出ている。乗っ取りではないと判断して除いた。
- `just supply-chain` が `pnpm-workspace.yaml` を YAML として読み、上の表の値と型まで比べて、弱ければ落ちる。`minimumReleaseAge` は 1440 分を下限にする。`minimumReleaseAgeStrict` と `dangerouslyAllowAllBuilds` は、書くなら守る側の値（true と false）だけを許す。真偽値の設定に文字列（`"false"` など）を書いても通さない。`just check` から呼ぶ。
- 比べる処理は、`justfile` の中ではなく TypeScript のスクリプトに書き、テストを付ける。大文字や引用符の書き方ですり抜けないことを、テストで守るため。
- `just supply-chain` は、エージェントが設定と検査を一緒に書き換えれば通る。それでも入れるのは、黙って緩めるには2か所を変える必要があり、落ちたときのメッセージでエージェントが作業を止めるため。`trustPolicyExclude`、`minimumReleaseAgeExclude`、`trustPolicyIgnoreAfter` に足して緩めることは見ない。`pnpm-workspace.yaml` だけを読むので、ほかのファイル（`.npmrc` など）や環境変数で上書きした値も見ない。
- 足した依存が意図したパッケージかは、機械では判断しない。slopsquatting のパッケージは実在するのでインストールは通り、判断には外のデータが要る。PR の差分を人が見る。

## 検討した案

- **既定に頼り、書かない**: 弱めるには行を足すしかないので、弱めたことは差分に出る。しかし pnpm の版を上げて既定が変わったときは、差分に出ない。
- **`minimumReleaseAge` を 1440（既定）か 4320（3日）にする**: 依存を上げる頻度が低く、待つ期間を延ばしても困らないので、長いほうを選んだ。急ぎの修正版を入れるときは、`minimumReleaseAgeExclude` に理由を書いて足す。
- **`trustPolicy` を入れない**: pnpm の文書の推奨に入っている。乗っ取ったアカウントから出した版は、CI の trusted publisher を通らないので、出どころの証明が弱くなりやすい。入れた時点で止まったのは1件で、除く手間は小さい。
- **`trustPolicyIgnoreAfter` で古い版をまとめて外す**: 止まった版を1件ずつ確かめずに通す。版まで指定した `trustPolicyExclude` にした。
- **`ignoreScripts: true`**: 自分たちのスクリプトも止まる。`allowBuilds` で依存ごとに決める今の形で、依存のスクリプトは止まっている。
- **`namedRegistries`**: パッケージを別のレジストリに差し替えられないようにする設定。レジストリは npmjs だけで、非公開のパッケージもない。
- **ライセンスの検査**（`pnpm licenses list` など）: 配布物がなく、守らなければならないライセンスの条件もまだない。条件ができたときに入れる。
- **既知の脆弱性の検査**（`pnpm audit`、Dependabot alerts など）: 外の実務ではほとんど入っている検査で、入れていないことが外とのいちばん大きな差になる。外の脆弱性のデータベースに照らすので、同じ変更でも日によって結果が変わり、基準の1つ目を満たさない。CI だけで流しても、ブランチの保護がないのでマージは止まらない。
- **`npm audit signatures`**: レジストリに問い合わせて署名を確かめるので、基準の1つ目を満たさない。出どころの証明は `trustPolicy` で見ている。

## 影響

- 依存の守りの設定（[pnpm-workspace.yaml](../../pnpm-workspace.yaml)）と、それを確かめる検査（[supply-chain.ts](../../packages/harness/src/supply-chain.ts) とそのテスト、[justfile](../../justfile) の `supply-chain`）。
- 守っている設定と、見ない範囲（[テストと品質ゲート](../concepts/testing.md)）。
