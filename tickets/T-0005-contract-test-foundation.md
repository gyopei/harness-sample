---
id: T-0005
title: 契約テストの土台を作る（app.request()、OpenAPI との照合、DB に直接ユーザーとセッションを作る準備）
type: harness
status: review
refs: [D-01, D-06]
---

# T-0005 契約テストの土台を作る（app.request()、OpenAPI との照合、DB に直接ユーザーとセッションを作る準備）

## なぜやるか

Hurl からの移植（T-0008〜T-0016）で毎回使う部品を先にそろえる（[Hurl からの移植](../docs/concepts/testing.md#hurl-からの移植)）。ログインを素通りさせる裏口は作らず、ユーザーとセッションはテストの準備で DB に直接作る。

## やること

- テストの HTTP クライアントを作る。アプリを `app.request()` で直接呼ぶ形と、`BASE_URL` で起動済みのサーバーに送る形を切り替えられるようにする
- すべての応答を OpenAPI のスキーマと照合するヘルパーを作る
- ユーザーとセッションを DB に直接作り、Cookie と Origin を付けて呼べるようにする
- 置き場所は `apps/api/test/contract/` と `apps/api/test/integration/`
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 個々の操作のテスト（T-0008 以降）
- スモークテスト（infra で扱う）

## 完了条件

- [ ] （検査）OpenAPI と違う形の応答を照合すると失敗することを確かめる、ヘルパー自体のテストがある
- [ ] （検査）DB に作ったセッションの Cookie が、テストのクライアントから送られることを確かめるテストが通る

## メモ

前提: T-0003, T-0004

### AI レビュー

範囲外で見つけた作業

- なし

実装中に足した観点

- 起動済みのサーバーに送る形では、リダイレクトをたどらない（`fetch` の `redirect: "manual"`）。たどると、302 を返す操作（`/auth/login`、`/auth/callback`）で、たどった先の応答を元の操作として照合してしまう（`apps/api/test/support/client.ts`、07844fa）。
- 呼び出しで渡した Cookie と Origin を、クライアントの既定より優先する。「他人のセッションで呼ぶ」「Origin が違う」テストで、呼び出しごとに差し替えるため。

判断したこと

- 応答は、生成した Zod ではなく `openapi.yml` を Ajv で読んで照合する。生成の道具の誤りに引きずられないため（ADR-0018）。`ajv`、`ajv-formats`、`yaml` を api の開発の依存に足した。
- 起動済みのサーバーの URL は、環境変数 `BASE_URL` ではなく引数の `baseUrl` で受け取る。Vitest がテストの中で `process.env.BASE_URL` を `/` に上書きし、外から渡しても `/` になるため。
- 部品とそのテストは、既存の `db.ts` と同じ `apps/api/test/support/` に置いた。`apps/api/test/contract/` は個々の操作のテスト（T-0008 以降）で作る。
- 余分な項目は拒まない。OpenAPI の既定（ほかのキーを許す）のまま照合する。

気づいたが手を付けなかった観点

- [docs/concepts/testing.md](../docs/concepts/testing.md) の表のスモークの行は「`BASE_URL` で stg に送る」のまま。上の理由で、この名前は Vitest の中では使えない。スモークテストのチケットで名前を決め直す。
- 照合は余分な項目を通すので、内部の値（`users.id`、`idp_subject` など）が応答に漏れても契約テストは落ちない。生成した Zod は余分な項目を捨てるので、api が応答を Zod に通してから返すなら漏れない。応答を Zod に通すかは決まっていない（ADR-0025 が決めているのは入力の検証だけ）。最初に応答を組み立てる T-0008 で決める。
- 応答のヘッダー（Location、Set-Cookie）は照合しない。OpenAPI はどちらも `required` にしていない。値の正しさとあわせて、個々の操作のテスト（T-0008、T-0009）で確かめる。
- T-0009 への引き継ぎ: テストで作るセッションは、Cookie の値（32バイトの乱数を base64url にした文字列）の SHA-256 を DB に保存する（`apps/api/test/support/session.ts` の `hashSessionId`）。アプリのセッションを作るときは、これに合わせるか、アプリの関数をテストからも使う。違っていれば、セッションを使う契約テストが 401 で落ちる。

見ていない範囲

- レビュー役は `just check` を実行していない（実装役が実行して通った）。
- `openapi.yml` の全体は読んでいない。`$ref` が入れ子になった応答の定義を照合できるかは、`/user` と `/articles/{slug}`、`/profiles/{username}` などの一部でしか確かめていない。
