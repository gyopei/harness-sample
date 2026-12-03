---
id: T-0002
title: Compose で PostgreSQL と mock-oauth2-server を起動し、DB を使うテストを just check で流せるようにする
type: harness
status: doing
refs: []
---

# T-0002 Compose で PostgreSQL と mock-oauth2-server を起動し、DB を使うテストを just check で流せるようにする

## なぜやるか

API の契約テストと結合テストは、実際の PostgreSQL で流す（[テストと品質ゲート](../docs/concepts/testing.md)）。ローカルと CI の両方で、同じ `just check` で流せるようにしておく。構成は [local / ci](../docs/architecture/deployment.md#local--ci)。

## やること

- `compose.yaml` に PostgreSQL と mock-oauth2-server を定義する
- Compose の起動と停止を `just` のコマンドにする
- テストから DB に接続する設定と、テストごとにデータを分ける仕組みを決める
- CI で Compose を起動してから `just check` を流す
- README にローカルの起動手順を書く
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- スキーマとマイグレーション（T-0004）
- api と web のコンテナ（`full` プロファイル。T-0007）

## 完了条件

- [ ] （検査）DB に接続して問い合わせる仮のテストが `just check` で流れる。Compose を止めていると、Compose を起動するように伝えるメッセージで落ちる
- [ ] （検査）CI でも `just check` が通る

## メモ

前提: T-0001

## AI レビューの記録

### 2026-12-03T09:38:55.688Z

- エージェント: ac0afdb3939b1cb37
- セッション: 6c33717d-11cf-4119-be0d-b4a8c343f2d5
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/6c33717d-11cf-4119-be0d-b4a8c343f2d5/subagents/agent-ac0afdb3939b1cb37.jsonl`

```markdown
モード: checkpoint
チケット: T-0002

### 指摘

1. [テストの質] 「Compose を止めていると、起動するように伝えるメッセージで落ちる」を確かめているのは、`connect(url)` に待ち受けのないポートを明示して渡す1件だけです。既定の接続先を使う経路（引数なしの `connect()`）と、`createTestDatabase()` の経路は確かめていません。
   - 根拠: apps/api/test/integration/db.test.ts:36-41（明示した URL `127.0.0.1:1` だけを使う）、db.test.ts:12 と 67（`createTestDatabase()` の失敗時のメッセージは確かめていない）。チケットの完了条件 1 つ目
   - 失敗シナリオ: `createTestDatabase()` が `connect()` を通らず、管理用の `pg.Client` を自分で作って接続する（エラーを包まない）実装にする → Compose を止めて `just check` を流すと、「テストごとのデータベース」の 2 件が素の `ECONNREFUSED` で落ちる。それでもチェックポイントのテストは全部通る（`connect(url)` だけは "just up" を含めて投げるため）。

2. [テストの質] メッセージの照合が `/just up/` を含むかだけなので、接続を拒否されたとき以外のエラーにも「Compose を起動せよ」と出す実装を区別できません。
   - 根拠: apps/api/test/integration/db.test.ts:40
   - 失敗シナリオ: `connect()` が、どんな例外も捕まえて `"DB に接続できません。just up で Compose を起動してください"` に置き換える（元の例外を `cause` に残さない）→ Compose は起動しているのに、パスワードの誤りやデータベース名の誤りで失敗したとき、「just up しろ」とだけ出て、本当の原因が消える。テストは通る。

3. [テストの質] テストごとのデータベースが別になることを、1 つのテストファイルの中で 2 回作って確かめているだけです。Vitest はテストファイルを別々のワーカーで並列に流すので（vitest.config.ts の projects 構成）、ワーカーをまたいだ名前の衝突は確かめていません。
   - 根拠: apps/api/test/integration/db.test.ts:45-48
   - 失敗シナリオ: データベース名をモジュールの中のカウンター（`conduit_test_${n++}`）で作る、または `drop database if exists` してから作る実装にする → このファイルの中では a と b が別の名前になるので通る。結合テストのファイルが 2 つ以上になると、別のワーカーが同じ名前を作って `already exists` で落ちるか、相手のデータベースを消してしまう。今はファイルが 1 つなので表に出ない。

### 通ってしまう誤った実装（checkpoint のみ）

- 上の 1。`createTestDatabase()` がエラーを包まずに管理用の接続を張る実装でも、「just up」のテストは通る。
- 上の 2。どんな例外も "just up" の文言に置き換える実装でも通る。
- 上の 3。名前をプロセスの中のカウンターで作る実装でも通る。
- メッセージには "just up" と書いてあるのに、justfile の起動のレシピの名前が別（`just compose-up` など）か、レシピがない。`db.test.ts:40` は文字列しか見ないので通る。案内したコマンドが実在しない状態になる。
- `compose.yaml` に mock-oauth2-server を定義しない（PostgreSQL だけ）。どのテストも mock-oauth2-server に触れないので通る。完了条件には入っていないが、「やること」と ADR-0009 の「決定」には入っている。
- CI のワークフロー（.github/workflows/check.yml）で Compose を起動しない。チェックポイントのテストでは確かめられない。完了条件 2 つ目を満たしたかは、CI の実際の結果で確かめるしかない。

### 質問

- 完了条件 1 つ目の「Compose を止めていると」は、引数なしの `connect()` の経路（実際に Compose を止めたときに通る経路）で確かめる意図でしょうか。今のテストは、明示した URL で代わりに確かめています。既定の接続先を環境変数で上書きできるようにするなら、それを使って引数なしの経路でも確かめられるかもしれません。
- バージョンを `/^17\./` で固定しているのは、stg の Aurora（deployment.md の「stg」の節: PostgreSQL 17.4 以上）に合わせるためでしょうか。そうなら 17.4 より前の版（17.0 から 17.3）も通るので、合わせる範囲を確かめたいです。

### 適合の食い違い（人が判断する）

- なし（checkpoint の時点では実装がまだないため）。参考までに、チケットの「やること」には「実装に移した『実装までの決定事項』は設計書から消す」があります。docs/architecture/deployment.md の「実装までの決定事項」の「### local / ci」（117-118 行の compose.yaml と mock-oauth2-server）が対象になりそうです。implementation のレビューで確かめます。

### 読んだ範囲

- /home/amag/work/sandbox/harness-sample/tickets/T-0002-compose-and-db-tests.md
- /home/amag/work/sandbox/harness-sample/apps/api/test/integration/db.test.ts（チェックポイント b04b0ca の差分のすべて）
- /home/amag/work/sandbox/harness-sample/justfile、/home/amag/work/sandbox/harness-sample/vitest.config.ts、/home/amag/work/sandbox/harness-sample/apps/api/package.json、/home/amag/work/sandbox/harness-sample/apps/api/tsconfig.json、/home/amag/work/sandbox/harness-sample/.github/workflows/check.yml
- /home/amag/work/sandbox/harness-sample/docs/concepts/testing.md、/home/amag/work/sandbox/harness-sample/docs/architecture/deployment.md（「local / ci」と「実装までの決定事項」）、/home/amag/work/sandbox/harness-sample/docs/adr/0009-local-environment.md
- apps/api/test/support/db.ts はまだないので読んでいません（チェックポイントでは import が解決できずに落ちる状態です）。ADR-0011 と docs/risks.md は読んでいません。
```
