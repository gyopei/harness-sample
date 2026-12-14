---
id: T-0046
title: web で、認証状態が決まってから画面を描画する
type: debt
status: proposed
refs: []
---

# T-0046 web で、認証状態が決まってから画面を描画する

## なぜやるか

web は起動すると `GET /api/user` で認証状態を決め、その間は `loading` のまま画面を描画する（[起動時の認証状態の決定](../docs/concepts/auth.md#起動時の認証状態の決定)）。
そのため、認証状態で変わる部分ごとに、`loading` の間の扱いを書いている。
ヘッダー、RequireAuth、記事の詳細のボタン、プロフィールのボタン（T-0023）がこれに当たる。
扱いを書き忘れると、ログイン済みの人に Sign in や Follow のボタンが一瞬見えたり、押すとログインへ送られたりする。
T-0023 で、記事の詳細とプロフィールにこの不具合があった。

認証の SDK とルーターの公式の例は、認証状態が決まるまでアプリ全体を描画しない形をとる。
Auth0 の React SDK（[auth0-react](https://auth0.com/docs/libraries/auth0-react)）と、
TanStack Router（[How to Set Up Authentication Providers](https://tanstack.com/router/latest/docs/framework/react/how-to/setup-auth-providers)）がそうしている。
画面ごとに `loading` を扱わずに済む。

表示の遅れは小さい見込み。記事の詳細などは、もともと loader が記事を読み終えるまで描画を待っている。`/api/user` はそれと並んで走る。

## やること

- 認証状態が決まってから、ルーターを描画する
- 画面ごとの `loading` の扱い（ヘッダー、RequireAuth、記事の詳細とプロフィールのボタン）を消す
- [起動時の認証状態の決定](../docs/concepts/auth.md#起動時の認証状態の決定) と、関係する E2E を直す
- 判断を ADR に残す

## やらないこと

- `unavailable` のときのエラー画面の振る舞いは変えない

## 完了条件

- [ ] （検査）`GET /api/user` の応答を止めた状態で、ヘッダーにも画面にも、認証状態で変わる部分が出ないことを確かめる E2E がある
- [ ] （検査）`just check` が通る

## メモ

前提: T-0023

T-0023 の作業中に、作業者と議論して起こした。
表示の遅れが小さいという見込みは測っていない。stg で `/api/user` と記事の読み込みの時間を比べると確かめられる。
