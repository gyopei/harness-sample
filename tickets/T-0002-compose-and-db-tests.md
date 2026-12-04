---
id: T-0002
title: Compose で PostgreSQL と mock-oauth2-server を起動し、DB を使うテストを just check で流せるようにする
type: harness
status: review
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

### 完了条件の確かめ方

- 1つ目は `apps/api/test/integration/db.test.ts` で確かめる。Compose の PostgreSQL に接続して問い合わせ、版が 17 であることを見る。接続先が待ち受けていないとき、`connect()` と `createTestDatabase()` が `just up` を促すメッセージで落ちることも、既定の接続先（`DATABASE_URL` を差し替える）と明示した URL の両方で確かめている
- `just down` で Compose を止めて `just check` を流し、DB を使うテストが「PostgreSQL（localhost:5432）に接続できない。Compose を起動してから流す: just up」で落ちることを、手で確かめた
- 2つ目は、PR の CI で確かめた。`just up` で PostgreSQL と mock-oauth2-server が healthy になり、`just check` が通った（テストは108件。https://github.com/gyopei/harness-sample/actions/runs/47269769093）

### 判断したこと

- テストから DB に接続するドライバーは `pg`（node-postgres）にした。Drizzle が対応していて、利用者が最も多いため。今はテストの補助で、管理用の接続を張るためだけに使っている。アプリからの接続（Drizzle）は T-0004 で作る
- テストのデータは、テストごとに空のデータベースを作って分け、終わったら `drop database ... with (force)` で消す。名前は `randomUUID` で作るので、並列に流すワーカーの間でも衝突しない。トランザクションを巻き戻す方式にしなかったのは、契約テストは `app.request()` でアプリを通すので、アプリの接続とテストのトランザクションを共有しにくいため。マイグレーションを当てたテンプレートからの作成は、スキーマができる T-0004 か T-0005 で足す。方針は [テストと品質ゲート](../docs/concepts/testing.md) に1行で書いた
- Compose を起動するように促すのは、接続を拒否されたとき（`ECONNREFUSED`）だけにした。認証やデータベース名の誤りは、元の原因のまま返す（チェックポイントのレビューの指摘 2）
- Compose を止めたときに全体を1回で止める globalSetup は入れなかった。DB を使うテストがそれぞれ同じメッセージで落ちれば足り、DB を使わないテストまで止める理由がないため
- PostgreSQL の版は 17.12 にした。stg の Aurora（17.4 以上）にメジャーの版をそろえるため。ポートは 127.0.0.1 にだけ公開する
- mock-oauth2-server は 7.0.1 にした。Compose の healthcheck で、OIDC の discovery の文書を返すまで待つ。テストからはまだ使っていない（T-0009）
- 設計書の「実装までの決定事項」（[デプロイ](../docs/architecture/deployment.md#実装までの決定事項)）から、`compose.yaml` の項目を消した。mock-oauth2-server の `sub` の扱い、`full` プロファイル、シードはまだ実装していないので残した

### 実装中に足した観点

- `localhost` は IPv4 と IPv6 の両方を試すので、接続の拒否が `AggregateError` にまとめて返る。この経路でも `just up` を促すことを、テストで確かめた

### 気づいたが手を付けなかったこと

- テストのプロセスが途中で止まると、`test_*` のデータベースが名前付きボリュームに残る。`just down` はボリュームを残す。溜まって困るようになったら、起動時に掃除するか、ボリュームを消すコマンドを足す
- ホストで別の PostgreSQL が 5432 番を待ち受けていると、Compose を止めていても接続は拒否されず、認証の誤りで落ちる（`just up` は促さない）。元の原因が出るので、そのままにした

### AI レビュー

- チェックポイントのコミット: b04b0ca
- 再レビュー: していない。実装のレビューは指摘なしだったため

#### チェックポイントのレビュー（記録の 2026-12-03T09:38:55.688Z）への対応

- 指摘 1（既定の接続先と `createTestDatabase()` の経路を確かめていない）: 直した。`DATABASE_URL` を待ち受けのない接続先に差し替えて、`connect()` と `createTestDatabase()` が `just up` を促すことを確かめるテストを足した。実装は初めから通った
- 指摘 2（どんな失敗でも `just up` に言い換える実装を区別できない）: 直した。存在しないデータベース名で接続すると、元の原因で落ちることを確かめるテストを先に書き、落ちることを確かめてから、拒否のときだけ言い換えるように直した。パスワードの誤りで確かめなかったのは、公式の PostgreSQL のイメージは接続元によって trust で通す（pg_hba の設定）ので、誤ったパスワードでも通る構成がありうるため
- 指摘 3（ワーカーをまたいだ名前の衝突）: 却下。名前は `randomUUID` で作っている（`apps/api/test/support/db.ts` の `createTestDatabase`）。実装のレビューも、失敗シナリオは起きないとしている
- 「通ってしまう誤った実装」の `just up` のレシピがない: テストは足していない。CI のワークフローが `just up` を呼ぶので、レシピがなければ CI が落ちる
- 「通ってしまう誤った実装」の mock-oauth2-server を定義しない、CI で Compose を起動しない: テストは足していない。前者は `just up` の `--wait` が healthcheck を待つことで、後者は CI の結果で確かめる
- 質問（版を `/^17\./` で見る範囲）: 17.4 より前を落とすことまではしていない。版は `compose.yaml` で 17.12 に固定している

#### 実装のレビュー（記録の 2026-12-03T09:41:51.895Z）への対応

- 指摘なし
- 質問（CI の結果）: PR の CI で通った。上の「完了条件の確かめ方」
- 質問（ローカルで確かめた構成）: レビューの時点では、リポジトリの外の override（host ネットワーク）で確かめていた。そのあと、リポジトリのままの `compose.yaml` で `just up` から `just check` が通ること、`just down` のあとに `just up` を促すメッセージで落ちることを確かめ直した
- 質問（ホストの別の PostgreSQL）: そのとおり、受け入れたトレードオフ。上の「気づいたが手を付けなかったこと」
- 質問（残ったテストのデータベース）: 今は受け入れる。上の「気づいたが手を付けなかったこと」

#### 適合の食い違い（判断していない）

- README の「状態」:「最小のハーネス（`just check`: 整形、lint、型、OpenAPI を読み込めるかのテスト）だけがある」 / `justfile` の `check` のコメントと `apps/api/test/integration/db.test.ts`（`just check` は Compose の起動が前提になった）。人の判断で、このチケットで README を直した

#### 見ていない範囲

- レビュー役は、`pnpm-lock.yaml` の差分の中身、ADR-0011、ADR-0014、`docs/concepts/` のセキュリティの文書を読んでいない。この差分は、認証、認可、画面、入力の境界に触れていない
- ネットワークにつながないので、レビュー役は CI の結果を見ていない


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

### 2026-12-03T09:41:51.895Z

- エージェント: a07106ab6eec72cb4
- セッション: 6c33717d-11cf-4119-be0d-b4a8c343f2d5
- 生の記録: `~/.claude/projects/-home-amag-work-sandbox-harness-sample/6c33717d-11cf-4119-be0d-b4a8c343f2d5/subagents/agent-a07106ab6eec72cb4.jsonl`

```markdown
モード: implementation
チケット: T-0002

### 指摘

指摘なし

（チェックポイント b04b0ca からのテストの差分は `apps/api/test/integration/db.test.ts` への 2 件の追加だけでした。既存のテストを消したところも、アサーションを緩めたところもありません。チェックポイントのレビューの指摘 1、2 には追加のテスト（db.test.ts:44-61、63-74）が当たっています。指摘 3 は、テストは足していませんが、実装が `randomUUID` で名前を作っているので（apps/api/test/support/db.ts:44）、挙げた失敗シナリオは起きません。SQL に埋め込む名前は UUID の 16 進だけなので、注入にはなりません（db.ts:44、47、59）。Compose の公開ポートは 127.0.0.1 に限っています（compose.yaml:15、28）。）

### 質問

- 完了条件 2 つ目（CI でも `just check` が通る）について、このブランチの CI の実際の結果はありますか。ネットワークにつながないので、こちらでは確かめていません。
- いま動いている Compose のコンテナ（conduit-postgres-1、conduit-mock-oauth2-server-1）は、ラベル `com.docker.compose.project.config_files` によると、`compose.yaml` にリポジトリの外のファイル（`/tmp/claude-1000/.../scratchpad/compose.hostnet.yaml`）を重ねて起動されています。ネットワークモードは `host` で、公開ポートはありません。ローカルで `just check` が通ったことを確かめたのがこの構成なら、リポジトリにある `just up`（`docker compose up -d --wait` と、ポートの公開 `127.0.0.1:5432:5432`）の経路は、ローカルでは確かめていないことになります。確かめたのは CI だけでしょうか。
- ホストで別の PostgreSQL が 5432 番を待ち受けている状態で Compose を止めていると、接続は拒否されず認証で失敗するので（`password authentication failed for user "conduit"`）、`just up` を促すメッセージは出ません（db.ts:17 で拒否のときだけ言い換えるため）。これは、チェックポイントの指摘 2 に対応したことで受け入れたトレードオフという理解でよいでしょうか。
- テストのプロセスが途中で止まると（Ctrl-C、ワーカーのクラッシュ）、`drop()` が呼ばれず、`test_*` のデータベースが名前付きボリューム `postgres` に残り続けます（compose.yaml:20、38-39、`just down` はボリュームを残す）。今はこれで受け入れる、で合っていますか。

### 適合の食い違い（人が判断する）

- README.md の「## 状態」:「最小のハーネス（`just check`: 整形、lint、型、OpenAPI を読み込めるかのテスト）だけがある。」/ justfile:35-36 の `# 完了条件。これが通れば終わり（DB を使うテストがあるので、先に just up で起動しておく）` と apps/api/test/integration/db.test.ts。`just check` に DB を使うテストが入り、Compose の起動が前提になりましたが、README の「状態」の説明は前のままです（同じ README の 32-34 行の「ローカルでの動かし方」は新しい内容に直っています）。
- 参考（食い違いではありません）: docs/architecture/deployment.md の「実装までの決定事項」>「local / ci」から、compose.yaml の項目は消してあります。mock-oauth2-server の `sub` の項目（118 行）、`full` プロファイル、シードは T-0002 の範囲外なので残っており、チケットの「やらないこと」と合っています。ADR-0005（Drizzle ORM）が「生の SQL（pg）」を退けていますが、`pg` を使っているのはテストの補助で、管理用の接続を張るためだけなので、食い違いとは見ていません。

### 読んだ範囲

- /home/amag/work/sandbox/harness-sample/tickets/T-0002-compose-and-db-tests.md（チェックポイントのレビューの記録を含む）
- ブランチの差分の全体（`git diff $(git merge-base main HEAD)`）と、チェックポイントからのテストの差分（`git diff b04b0ca -- apps/api/test/integration/db.test.ts`）
- /home/amag/work/sandbox/harness-sample/apps/api/test/integration/db.test.ts、/home/amag/work/sandbox/harness-sample/apps/api/test/support/db.ts、/home/amag/work/sandbox/harness-sample/compose.yaml、/home/amag/work/sandbox/harness-sample/justfile、/home/amag/work/sandbox/harness-sample/.github/workflows/check.yml、/home/amag/work/sandbox/harness-sample/vitest.config.ts、/home/amag/work/sandbox/harness-sample/apps/api/package.json、/home/amag/work/sandbox/harness-sample/README.md
- /home/amag/work/sandbox/harness-sample/docs/concepts/testing.md、/home/amag/work/sandbox/harness-sample/docs/architecture/deployment.md（「local / ci」から「実装までの決定事項」まで）、/home/amag/work/sandbox/harness-sample/docs/adr/0009-local-environment.md、/home/amag/work/sandbox/harness-sample/docs/adr/0005-orm-and-migration.md、/home/amag/work/sandbox/harness-sample/docs/risks.md（grep で拾った行だけ）
- `docker compose ps`、`docker compose config`、`docker inspect` で、動いているコンテナの状態（healthy）と構成を確かめました。scratchpad の compose.hostnet.yaml はリポジトリの外なので読んでいません。テストは流していません。
- 読んでいないもの: pnpm-lock.yaml の差分の中身、ADR-0011、ADR-0014、docs/concepts/auth.md・xss.md・errors.md（この差分は認証、認可、画面、入力の境界に触れていないため）
```
