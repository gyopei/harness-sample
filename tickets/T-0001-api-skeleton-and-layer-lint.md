---
id: T-0001
title: apps/api の骨組みを作り、層の依存の向きを lint で検査する
type: harness
status: review
refs: [QS-02]
---

# T-0001 apps/api の骨組みを作り、層の依存の向きを lint で検査する

## なぜやるか

api の層の依存の向きを、最初のコードが入る前から機械で守るため。後から入れると、違反を直す作業が先に積み上がる。層の定義は [api の構造](../docs/architecture/api.md#層)、理由は [ADR-0017](../docs/adr/0017-transaction-script-with-pure-domain.md)。

## やること

- `apps/api` のパッケージを作る（Hono、Node.js のアダプターのエントリー、動かす場所に依存しないアプリの組み立て）
- 層ごとのディレクトリを決め、eslint-plugin-boundaries で既定ですべての依存を禁止にして、図の矢印だけを許す
- ドメイン層から外部のパッケージへの依存を禁じ、`Date` と `Math.random` を `no-restricted-globals` と `no-restricted-syntax` で禁じる
- eslint-plugin-boundaries が ESLint の flat config に対応しているかを確かめる
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- ルート、DB への接続、認証（T-0004 以降）
- Lambda のアダプター（infra で扱う）
- web の lint（T-0006）

## 完了条件

- [ ] （検査）層の矢印に反する import（例: ドメイン層から HTTP 層）を足すと `just lint` が違反の場所を示して落ち、消すと通る
- [ ] （検査）ドメイン層で `Date` か `Math.random` を使うと `just lint` が落ち、消すと通る
- [ ] （レビュー）ディレクトリと層の対応が、[api の構造](../docs/architecture/api.md#層) の図と読み比べて分かる

## メモ

### 完了条件の確かめ方

- 検査の2つは `apps/api/test/lint/layers.test.ts` で確かめる。ESLint の API に、リポジトリの設定をそのまま当てている。層ごとに1つずつファイルを置いた fixtures（`apps/api/test/fixtures/layers/src`。`apps/api/src` と同じ構成）で、層の組み合わせ（7×7）をすべて試す。矢印のある組み合わせは違反が0件、ない組み合わせは import の行を指して `boundaries/dependencies` で落ちることを確かめる。fixtures は `just lint` の対象から除き、テストでは ignore を切って読む
- `just lint` そのものでも、手で確かめた。`apps/api/src/modules/tmpcheck/domain/rule.ts` に HTTP層への import、`new Date()`、`Math.random()` を書くと、3か所の行と列を示して落ち、消すと通った
- レビューの条件（ディレクトリと層の対応）は、`eslint.config.js` の `apiLayers` に、層ごとのコメントで並べた

### 判断したこと

- ディレクトリは、モジュールの下に層を置く形（`src/modules/<モジュール>/{http,transaction-scripts,domain,repositories}`）にした。設計書の「実装までの決定事項」にある、機能単位のモジュールに分ける方針に合わせるため。アプリの組み立てと middleware は `src/http`、shared は `src/shared`、動かす場所ごとのエントリーは `src/adapters`
- アダプターを層の1つ（`adapter`）として分類し、HTTP層（組み立て）と shared への依存だけを許した。図にはないが、分類しないと `no-unknown-files` で落ちるため（下の「適合の食い違い」）
- 同じ層の中の依存は、モジュールをまたいでも許している。モジュールの間の依存の約束は、設計書にまだないため
- どの層にも入らないファイル（`no-unknown-files`）と、層を判定できない依存（`no-unknown-dependencies`）も落とす。ディレクトリを外れたファイルが、検査をすり抜けないようにするため
- import は `.ts` の拡張子で書く（`allowImportingTsExtensions`、`erasableSyntaxOnly`）。Node.js の型の除去でそのまま動かせ、ESLint の依存の解決にも追加の resolver が要らないため。apps/api は型の検査だけで、出力しない（`noEmit`）
- Node.js のアダプターのポートは、`PORT` の環境変数から読む（既定は 3000）。設定の部品（shared/config）は、まだ作っていない
- 設計書の「実装までの決定事項」から、eslint-plugin-boundaries の項目を消した。Node.js と Lambda のアダプターの項目は、Lambda がまだなので残した
- eslint-plugin-boundaries 7.4.5 は flat config に対応している（`createConfig` を持ち、`plugins: { boundaries }` でも動く）。外部のパッケージへの依存を検査するには、`checkAllOrigins: true` が要る。既定では、ローカルのファイルへの依存しか見ない

### 実装中に足した観点

- 設計書の「層」の表で守り方が lint になっているものを、チケットの「やること」より広く入れた: トランザクションスクリプト層から Hono への依存、HTTP層から `drizzle-orm` への依存を禁じた
- ドメイン層では、`Date` と `Math.random` に加えて、`crypto`、`fetch`、`performance`、`process`、`globalThis`、`global` を禁じた。表の「DB、HTTP、時刻、乱数に触れる」に当たるもの
- 線の引き方: グローバルの名前を直接使うことは lint で止める。別名を経由するもの（`const M = Math; M.random()`、`Reflect.get(Math, "random")`、``Math[`random`]``）は lint では止めず、表のとおりレビューに任せる
- ドメイン層の外部への依存が、拒否リストではなく既定で拒否であることを、`zod`、`crypto`、`@conduit/api-contract` でも確かめた。型だけの import、再エクスポート、動的 import も落ちることを確かめた

### 気づいたが手を付けなかったこと

- HTTP層から DB のドライバー（`pg`、`postgres`）への import は通る。ドライバーが決まっていないので、T-0030（`proposed`）にした
- テストは fixtures のモジュールが `sample` の1つだけなので、モジュールをまたぐ依存の扱いは確かめていない（下の「人に判断してほしいこと」）
- `pnpm add` のときに、`glob@10.5.0` が非推奨だという警告が出た（推移的な依存）。手を付けていない

### AI レビュー

- チェックポイントのコミット: 082726a
- 再レビュー: していない。実装のレビューの指摘への修正が、禁止する名前とテストを足すことだけだったため

#### チェックポイントのレビュー（記録の 2026-12-03T08:59:00.580Z）への対応

- 指摘 1（`just lint` が `apps/api/src` を検査しているかを確かめていない）: 直した。ignore を既定のままにした ESLint で、`apps/api/src` のファイルが除かれていないことを確かめるテストを足した。実装は変えていない
- 指摘 2（外部への依存を `hono` と `node:crypto` でしか確かめていない）: 直した。`zod`、`crypto`、`@conduit/api-contract` のテストを足した。実装はもともと既定で拒否で、テストは初めから通った
- 指摘 3（`Math.random` と `Date` を迂回する書き方）: 直した。再現するテストを先に書き、`Math["random"]()`、Math からの分割代入、`globalThis.Date.now()` の3つが落ちることを確かめてから、設定を直した。`Math.random` の参照（呼ばない形）と `crypto.getRandomValues()` は、初めから止まっていた
- 「通ってしまう誤った実装」の型だけの import、再エクスポート、動的 import、`modules/*/` の直下のファイル: テストを足した。どれも初めから通った
- 質問（モジュールをまたぐ依存）: 決まっていない。下の「人に判断してほしいこと」
- 質問（`performance.now()`、`process.hrtime()`）: 実装のレビューの指摘 1 で禁じた

#### 実装のレビュー（記録の 2026-12-03T09:01:35.939Z）への対応

- 指摘 1（`global`、テンプレートリテラル、別名の経由）: 一部を直した。再現するテストを先に書き、`global.Date.now()`、`performance.now()`、`process.hrtime()` が落ちることを確かめてから、それぞれの名前を禁じた。テンプレートリテラル、別名、`Reflect.get` は却下した。根拠は [api の構造](../docs/architecture/api.md#層) の表で、ドメイン層の時刻と乱数の守り方は「lint とレビュー」になっていること。名前を直接使うことは lint で、迂回はレビューで止める（上の「線の引き方」）
- 指摘 2（HTTP層から DB のドライバー）: 範囲外。T-0030 を `proposed` で起こした
- 質問（トランザクションスクリプト層の外部への依存を許す policy）: 「外部のパッケージと Node.js の組み込みは、ドメイン層のほかは許す」の policy の `types` に `transaction-script` が入っている（`eslint.config.js` の `boundaries/dependencies` の2つ目の policy）。指摘の前提は誤り。ただし、外部のパッケージが通ることを確かめるテストはなかったので、`zod` と `drizzle-orm` が通るテストを足した
- 質問（モジュールをまたぐ依存）: 下の「人に判断してほしいこと」

#### 適合の食い違い（判断していない）

両方のレビューで挙がったもの。

- 図にアダプターの層がない（[api の構造](../docs/architecture/api.md#層)「依存の向きは図の矢印の向きだけにする」） / `eslint.config.js` の `apiLayers` の `adapter` と、`apiArrows` の `adapter: ["http", "shared"]`
- 図にリポジトリ層から shared への矢印がない / `apiArrows` の `repository: []`。図のとおりだが、リポジトリ層は shared の config や errors を使えない。「実装までの決定事項」には「shared には config、session-id、oidc、errors を置く」とある
- 表のドメイン層の守り方は「lint とレビュー」で、チケットの「やること」が lint で禁じるのは `Date` と `Math.random` / 設定は `crypto`、`fetch`、`performance`、`process`、`globalThis`、`global` も禁じている

#### 見ていない範囲

- レビュー役は、ADR-0004、ADR-0005、ADR-0017 の本文、`docs/concepts/` のセキュリティの文書、`pnpm-lock.yaml` を読んでいない。この差分には、セキュリティに当たるコードがない
- Node.js のアダプターを実際に起動して確かめていない。ルートがまだないため（T-0004 で `/healthz` を足す）

#### 人に判断してほしいこと

- モジュールをまたぐ依存（例: `modules/articles/transaction-scripts` から `modules/profiles/repositories`）を許すか。今は、層の矢印に沿っていれば許している
- 上の「適合の食い違い」の3つ。図にアダプターと、リポジトリ層から shared への矢印を足すか

## AI レビューの記録

### 2026-12-03T08:59:00.580Z

- エージェント: aaf948fa3b0b53bd9
- セッション: b284f98f-03b7-4d72-bf90-bb32b57d1abd
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/b284f98f-03b7-4d72-bf90-bb32b57d1abd/subagents/agent-aaf948fa3b0b53bd9.jsonl`

```markdown
モード: checkpoint
チケット: T-0001

### 指摘

1. [テストの質] 完了条件は「`just lint` が落ちる」だが、テストは `ignore: false` で ESLint を直接呼ぶ。そのため、`just lint`（`pnpm exec eslint .`）が `apps/api/src` を実際に検査しているかは、どのテストも確かめていない。
   - 根拠: /home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts:9（`new ESLint({ cwd: repoRoot, ignore: false })`）、:91-104 と :197-204（apps/api/src のパスで lintText しているが、ignore は切ったまま）。/home/amag/work/sandbox/harness-sample/justfile の `lint` レシピ。チケットの完了条件の1つ目と2つ目。
   - 失敗シナリオ: fixtures を除くつもりで、eslint.config.js の ignores に `apps/api/**` や `apps/api/src/**` を書く（または `files` の glob がずれる） → テストはすべて通る。それでも `just lint` は apps/api/src を検査せず、ドメイン層から HTTP 層へ import しても、`new Date()` を書いても通る。少なくとも1つは、`ignore` を既定のまま（`ignore: true`）にして apps/api/src のパスを lint し、`isPathIgnored` が false であることか、違反が報告されることを確かめるテストが要る。

2. [テストの質] ドメイン層から外部のパッケージへの依存は、`hono` と `node:crypto` の2つでしか確かめていない。「外部のパッケージへの依存を禁じる」（既定で拒否）になっているかは確かめていない。
   - 根拠: /home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts:121-137。チケットの「やること」の3つ目。/home/amag/work/sandbox/harness-sample/docs/architecture/api.md の「層」の表（ドメイン層「ほかの層や外部のパッケージに依存する」→ lint）。
   - 失敗シナリオ: external のルールを、`hono` と `node:*` を並べた拒否リストで書く → テストは通る。それでもドメイン層の `import "zod"`、`import "crypto"`（`node:` を付けない組み込み）、ワークスペースのパッケージ `@conduit/api-contract` は lint を通る。

3. [テストの質] ドメイン層の時刻と乱数のテストは、呼び出しの形 `new Date()`、`Date.now()`、`Math.random()`、`crypto.randomUUID()` だけを確かめている。
   - 根拠: /home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts:172-195。fixture では `no-restricted-globals` と `no-restricted-syntax` のどちらでもよい（:190-192）。
   - 失敗シナリオ: `no-restricted-syntax` のセレクターを `CallExpression[callee.object.name='Math'][callee.property.name='random']` にする → `const r = Math.random; r()`、`Math["random"]()`、`const { random } = Math` が通る。`globalThis.Date.now()` や `globalThis.Math.random()` は、`no-restricted-globals` でも捕まらない。`crypto` を構文の側で `randomUUID` だけに絞ると、`crypto.getRandomValues()` も通る。

### 通ってしまう誤った実装（checkpoint のみ）

- eslint.config.js の ignores で apps/api/src を（fixtures と一緒に）除く。テストはすべて通るが、`just lint` は何も検査しない（指摘1）。
- boundaries で、型だけの import を許す（`importKind: "type"` を allow にする）。ドメイン層の `import type { X } from "../../../http/app.ts"` が通る。型だけの import の違反を確かめるテストがない。値の import は、:68-89 の matrix で落ちることを確かめている。
- boundaries の検査を、`import` の宣言だけに絞る（設定の `dependency-nodes` などで）。ドメイン層の `export * from "../../../http/app.ts"` や `await import(...)` が通る。テストは `import "..."` の形だけを使っている。
- external を拒否リストで書く（指摘2）。
- Math.random を、呼び出しの形のセレクターだけで禁じる（指摘3）。
- `no-unknown-files` の要素の分類で、`apps/api/src/modules/*/` の直下（層のディレクトリの外。例 `apps/api/src/modules/sample/util.ts`）をどれかの層に入れてしまう。どの層にも入らないファイルのテストは、`apps/api/src/misc.ts` の1か所だけ（:106-110）。

### 質問

- モジュールをまたぐ依存（例: `modules/articles/transaction-scripts` から `modules/profiles/repositories`、`modules/a/domain` から `modules/b/domain`）を許すかどうか、決まっていますか。fixture のモジュールは `sample` の1つだけなので、どちらの実装でもテストは通ります。設計書にも書かれていません。
- 時刻のうち `performance.now()` と `process.hrtime()` は、ドメイン層で禁じる対象ですか。チケットは `Date` と `Math.random`、テストは `crypto` まで広げています。どこまでを lint で守り、どこからをレビューに任せるかを確かめたいです。

### 適合の食い違い（人が判断する）

- docs/architecture/api.md「層」の図には、アダプターの層がない（矢印は http→ts、ts→repo、ts→dom、http→shared、ts→shared だけ）。「依存の向きは図の矢印の向きだけにする」とある / テストは、図にない `adapter` の層と、`adapter → http`、`adapter → shared` の矢印を許している（/home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts:25-43、コメント「と、アダプターから組み立てへの依存」）。
- 同じ図には、リポジトリ層から shared への矢印がない / テストはリポジトリ層から shared への依存を禁じる（同 :41、`repository: []`）。設定やエラーの部品をリポジトリから使えなくなる。図どおりだが、そのつもりかを確かめたい。

### 読んだ範囲

- /home/amag/work/sandbox/harness-sample/tickets/T-0001-api-skeleton-and-layer-lint.md
- /home/amag/work/sandbox/harness-sample/docs/architecture/api.md
- /home/amag/work/sandbox/harness-sample/docs/adr/0017-transaction-script-with-pure-domain.md
- /home/amag/work/sandbox/harness-sample/justfile
- main の eslint.config.js
- チェックポイント 082726a の差分（apps/api/test/lint/layers.test.ts、fixtures の7ファイル、apps/api/package.json、apps/api/tsconfig.json、package.json、pnpm-workspace.yaml、vitest.config.ts）
- 読んでいないもの: 作業ツリーの未コミットの実装（eslint.config.js の変更、apps/api/src/ の中身）。checkpoint のモードなので対象外にした。docs/README.md の書き方の約束、docs/concepts/testing.md、ADR-0004、pnpm-lock.yaml の中身。テストは実行していない。
```

### 2026-12-03T09:01:35.939Z

- エージェント: ac405c498e68354f0
- セッション: b284f98f-03b7-4d72-bf90-bb32b57d1abd
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/b284f98f-03b7-4d72-bf90-bb32b57d1abd/subagents/agent-ac405c498e68354f0.jsonl`

```markdown
モード: implementation
チケット: T-0001

### 指摘

1. [テストの質] ドメイン層の時刻と乱数の禁止は、グローバルのオブジェクトを経由する道を `globalThis` でしか塞いでいない。Node.js の `global` を経由する道と、テンプレートリテラルで `Math` のプロパティを読む道は通る。設定のコメント（eslint.config.js:130）が塞ぐつもりだと書いている経路の一部が、開いたままになっている。テストは `globalThis.Date.now()` と `Math["random"]()` しか確かめていない。
   - 根拠: /home/amag/work/sandbox/harness-sample/eslint.config.js:130-131（`globalThis` だけを禁じている）、:140（セレクターは `property.name` と `property.value` だけを見ていて、TemplateLiteral を見ていない）。/home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts:247-258。ルートの package.json に `@types/node` があるので、`global` は型の検査も通る。docs/architecture/api.md「層」の表（ドメイン層「DB、HTTP、時刻、乱数に触れる」の守り方は「lint とレビュー」）。
   - 失敗シナリオ: `apps/api/src/modules/sample/domain/rule.ts` に `export const f = () => global.Date.now();` か `export const f = () => Math[\`random\`]();` を書く → 違反は0件で、`just lint` は通る（ESLint の `lintText` に作業ツリーの設定を当てて確かめた）。ほかに `const M = Math; M.random()`、`Reflect.get(Math, "random")()`、`performance.now()`、`process.hrtime()` も通る。lint で塞ぐかレビューに任せるかの線は、チケットのメモに書いておくとよい。

2. [テストの質] HTTP 層から DB への直接のアクセスは、`drizzle-orm` という名前を並べた拒否リストで止めている。そのため、DB のドライバーを直接 import しても通る。checkpoint の指摘2（拒否リストでは名前を挙げていないものが通る）と同じ形の穴が、HTTP 層の側に残っている。
   - 根拠: /home/amag/work/sandbox/harness-sample/eslint.config.js:99-105。/home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts:208-220（`drizzle-orm` と `drizzle-orm/pg-core` だけ）。docs/architecture/api.md「層」の表（HTTP層「DB に直接アクセスする」の守り方は「lint」）。
   - 失敗シナリオ: `apps/api/test/fixtures/layers/src/http/app.ts`（`apps/api/src/http/` でも同じ）に `import "pg";` か `import "postgres";` を書く → 違反は出ない。確かめたところ、`drizzle-orm/node-postgres` だけが落ちた。この形は、Drizzle と組み合わせるドライバーを決めた時点で起きる。チケットの完了条件そのものの外なので、範囲外として仕分けてもよい。

チェックポイントからのテストの差分は、足したものだけだった。既存のテストの削除や、アサーションの緩みはない。`apps/api/src/misc.ts` のテストは `it.each` に移して残っている。checkpoint の指摘1〜3と、「通ってしまう誤った実装」に挙げた型だけの import、再エクスポート、動的 import、`modules/*/` 直下のファイルは、どれもテストが足されている。セキュリティの観点（認可、CSRF、XSS、入力検証、秘密情報）に当たるコードは、この差分にはなかった。

### 質問

- トランザクションスクリプト層から、外部のパッケージ（`drizzle-orm`、`zod` など）への import は通る（作業ツリーで確かめた）。一方で、eslint.config.js:76-89 の「外部のパッケージと Node.js の組み込みは許す」の policy の `types` には、`transaction-script` が入っていない。どの policy で許されているのか、それが意図した経路なのかを確かめたいです。テストは `node:crypto` が通ることだけを確かめていて（layers.test.ts:199-206）、外部のパッケージが通ることは確かめていません。設定の書き方が変わったときに、黙って禁止に変わることも、その逆もありえます。
- checkpoint の質問（モジュールをまたぐ依存、たとえば `modules/a/domain` から `modules/b/domain`、`modules/a/transaction-scripts` から `modules/b/repositories` を許すか）は、まだ解けていないように見えます。要素のパターンにモジュール名の捕捉がないので、今の設定では、同じ層なら別のモジュールへの依存も許されます。fixture のモジュールは `sample` の1つだけなので、テストはこれを確かめていません。

### 適合の食い違い（人が判断する）

- docs/architecture/api.md「層」の図と本文（「依存の向きは図の矢印の向きだけにする」。図にアダプターの層はない。「組み立て方」の節には「動かす場所ごとの違いはアダプターに閉じ込め」とある） / /home/amag/work/sandbox/harness-sample/eslint.config.js:10（`{ type: "adapter", pattern: "src/adapters" }`）、:29（`adapter: ["http", "shared"]`）。図にない層と矢印を、lint で許している。
- docs/architecture/api.md「層」の図（リポジトリ層から shared への矢印はない） / /home/amag/work/sandbox/harness-sample/eslint.config.js:33（`repository: []`）。図のとおりだが、そのためにリポジトリ層は shared の config や errors を使えない。docs/architecture/api.md「実装までの決定事項」には「shared には config、session-id、oidc、errors を置く」とある。
- docs/architecture/api.md の「層」の表で、ドメイン層の時刻と乱数の守り方は「lint とレビュー」。チケットの「やること」で lint で禁じるのは `Date` と `Math.random` / /home/amag/work/sandbox/harness-sample/eslint.config.js:118-135 は、ほかに `crypto`、`fetch`、`globalThis` も禁じている。表の「HTTP に触れる」「乱数に触れる」に沿った拡張に見えるが、チケットの「やること」よりも広い。

### 読んだ範囲

- /home/amag/work/sandbox/harness-sample/tickets/T-0001-api-skeleton-and-layer-lint.md（前回の checkpoint の記録を含む）
- /home/amag/work/sandbox/harness-sample/docs/architecture/api.md、/home/amag/work/sandbox/harness-sample/docs/README.md の「書き方の約束」
- `git diff $(git merge-base main HEAD)` の stat と、`git diff 082726a` の全体（apps/api/src/adapters/node.ts、apps/api/src/http/app.ts、apps/api/test/lint/layers.test.ts、eslint.config.js、docs/architecture/api.md、チケット）。`git show --stat 082726a`
- /home/amag/work/sandbox/harness-sample/apps/api/test/lint/layers.test.ts の全体、fixtures の7ファイル、/home/amag/work/sandbox/harness-sample/justfile、/home/amag/work/sandbox/harness-sample/package.json、/home/amag/work/sandbox/harness-sample/apps/api/package.json、/home/amag/work/sandbox/harness-sample/apps/api/tsconfig.json
- docs の中の Drizzle と DB のドライバーへの言及（grep）
- ESLint の `lintText` を、ファイルに書かずに作業ツリーの設定で呼び、上に挙げた経路を確かめた。`just check` とテスト全体は実行していない。
- 読んでいないもの: ADR-0017、ADR-0004、ADR-0005 の本文、docs/concepts/testing.md、docs/concepts/auth.md、xss.md、errors.md、docs/risks.md（この差分にはセキュリティに当たるコードがないと判断した）、pnpm-lock.yaml の中身、eslint-plugin-boundaries の実装（policy の評価の順序は、実際に動かした結果で判断した）
```
