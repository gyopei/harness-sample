# web の構造

SPA の中をブロックに分けて、それぞれの責務と、してはいけないことを示す。全体の中での位置づけは [概要](../overview.md#全体構成) に、画面ごとの内容は [画面設計](screens.md) にある。

## ブロック

```mermaid
flowchart TB
  app["app<br/>ルーティング、全体の設定"]
  auth["auth<br/>認証状態"]
  pages["pages<br/>画面"]
  features["features<br/>API の呼び出しとキャッシュ、それを使う部品"]
  ui["components<br/>表示部品"]
  client["api/client<br/>API との通信"]
  app --> auth
  app --> pages
  app --> features
  pages --> auth
  pages --> features
  pages --> ui
  features --> auth
  features --> ui
  features --> client
  auth --> client
```

矢印は「使う側 → 使われる側」の依存を表す。依存は、図の矢印の向きだけにする。

| ブロック | 責務 | してはいけないこと | 守り方 |
|---|---|---|---|
| app | ルーティング（[画面設計](screens.md)の URL）とルートの loader、全体の設定 | | |
| auth | 認証状態（`loading` / `authenticated` / `unauthenticated` / `unavailable`）の管理（[起動時の認証状態の決定](../concepts/auth.md#起動時の認証状態の決定)） | pages に依存する | lint |
| pages | 画面単位の組み立て。URL のクエリ（`page`、`feed`）と表示状態を同期する | API を直接呼ぶ | lint（api/client を import できない） |
| features | API の呼び出しとキャッシュの更新（お気に入りやフォローの反映）。それを使い、複数の画面で使う部品（お気に入りとフォローのボタン、記事の一覧、API のエラーの表示）（[ADR-0034](../adr/0034-web-features-own-ui.md)） | pages に依存する | lint |
| components | 再利用する表示部品 | API を呼ぶ | lint（api/client を import できない） |
| api/client | 同一オリジンへの通信。API のエラー（422 と 409 の `errors`、401、403、404、5xx、通信エラー、不正な応答）を1つの型にそろえる（[エラー処理と入力検証](../concepts/errors.md)） | | |

どのブロックでも、HTML の文字列を差し込まない（`dangerouslySetInnerHTML`。[XSS 対策](../concepts/xss.md)）。lint は、この名前が識別子、文字列、テンプレートリテラルとして書かれたものを止める。文字列をつないで名前を作る書き方は lint では止めない。XSS の E2E で確かめる。

api/client のほかのブロックは、ブラウザの通信の機能を直接使わない。通信は api/client を通す。lint は、`fetch` と `XMLHttpRequest` を、そのまま、または `window`、`globalThis`、`self` のすぐ下のプロパティとして参照したものを止める。別名を通した参照、`globalThis.window.fetch` のようにオブジェクトを2段以上たどった参照、ほかの通信の機能（`WebSocket` など）、通信のライブラリは lint では止めない。レビューで見る。

「守り方」が lint のものは、CI の静的検査で止める（[テストと品質ゲート](../concepts/testing.md)）。

## 技術の使い方

- SSR はしない。ルーティングはクライアント側だけで行う。そのため SEO はスコープ外とする。
- 状態管理ライブラリ（Redux など）は入れない。サーバーの状態はキャッシュで、認証状態だけをアプリの状態として持つ。
- フォームのライブラリは入れない。
- 更新の操作は、API の応答を待ってから表示を変える。楽観的な更新（応答の前に表示を変え、失敗したら戻す）はしない。
- 見た目は、取り込んだ `styles.css`（`apps/web/src/app/styles.css`）を土台にする。shadcn/ui と Tailwind CSS に載せ替える（[実装までの決定事項](#実装までの決定事項)）。
- ブラウザに外部のリソースを読み込ませない。フォント、アイコン、アバターも SPA と一緒に自前で配信する。

理由は [ADR-0010](../adr/0010-spa-stack.md) と [ADR-0012](../adr/0012-no-external-resources.md)。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

- 部品は shadcn/ui（Base UI 版）、見た目は Tailwind CSS で作る。`styles.css` は、すべての画面を載せ替えたら消す。
- 部品は、画面で必要になったときに、その部品だけを取り込む。本家の修正は、必要なときに手で取り込む。
- ブロックの分け方は変えない。依存は、`app` から `components` への矢印を1つ足す。`app` に置くヘッダーが、共通の部品を使うため。
- 部品の置き場所は次のとおり。
  - 取り込んだ汎用の部品（ボタン、入力欄など）: `components/ui`
  - 複数の画面で使うアプリの表示部品（アバター、記事のプレビューなど）: `components`。API か認証状態を使うものは、今と同じく `features`
  - 1つの画面だけで使う部品: `pages` のその画面のファイル。画面が大きければ `pages/<画面>/` を作って分ける
  - 全画面に共通の枠（ヘッダー）: 今と同じく `app`

理由は [ADR-0042](../adr/0042-shadcn-ui-and-tailwind.md)。
