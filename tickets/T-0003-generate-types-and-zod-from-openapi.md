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

### 2026-12-04T05:08:53.526Z

- エージェント: a2954ebbbeefab167
- セッション: 6c33717d-11cf-4119-be0d-b4a8c343f2d5
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/6c33717d-11cf-4119-be0d-b4a8c343f2d5/subagents/agent-a2954ebbbeefab167.jsonl`

```markdown
モード: implementation
チケット: T-0003

### 指摘

1. [セキュリティ] 生成した Zod のスキーマが、OpenAPI にないキーを検証のあとの値に残す（`.catchall(z.unknown())`）。OpenAPI の既定（ほかのキーを許す）に合わせるだけなら、Zod の `z.object` の既定（ほかのキーを捨てる）でも足ります。今の設定では、検証を通した値をそのまま更新に使うと、OpenAPI にないフィールドまで書き換えられる余地が生まれます（マスアサインメント）。使う側はこのチケットの範囲外ですが、この性質は生成の設定（ADR-0025 の決定）で決まります。
   - 根拠: packages/api-contract/src/generated/openapi.ts:11（`UpdateUser = z.object({...}).partial().catchall(z.unknown())`）、:87（`PUT /user` の body）、:23 と :175（`UpdateArticle`）。packages/api-contract/scripts/generate.ts:38（`--openapi-additional-properties-default`）。docs/adr/0025-typed-openapi-for-generation.md:22。docs/concepts/errors.md「入力検証」
   - 失敗シナリオ: api が `EndpointByMethod.put["/user"].parameters.body.parse(req.body)` の結果の `user` を、そのまま ORM の `update().set(...)` に渡す。`PUT /api/user` に `{"user":{"username":"x","email":"attacker@example.com","id":1}}` を送る。検証は通り、`email` と `id` も値に残るので、IdP から写すはずの `email`（UpdateUser の説明では変えられない）が書き換わる。`z.object` の既定なら、`email` と `id` は検証の段で捨てられる

### 質問

- 生成されたパラメーターのスキーマは、query、path ともに `z.strictObject` で、OpenAPI にないクエリのキーを拒みます（openapi.ts:54 の `/auth/callback`、:131 と :142 の記事一覧）。ADR-0025 の22行目では「ほかのキーを許す」としていますが、これは object のスキーマだけの話で、パラメーターには当てはまらない、という理解でよいですか。使う側のチケットでこのスキーマをそのまま使うと、たとえば IdP がコールバックに `iss`（RFC 9207）や `session_state` を付けたときにログインが失敗します。また `/api/articles?_=123` のような、キャッシュを避けるためのクエリでも検証が落ちます。そうした振る舞いを意図していますか
- 生成物の型のファイルは `openapi.types.d.ts` で、tsconfig.base.json の `skipLibCheck: true` によって型の検査から外れます。`openapi.ts` も先頭が `// @ts-nocheck` です。生成の道具の版を上げて、型のファイルに解決できない名前が出ても、`just check` で拾えるのは test/generated.test.ts の `expectTypeOf` で確かめている `PUT /articles/{slug}` と `PUT` のキーだけです。ほかのエンドポイントは、気づかないまま `any` になります。版を上げるときに契約テストで確かめる（ADR-0019）ので足りる、という判断でよいですか

### 適合の食い違い（人が判断する）

- チケット「やること」の「`packages/api-contract` に、`paths` の型と Zod のスキーマを生成する」、docs/adr/0019-generated-types-and-hand-written-client.md「決定」の「OpenAPI の `paths` の型から、パスとメソッドに対する引数と応答の型を決める」、docs/architecture/web.md:57 の「OpenAPI の `paths` の型から、パスとメソッドに対して決める」 / 生成物には `paths` という型がなく、代わりに `EndpointByMethod` を出す（docs/adr/0025-typed-openapi-for-generation.md:21、packages/api-contract/test/generated.test.ts の `EndpointByMethod["put"]["/articles/{slug}"]`）。web.md:57 は書き換えられていない

テストの質について（指摘なし）: チェックポイント（3789d7a）からのテストの差分を確かめました。2番目のテストは、`maxLength` の変更からパス名の変更に変わり、生成物のどのファイルも変わることを求める形になったので、強くなっています。3番目の、文字列が含まれるかだけを見ていたテストは、パッケージの名前で import して `safeParse` で振る舞いを見るテストと、`expectTypeOf` で型を見るテストに置き換わりました。`expectTypeOf` は、tsconfig の include に test が入っているので、`pnpm -r typecheck` で検査されます。消したテストや、緩めたアサーションはありません。チェックポイントで質問した、生成物を整形と lint の対象から外すかどうかは、.prettierignore と eslint.config.js で外す形で解決しています。

### 読んだ範囲

- tickets/T-0003-generate-types-and-zod-from-openapi.md（チェックポイントのレビューの記録を含む）、`git diff $(git merge-base main HEAD)`（生成物と pnpm-lock.yaml 以外の全体）、`git diff 3789d7a -- packages/api-contract/test`、`git status`
- packages/api-contract/scripts/generate.ts、test/generated.test.ts、package.json、tsconfig.json、src/generated/openapi.ts（先頭の60行、`max(`、`parameters:`、`strictObject` の箇所）、src/generated/openapi.types.d.ts（先頭の30行）、openapi.yml（`/auth/callback`、670-700行）
- justfile、tsconfig.base.json、package.json（ルート）、vitest.config.ts、pnpm-workspace.yaml、.prettierignore、eslint.config.js の差分
- docs/adr/0025、docs/adr/0019、docs/adr/README.md の差分、docs/concepts/errors.md、docs/overview.md（関係する行）、docs/architecture/api.md:76、docs/architecture/web.md の「実装までの決定事項」。ADR-0018 は grep で関係する行だけ見た
- 読んでいないもの: pnpm-lock.yaml の差分の中身、openapi.types.d.ts の全体、typed-openapi 本体、docs/concepts/auth.md と xss.md の全体、docs/risks.md の全体（grep だけ）。テストと `just check` は実行していない
```
