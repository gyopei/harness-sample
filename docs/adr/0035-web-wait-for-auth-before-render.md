# ADR-0035 web は、認証状態が決まるまでヘッダーも画面も出さない

- 状態: Accepted
- 日付: 2026-12-14

## 背景

web は起動すると `GET /api/user` で認証状態を決め、その間は `loading` になる（[起動時の認証状態の決定](../concepts/auth.md#起動時の認証状態の決定)）。これまでは `loading` の間も画面を描画し、認証状態で変わる部分ごとに `loading` の扱いを書いていた。ヘッダー、RequireAuth、記事の詳細とプロフィールの操作のボタン、お気に入りとフォローのボタンがこれに当たる。

扱いを書き忘れると、正しくない表示が一瞬見えたり、誤った操作ができたりする。T-0023 では、ログイン済みの人が応答の前に♡や Follow を押すとログインに送られ、著者本人の記事の詳細に Follow と Favorite が出ていた。

認証の SDK とルーターの公式の例は、認証状態が決まるまでアプリを描画しない形をとる（[auth0-react](https://auth0.com/docs/libraries/auth0-react)、[TanStack Router: How to Set Up Authentication Providers](https://tanstack.com/router/latest/docs/framework/react/how-to/setup-auth-providers)）。

## 決定

- 認証状態が `loading` の間は、ルートの部品が何も描画しない。ヘッダーも画面も出さない。
- ルーターは描画し、ルートの loader は走らせる。`GET /api/user` を待つ間も、画面のデータの読み込みは並んで進む。
- 画面ごとの `loading` の扱いは消す。ルートの部品より下では、認証状態は `authenticated` か `unauthenticated` になっている（`unavailable` ならエラー画面に移る）。

## 検討した案

- **認証状態で変わる部分ごとに、決まるまで出さない（これまでの形）**: 画面の残りはすぐ出せる。部分ごとに扱いを書く必要があり、書き忘れが不具合になった。
- **AuthProvider で、ルーターごと描画を止める**: いちばん単純だが、ルーターが描画されないと loader も走らない。画面のデータの読み込みが `GET /api/user` の応答のあとになり、表示が遅れる。
- **描画の前に `router.load()` を呼んで読み込みを始め、AuthProvider で描画を止める**: 並んで読み込めるが、TanStack Router が、すでに始まった読み込みを描画のときに使い回すことに頼る。その振る舞いは内部の部品（Transitioner）のもので、公開の API として書かれていない。

## 影響

- 起動時の認証状態の決定（[認証](../concepts/auth.md#起動時の認証状態の決定)）。
- `loading` の間に何も出さず、その間も画面のデータを読み込むことを確かめる E2E（`apps/web/e2e/user-fetch-errors.spec.ts`）。
