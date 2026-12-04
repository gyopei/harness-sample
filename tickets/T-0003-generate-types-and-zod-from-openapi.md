---
id: T-0003
title: OpenAPI から型と Zod のスキーマを生成し、生成物のずれを検査する
type: harness
status: review
refs: []
---

# T-0003 OpenAPI から型と Zod のスキーマを生成し、生成物のずれを検査する

## なぜやるか

API の型と入力検証のスキーマは OpenAPI から生成し、手で書かない（[ADR-0018](../docs/adr/0018-contract-first-openapi.md)、[ADR-0019](../docs/adr/0019-generated-types-and-hand-written-client.md)）。生成し忘れたまま main に入らないようにする。

## やること

- 生成の道具を選ぶ（[エラー処理と入力検証](../docs/concepts/errors.md#実装までの決定事項)）
- `packages/api-contract` に、Zod のスキーマを生成する。型は Zod のスキーマから `z.infer` で取り出す（[ADR-0025](../docs/adr/0025-orval-for-zod-and-fetch-client.md)）。生成のコマンドを `just` に足す
- 生成物が OpenAPI と合っていなければ `just check` で落とす
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 生成したスキーマを api と web で使うこと（使う側のチケットで行う）
- OpenAPI の中身の変更

## 完了条件

- [ ] （検査）`openapi.yml` を変えて生成し直さないと `just check` が落ち、生成し直すと通る
- [ ] （レビュー）道具を選んだ理由が、設計書か ADR に書いてある

## メモ

### 完了条件の確かめ方

- 1つ目は `packages/api-contract/test/generated.test.ts` で確かめる。今の `openapi.yml` から一時的なディレクトリに生成し、コミットした生成物と完全に一致することを見る。`openapi.yml` の項目の名前を変えて生成すると、型と Zod のどちらのファイルも変わることも確かめる
- 手でも確かめた。`openapi.yml` の操作の `description` を変えると `just check` がこのテストで落ち、`just gen` で生成し直すと通った。`summary` だけを変えたときは、生成物に出ないので落ちない
- 2つ目（道具を選んだ理由）は [ADR-0025](../docs/adr/0025-orval-for-zod-and-fetch-client.md) に書いた

### 判断したこと

- 道具は Orval 8.51.0 にした（版は固定）。経緯は次のとおり。どれも人の判断
  - はじめは typed-openapi 4.1.0 で1つにそろえ、それを選ぶ ADR を `Proposed` で書いた。メンテが作者1人で 2026-09 から止まっていることを人が懸念した
  - 型を openapi-typescript（`paths` の型）、Zod を Orval の2つに分けた
  - Orval は web の fetch のクライアントも生成できるので、`paths` の型のために道具を増やさないことにした。openapi-typescript を外し、Orval の1つにした。fetch のクライアントの生成は、web の api/client を作るときに、生成物が使用に耐えるかを確かめてから入れる
  - ADR-0019 の「生成するのは型と Zod だけ」「web の呼び出しは手で書く」を変えるので、ADR-0025 を書き、ADR-0019 を置き換えた
  - typed-openapi を選ぶ ADR は、採用もせず PR にも出していないので、人の判断で消し、ADR-0025 の「検討した案」にまとめた。番号はそのあとの ADR に詰めた。AI レビューの記録の中の「ADR-0025」は typed-openapi を選ぶ ADR、「ADR-0026」は今の ADR-0025 のことで、詰める前の番号
- ADR-0025 は `Accepted` にした。道具を分けることは PJオーナーが会話で決めたため。本文はまだ人が読んでいない（下の「人に判断してほしいこと」）
- 生成物は `packages/api-contract/src/generated/`（`zod.ts`）に置いてコミットする。パッケージの `exports` は `./zod`。型は Zod のスキーマから `z.infer` で取り出す。整形と lint の対象からは外し、道具の出力のまま置く。整形して置くと、ずれの検査で比べる相手も整形しなければならないため。型の検査の対象には入る
- 生成は `scripts/generate.ts` の `generate()` にまとめ、`just gen` もテストも同じ関数を呼ぶ。生成し直す前に出力先を消し、OpenAPI から消えたものが残らないようにした。Orval は設定ファイルを使わず、コマンドの引数で渡す
- `zod` は api-contract の `dependencies` に、生成の道具は `devDependencies` に入れた
- Orval の経由で esbuild が入り、pnpm 12 がインストールのスクリプトを止めてエラーで終わった。esbuild のバイナリはプラットフォームごとのパッケージから入るので、スクリプトは流さないと `pnpm-workspace.yaml` の `allowBuilds` に書いた
- `packages/api-contract/tsconfig.json` を `apps/api` にそろえ、`.ts` の拡張子での import と `scripts` の型の検査を通るようにした
- 設計書の「実装までの決定事項」（[エラー処理と入力検証](../docs/concepts/errors.md#実装までの決定事項)）から、生成の道具の項目を消した。生成したスキーマで検証することは、本文の「入力検証」にある。[概要](../docs/overview.md#技術の選定) の表と品質目標の方針、[web の構造](../docs/architecture/web.md#実装までの決定事項) の ADR への参照を、ADR-0025 に直した

### 実装中に足した観点

- 生成したスキーマで、OpenAPI の制約（`maxLength`、必須）どおりに検証できることを、パッケージの名前で import して確かめた
- OpenAPI にないキー（`PUT /user` の本文の `email`、`id`）が、検証を通った値に残らないことを確かめた（実装のレビューの指摘 1）
- Zod のスキーマから、本文と応答の型を `z.infer` で取り出せることを、`expectTypeOf` で確かめた（`just lint` の型の検査で見る）
- `pnpm audit`: 道具を替えたあとは、critical は出ない。moderate の3件（minimatch、glob）は remark の依存で、main にもとからある。typed-openapi のときは、その依存（oxfmt → tinypool）で critical が2件出ていた

### 気づいたが手を付けなかったこと

- クエリの `offset` と `limit` のスキーマは `zod.int()` で、文字列を数に変えない（`zod.ts` の `GetArticlesQueryParams`、`GetArticlesFeedQueryParams`）。HTTP のクエリの値は文字列なので、そのまま使うと `?limit=20` が検証で落ちる。Orval の設定（`coerce`）で生成の段で変えるか、使う側（T-0013）で変換を挟むかは決めていない。再レビューのあとに出た論点なので、直さずに人に渡す
- T-0018 のチケットと ADR-0020 の本文が、ADR-0019 にリンクしている。人が書いたチケットと、Accepted の ADR の本文なので、触っていない。ADR-0019 の状態の行から ADR-0025 へたどれる

### AI レビュー

- チェックポイントのコミット: 3789d7a
- 再レビュー: 1回した。道具を2つに分けたあと（記録の 2026-12-04T05:45:23.848Z）。そのあと Orval の1つにそろえた変更（openapi-typescript を外す、ADR-0025 の書き直し）は、再レビューを使い切っていたので、AI レビューを通していない

#### チェックポイントのレビュー（記録の 2026-12-04T05:04:54.831Z）への対応

- 指摘 1（文字列が含まれるかしか見ていない）: 直した。生成物をパッケージの名前で import し、`safeParse` で振る舞いを、`expectTypeOf` で型を確かめるテストに置き換えた。実装の前のテストなので、再現するテストは書いていない
- 指摘 2（`maxLength` の変更は Zod の側にしか出ない）: 直した。変更を項目の名前（`tagList`）にし、生成物のどのファイルも変わることを求める形にした。パスの名前にしなかったのは、Orval の Zod は operationId で名前を付け、パスを出さないため
- 指摘 3（生成物の型の検査とモジュールの解決を確かめていない）: 直した。`zod` を依存に入れ、生成物を `src` の下に置き、パッケージの名前で import するテストを足した。道具を替えたあとの生成物は普通の TS なので、型の検査も通る
- 「通ってしまう誤った実装」の型を `generatedDir` の外に出す実装: パッケージの `exports` を生成物に向け、テストはパッケージの名前で読む形にした
- 「通ってしまう誤った実装」の `just gen` が `generate()` を呼ばない実装: テストは足していない。`just gen` は `scripts/generate.ts` を流すだけで、その入口が `generate()` を呼ぶ。上の「完了条件の確かめ方」の手の確認で、`just gen` で直ることを確かめた
- 質問（整形と lint の対象か）: 対象から外した。上の「判断したこと」
- 質問（生成物の置き場所に手で書いたファイルを置くか）: 置かない。`exports` は生成物を直接指す

#### 実装のレビュー（記録の 2026-12-04T05:08:53.526Z）への対応

- 指摘 1（OpenAPI にないキーが、検証を通った値に残る）: 直した。`PUT /user` の本文に `email` と `id` を足すと、検証を通った値に残ることを確かめるテストを先に書き、落ちることを確かめた。typed-openapi のときは、OpenAPI の既定に合わせる設定を外して、ほかのキーを拒む形にした。そのあと道具を Orval に替え、ほかのキーは捨てる形（`z.object`）になった。テストはどちらでも通る
- 質問（パラメーターのスキーマがほかのキーを拒む）: 道具を替えて解消した。Orval のパラメーターのスキーマも `z.object` で、ほかのキーは捨てる
- 質問（生成物の型が型の検査を通らない）: 道具を替えて解消した
- 適合の食い違い（`paths` の型と `EndpointByMethod`）: 道具を替えて解消した。再レビューでも、解消していると確かめた

#### 再レビュー（記録の 2026-12-04T05:45:23.848Z）への対応

- 指摘なし
- 質問（クエリの数への変換）: 上の「気づいたが手を付けなかったこと」
- 質問（ADR-0025 を Accepted にしたのは PJオーナーの確認のうえか）: 上の「判断したこと」
- 質問（メモが道具を替える前のまま）: このメモを書き直した
- 質問（替えたあとの `pnpm audit`）: 上の「実装中に足した観点」

#### 適合の食い違い（判断していない）

- 前のレビューで挙がった2つ（`paths` の型、OpenAPI にないキーの扱い）は、道具を替えて解消した
- Orval にそろえたことで、新しく生じたもの。どちらも人の判断（ADR-0025）を受けたもの
  - このチケットの「やること」の「`paths` の型と Zod のスキーマを生成する」 / `paths` の型は生成しない。型は `z.infer` で取り出す（ADR-0025）。人の判断で、「やること」を ADR-0025 に合わせて直した
  - [T-0018](T-0018-web-api-client.md) の「やること」の「fetch の薄いラッパーを手で書く。引数と応答の型は、生成した `paths` の型から…（ADR-0019）」 / web の呼び出しは Orval で生成した関数を使う（ADR-0025、[web の構造](../docs/architecture/web.md#実装までの決定事項)）。人の判断で、T-0018 の「やること」を ADR-0025 に合わせて直した

#### 見ていない範囲

- レビュー役は、`pnpm-lock.yaml` の差分の中身、生成物の全体、Orval と openapi-typescript の本体を読んでいない。ネットワークを使わないので、`pnpm audit` も流していない
- Kubb は入れて確かめていない（ADR-0025 の「検討した案」）
- CI の `just install`（`allowBuilds` の設定）は、PR の CI で通った。`just check` も通った（テストは114件。https://github.com/gyopei/harness-sample/actions/runs/47284280763）

#### 人に判断してほしいこと

- ADR-0025 の本文を読んで、`Accepted` のままでよいか。Orval にそろえた最後の変更は AI レビューを通していないので、特にここを見てほしい
- クエリの文字列を数に変えるのを、生成の段（Orval の設定）でするか、使う側（T-0013）でするか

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

### 2026-12-04T05:45:23.848Z

- エージェント: ad1948a75c5407514
- セッション: 6c33717d-11cf-4119-be0d-b4a8c343f2d5
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/6c33717d-11cf-4119-be0d-b4a8c343f2d5/subagents/agent-ad1948a75c5407514.jsonl`

```markdown
モード: implementation
チケット: T-0003

### 指摘

指摘なし

テストの質について: チェックポイント（3789d7a）からのテストの差分を見ました。消したテストはありません。2番目のテスト（どのファイルも変わること）の書き換え方は、パスの名前を変える形から、`tagList` を `tags` に置き換える形に変わっています。Orval の Zod は操作の名前（operationId）で出力され、パスの名前を出さないので、それに合わせた変更と読みました。パスだけを変えた場合のずれは、`paths.ts` の側で1番目のテスト（全ファイルの完全一致）が拾います。完了条件の（検査）を確かめるテストは弱まっていません。前のレビューの指摘 1 に対応したテスト（`UpdateCurrentUserBody` で `email` と `id` が捨てられること）は、道具を替えたあとも残っており、通っています。`paths` の型のテストは「`put` のキーが2つちょうど」から「あるパスは含み、ないパスは含まない」に変わりましたが、余計なパスや古いパスは1番目のテストの完全一致が拾うので、見逃す誤った実装は挙げられませんでした。

確かめたこと:
- `just check` が通り、作業ツリーは変わらない。
- `generate()` を、リポジトリのルート、`packages/api-contract`、無関係なディレクトリ（スクラッチパッド）のそれぞれから流した。3つとも、コミットした生成物と一致した（Orval が cwd の設定ファイルや package.json に左右されていない）。

### 質問

- クエリのパラメーターのスキーマが文字列を数に変えない点について。`GetArticlesQueryParams` と `GetArticlesFeedQueryParams` の `offset` と `limit` は `zod.int()` で、`coerce` がありません（packages/api-contract/src/generated/zod.ts:145-148、181-187）。HTTP のクエリの値は常に文字列です。使う側がそのまま使うと、`GET /api/articles?limit=20` では `safeParse({ limit: "20" })` が失敗し、一覧の取得が 422 になります。Orval の設定（`override.zod.coerce` など）で生成の段で直すのか、使う側のチケットで変換を挟むのかは、決まっていますか。ADR-0026 の「決定」には、パスの引数とクエリのスキーマも出す、としか書いていません。
- ADR-0026 の状態は `Accepted` です。docs/adr/README.md の「状態」では、`Proposed` は「PJオーナーの確認待ち」です。前のメモで、ADR-0025（`Proposed`）を Accepted にするかを人に委ねていました。ADR-0026 を `Accepted` にし、Accepted だった ADR-0019 を `Superseded` にしたのは、PJオーナーが確認したうえでのことですか。
- チケットのメモが、道具を替える前（typed-openapi）のままです。たとえば「完了条件の確かめ方」の「ADR-0025（`Proposed`）に書いた」、「判断したこと」の typed-openapi 4.1.0、`tsx` 経由の esbuild、「気づいたが手を付けなかったこと」の `z.strictObject` と `// @ts-nocheck`、「適合の食い違い」の `EndpointByMethod`、「人に判断してほしいこと」の ADR-0025 です。今の生成物（`paths.ts`、`zod.ts`）とは合いません。`review` にする前に書き直す予定ですか。人はこのメモを材料に判断するので、今のままでは、解決済みの論点について判断を求めることになります。
- ADR-0026 の背景には、typed-openapi の依存で `pnpm audit` に critical が2件出たと書いてあります。替えたあとの依存（Orval 8.51.0、openapi-typescript 7.13.0）で `pnpm audit` を流しましたか。結果を ADR かメモに残す予定はありますか（レビュー役はネットワークにつながないので、確かめていません）。

### 適合の食い違い（人が判断する）

- なし。前の実装のレビューで挙げた2つは、今の変更で解消しています。
  - `paths` の型: ADR-0026 の「決定」、docs/architecture/web.md:57 と、packages/api-contract/src/generated/paths.ts の `export interface paths`、test/generated.test.ts の `paths["/articles/{slug}"]["put"]` が合っています。
  - OpenAPI にないキーの扱い: ADR-0026 の「Orval は `z.object` で出すので、…捨てられる」と、生成物の `zod.object(...)`（zod.ts:67 ほか。`strict`、`catchall`、`passthrough` は出ていない）が合っています。

### 読んだ範囲

- tickets/T-0003-generate-types-and-zod-from-openapi.md（AI レビューの記録とメモを含む）、`git log main..HEAD`、`git show --stat 3789d7a`
- `git diff $(git merge-base main HEAD)`（pnpm-lock.yaml と生成物とチケットを除く全体）。`git diff 30343c4 HEAD -- packages/api-contract/test`、チェックポイントの時点の test/generated.test.ts
- packages/api-contract/scripts/generate.ts、test/generated.test.ts、package.json、tsconfig.json、src/generated/zod.ts（冒頭、クエリと本文のスキーマ、`strict` などの grep）、src/generated/paths.ts（冒頭）、openapi.yml（`additionalProperties`、`offsetParam`、`limitParam`）
- docs/adr/README.md（役割、書き方の約束、状態、索引）、ADR-0019、ADR-0025、ADR-0026、ADR-0018 と docs/architecture/api.md と docs/concepts/errors.md（Zod と生成の箇所の grep）、docs/overview.md と docs/architecture/web.md の差分、justfile、.prettierignore、eslint.config.js、pnpm-workspace.yaml の差分。古い道具名と ADR-0019 への参照を grep した（tickets/T-0018-web-api-client.md:17 が ADR-0019 を参照しているが、Superseded の ADR へのリンクとしてたどれるので指摘にしていない）
- 実行したもの: `just check`。スクラッチパッドを出力先にした `generate()`（cwd を3通りに変えた）
- 読んでいないもの: pnpm-lock.yaml の差分の中身、zod.ts と paths.ts の全体、Orval と openapi-typescript の本体、docs/concepts/auth.md、xss.md、docs/risks.md の全体。`pnpm audit` は流していない（ネットワークを使うため）
```
