# ADR-0022 コマンドの入口を just にし、完了条件を `just check` にそろえる

- 状態: Accepted
- 日付: 2026-12-02
- 一部を [ADR-0040](0040-format-before-check-instead-of-hook.md) で変更: 「エージェントがファイルを編集したら、hooks で自動で走らせる」。整形は `just check` の前に `just fmt` で流す
- [ADR-0003](0003-monorepo.md) の「タスクの実行は pnpm のスクリプトで行う」を変える

## 背景

[ADR-0003](0003-monorepo.md) では、タスクの実行を pnpm のスクリプトで行うと決めた。一方、本PJは人と AI エージェントが同じ手順で作業し、変更の正しさを機械で確かめることを目指している（[ADR-0013](0013-harness-and-docs-in-one-repo.md)）。
pnpm のスクリプトはパッケージごとに散らばる。ルートの `package.json` に集めると、JSON の1行に複数のコマンドを詰めることになり、説明も書けない。その結果、エージェントは prettier や vitest を直接、まちまちの引数で叩きやすくなる。また「どのコマンドが通れば完了か」が1つに決まらない。

## 決定

- 人も、エージェントも、CI も、コマンドはリポジトリのルートの `justfile` から実行する。一覧は `just --list` で出す。
- 完了条件は `just check` とする。`check` には書き換えをしない検査だけをまとめる。ローカルと CI で同じコマンドを使う。
- 整形は `just fmt` で行う。エージェントがファイルを編集したら、hooks で自動で走らせる。
- 依存の管理と workspace は、これまでどおり pnpm で行う。各パッケージの中の処理（`typecheck` など）は pnpm のスクリプトに書いてよい。ただし、呼び出しは justfile から行う。
- 検査を足すときは、`just check` に入れる。`check` に入らないルールは、強制されないものとして扱う。

## 検討した案

- **pnpm のスクリプトだけにする（ADR-0003 のまま）**: 道具は増えない。しかし入口がパッケージごとに散らばり、説明も書けない。完了条件を1つに決めにくい。
- **Makefile**: どこにでも入っている。しかしタスクランナーとして使うには `.PHONY` やタブの癖があり、引数も渡しにくい。

## 影響

- コマンドの定義（[justfile](../../justfile)）、エージェントの入口（[AGENTS.md](../../AGENTS.md)）、CI（[check.yml](../../.github/workflows/check.yml)）、編集後の整形（[.claude/settings.json](../../.claude/settings.json)）。
- 全体構成のタスクの実行の記述（[概要](../overview.md#全体構成)）。
- 完了条件（[作業の約束](../../CONTRIBUTING.md#正しさの確かめ方)、[テストと品質ゲート](../concepts/testing.md)）。
