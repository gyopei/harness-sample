# ADR-0040 整形は編集のたびの hook をやめ、`just check` の前に `just fmt` で流す

- 状態: Accepted
- 日付: 2026-12-22
- [ADR-0022](0022-just-as-single-entrypoint.md) の「エージェントがファイルを編集したら、hooks で自動で走らせる」を変える

## 背景

ADR-0022 では、エージェントがファイルを編集するたびに、Claude Code の hook で `just fmt` を流すことにした。使ってみて、次のことが分かった。

- hook は編集の道具（Edit と Write）でだけ動き、コマンド（Bash）でファイルを書き換えたときは動かない。最近の書き換えは3分の2ほどがコマンドなので、hook があっても整形の漏れは残る。
- `just fmt` はリポジトリ全体を整形するので、1回の編集ごとに約7秒かかる。Claude Code の `/doctor` は、編集ごとに動く hook の目安を2秒以内としている。

整形の漏れは、`just check` に入っている `just lint` が止める。

## 決定

- 編集のたびに整形する hook をやめる。
- エージェントは、`just check` の前に `just fmt` を流す。レビューの指摘を直したあとも同じ。
- ADR-0022 のほかの決定（整形のコマンドは `just fmt`、`just check` は書き換えをしない）は変えない。

## 検討した案

- **hook で、編集したファイルだけを整形する**: 1回の時間は短くなる。しかしコマンドでの書き換えでは動かないので、`just check` の前に `just fmt` を流す手順は残る。
- **`just check` の中で整形する**: 流し忘れがなくなる。しかし `just check` は CI でも使う書き換えをしない検査で、整形の崩れを CI で止められなくなる。

## 影響

- 編集後の整形の hook を消した（[.claude/settings.json](../../.claude/settings.json)）。
- 整形を流す時点（[AGENTS.md](../../AGENTS.md#作業の流れ)）。
