---
id: T-0018
title: api/client を作り、API のエラーを1つの型にそろえる
type: harness
status: review
refs: []
---

# T-0018 api/client を作り、API のエラーを1つの型にそろえる

## なぜやるか

画面のチケットが共通で使う通信の部品。エラーの扱いを1か所にそろえる（[web の構造](../docs/architecture/web.md#ブロック)、[エラー処理と入力検証](../docs/concepts/errors.md)）。

## やること

- OpenAPI から Orval（`client: fetch`）で fetch の関数を生成し、`just gen` に足す。生成物が本PJで使用に耐えるかを確かめ、耐えなければ人に戻す（[ADR-0025](../docs/adr/0025-orval-for-zod-and-fetch-client.md)）
- web に共通の処理を、Orval の `fetch` の差し替え口（`mutator`）に1か所で書く
- 422 と 409 の `errors`、401、403、404、5xx、通信エラー、空の応答、不正な JSON を1つの型にそろえる
- POST と PUT で本文の SHA-256 を `x-amz-content-sha256` ヘッダーで送る（[ADR-0020](../docs/adr/0020-function-url-oac.md)）
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 画面からの呼び出し（各画面のチケット）

## 完了条件

- [ ] （検査）エラーの種類ごとに、そろえた型になることを確かめる単体テストがある

## メモ

前提: T-0003, T-0006

### AI レビュー

範囲外で見つけた作業

- E2E の web（`apps/web/nginx.conf`）が `/healthz` しか通さず、画面から `/api` を呼べない。作業者の判断で T-0019 の「やること」に足した（68138b3）

実装中に足した観点

- 生成物のままでは、パスの引数を符号化しない（`/api/profiles/${username}`）。username には文字の制限がないので、`/` や `?` を含むと別のパスを呼ぶ。Orval の `urlEncodeParameters` で直し、テストで確かめた
- 本文を読む途中の通信エラーも `network` にする。409 と 422 は、本文の `errors` が項目名ごとの文字列の配列でなければ `bad-response` にする。201 の成功も本文を返す
- 204 は本文を読まずに `undefined` を返し、ほかの 2xx の空の本文は `bad-response` にする。OpenAPI で本文のない応答は 204 だけのため

判断したこと

- 生成物は本PJで使用に耐えると判断した。既定から変えたのは、パスの引数の符号化、`servers` の `/api` を付けること、戻り値を成功の本文だけにすること（`includeHttpResponseReturnType: false`）の3つ。ホストで起動した api に生成した関数で呼び、成功、401、404、パスの符号化、POST のハッシュのヘッダー、通信エラーを確かめた
- fetch の生成物は web の `apps/web/src/api/client/generated/` に置き、生成は `just gen` の1つのスクリプト（`packages/api-contract/scripts/generate.ts`）から出す。生成物が web の差し替え口（`apiFetch`）を相対パスで import するため、api-contract に置くと api-contract が web に依存する
- 401、403、404 の種別は `status` と `errors` を持たない。種別だけで status が決まり、今の設計書は 403 と 404 の文言をどの画面でも使わないため
- 画面の振る舞いは、種別とどこで起きたかの組み合わせで決める。起動時の `GET /api/user` だけは、`bad-response` を `status` で分ける（4xx は `unauthenticated`、それ以外は `unavailable`。[起動時の認証状態の決定](../docs/concepts/auth.md#起動時の認証状態の決定)）。種別を細かく分けるのは、同じ分け方が要る呼び出し元が2つ目に出てから
- `startLogin` と `completeLogin` も fetch の関数として生成されるが、画面はページの遷移で使い、この2つは呼ばない。生成から外す設定は足していない

気づいたが手を付けなかった観点

- 5xx のテストは本文が空の応答だけを使う。api の 500 は本文（`errors.server`）を返す。実装は 5xx の本文を読まないので振る舞いは正しいが、本文を読むように変わったときの退行をテストで止められない
- 409 と 422 の本文を読む途中の通信エラーは、テストで確かめていない。200 と同じ `readJson` を通る
- TanStack Query がクエリを取り消したとき、fetch の中止を `apiFetch` が `network` にする。TanStack Query は自分で取り消したクエリの失敗を表に出さないと考えているが、確かめていない

作業者が決めきれなかった設計への適合の食い違い

- なし。ADR-0020 と ADR-0025 の「影響」は、[web の構造](../docs/architecture/web.md) の「実装までの決定事項」の api/client の行を指しているが、実装に移したのでその行を消した。ADR は記録なので直していない

見ていない範囲

- レビュー役は、生成物（`endpoints.ts`）の型の定義の全体と、`getHeaders` の定義を読んでいない
