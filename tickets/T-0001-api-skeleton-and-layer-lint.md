---
id: T-0001
title: apps/api の骨組みを作り、層の依存の向きを lint で検査する
type: harness
status: doing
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
