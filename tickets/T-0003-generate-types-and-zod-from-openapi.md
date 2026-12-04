---
id: T-0003
title: OpenAPI から型と Zod のスキーマを生成し、生成物のずれを検査する
type: harness
status: doing
refs: []
---

# T-0003 OpenAPI から型と Zod のスキーマを生成し、生成物のずれを検査する

## なぜやるか

API の型と入力検証のスキーマは OpenAPI から生成し、手で書かない（[ADR-0018](../docs/adr/0018-contract-first-openapi.md)、[ADR-0019](../docs/adr/0019-generated-types-and-hand-written-client.md)）。生成し忘れたまま main に入らないようにする。

## やること

- 生成の道具を選ぶ（[エラー処理と入力検証](../docs/concepts/errors.md#実装までの決定事項)）
- `packages/api-contract` に、`paths` の型と Zod のスキーマを生成する。生成のコマンドを `just` に足す
- 生成物が OpenAPI と合っていなければ `just check` で落とす
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 生成したスキーマを api と web で使うこと（使う側のチケットで行う）
- OpenAPI の中身の変更

## 完了条件

- [ ] （検査）`openapi.yml` を変えて生成し直さないと `just check` が落ち、生成し直すと通る
- [ ] （レビュー）道具を選んだ理由が、設計書か ADR に書いてある

## メモ

## AI レビューの記録

### 2026-12-04T05:04:54.831Z

- エージェント: a50465e512b561eb2
- セッション: 6c33717d-11cf-4119-be0d-b4a8c343f2d5
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/6c33717d-11cf-4119-be0d-b4a8c343f2d5/subagents/agent-a50465e512b561eb2.jsonl`

```markdown
モード: checkpoint
チケット: T-0003

### 指摘

1. [テストの質] 「paths の型と Zod のスキーマがある」ことを確かめるテストが、文字列が含まれるかしか見ていない。型も Zod のスキーマも実際には作らない生成器が通ってしまう
   - 根拠: packages/api-contract/test/generated.test.ts:60-65（`toContain('"/articles/{slug}"')` と `toMatch(/from "zod"/)` だけ）。チケットの「やること」の「`paths` の型と Zod のスキーマを生成する」、ADR-0019 の「決定」（`paths` の型から引数と応答の型を決める）
   - 失敗シナリオ: 生成器が `import { z } from "zod"; export const spec = <openapi.yml を JSON にしたもの>;` だけを書き出す → `"/articles/{slug}"` も `from "zod"` も含まれ、3つのテストがすべて通る。それでも `paths` の型も検証用のスキーマもない。この内容ずれの完了条件は（検査）になっていないが、テストはこの点を確かめているように読める

2. [テストの質] ずれを見つけられるかのテスト（2番目）は、`NewArticle.title` の `maxLength` を変えるだけ。この変更は Zod の側にしか出ない（`paths` の型には `maxLength` が出ない）ので、型の側が `openapi.yml` に追いついているかは確かめていない
   - 根拠: packages/api-contract/test/generated.test.ts:45-58、packages/api-contract/openapi.yml:615
   - 失敗シナリオ: 型のファイルが `generate()` の `input` を無視する（たとえば固定のパスの openapi.yml から作る、または一度だけ生成して残した静的なファイルを書き出す）。Zod の側だけが `input` から生成される → 2番目のテストは Zod の側の差分で通る。パスや応答を変えても型が変わらない状態を見逃す

3. [テストの質] 生成物が型の検査やモジュールの解決を通るかを、どのテストも確かめていない。今の `tsconfig.json` は `src` と `test` だけを含み、`package.json` の依存に `zod` がない
   - 根拠: packages/api-contract/tsconfig.json（`"include": ["src", "test"]`）、packages/api-contract/package.json（devDependencies は `yaml` だけ）、generated.test.ts は生成物を import せず、文字列として読むだけ
   - 失敗シナリオ: 生成物を `src` の外（たとえば `packages/api-contract/generated/`）に置き、`zod` を依存に足さない。または生成物の TS に型のエラーがある → `just check` は通る。使う側のチケットで import した時点で初めて壊れていると分かる

### 通ってしまう誤った実装（checkpoint のみ）

- 指摘1: openapi.yml を JSON にして書き出し、先頭に `import { z } from "zod"` を置くだけの生成器。3つのテストがすべて通る
- 指摘2: 型のファイルは `input` を無視して固定の openapi.yml から作り、Zod のファイルだけ `input` から作る生成器。3つのテストがすべて通る
- 指摘3: `zod` を依存に入れない、または型のエラーがある生成物を、`tsconfig` の include の外に置く実装。3つのテストがすべて通る
- 型を `generatedDir` の外（たとえば `src/types.ts`）に別の手順で出す実装。テストが比べるのは `generatedDir` の直下だけなので、型のずれは検査されない（generated.test.ts:26-32、42）
- `just gen` が `generate()` を呼ばない、または別の出力先・別のオプションで生成する実装。テストは `generate()` を直接呼ぶだけで、`just gen` の中身は確かめない。ずれたときにテストのメッセージどおり `just gen` を流しても直らない場合がある

### 質問

- 生成物は prettier と eslint の対象になりますか。`.prettierignore` と eslint.config.js の ignores に生成物の置き場所はありません。生成物が prettier の書式に合わなければ `just lint` が落ちます。`just fmt` で整形すると、1番目のテスト（`generate()` の出力そのものとの完全一致）が落ちます。生成器の中で整形するのか、検査の対象から外すのかで、テストの期待も変わります
- `generatedDir` に手で書いたファイル（たとえば `index.ts` での再 export）を置く予定はありますか。1番目のテストはディレクトリの中身すべてを完全一致で比べるので、置くとテストが落ちます

### 適合の食い違い（人が判断する）

- なし（checkpoint の時点では、設計書との照合の対象になる実装がない）

### 読んだ範囲

- tickets/T-0003-generate-types-and-zod-from-openapi.md、`git show --stat 3789d7a`、`git diff $(git merge-base main HEAD) --stat`、`git status`
- packages/api-contract/test/generated.test.ts、packages/api-contract/test/openapi.test.ts の冒頭、packages/api-contract/package.json、packages/api-contract/tsconfig.json、packages/api-contract/openapi.yml（paths の一覧と 600-640 行目）
- justfile、vitest.config.ts、.prettierignore、eslint.config.js の ignores
- docs/concepts/errors.md の「実装までの決定事項」、docs/adr/0019-generated-types-and-hand-written-client.md
- 読んでいないもの: ADR-0018、docs/README.md の「書き方の約束」、docs/overview.md の「全体構成」。scripts/generate.ts はまだ存在しない（checkpoint の時点のため）
```
