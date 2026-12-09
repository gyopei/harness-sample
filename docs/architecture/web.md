# web の構造

SPA の中をブロックに分けて、それぞれの責務と、してはいけないことを示す。全体の中での位置づけは [概要](../overview.md#全体構成) に、画面ごとの内容は [画面設計](screens.md) にある。

## ブロック

```mermaid
flowchart TB
  app["app<br/>ルーティング、全体の設定"]
  auth["auth<br/>認証状態"]
  pages["pages<br/>画面"]
  features["features<br/>API の呼び出しとキャッシュ"]
  ui["components<br/>表示部品"]
  client["api/client<br/>API との通信"]
  app --> auth
  app --> pages
  app --> features
  pages --> auth
  pages --> features
  pages --> ui
  features --> client
  auth --> client
```

矢印は「使う側 → 使われる側」の依存を表す。依存は、図の矢印の向きだけにする。

| ブロック | 責務 | してはいけないこと | 守り方 |
|---|---|---|---|
| app | ルーティング（[画面設計](screens.md)の URL）とルートの loader、全体の設定 | | |
| auth | 認証状態（`loading` / `authenticated` / `unauthenticated` / `unavailable`）の管理（[起動時の認証状態の決定](../concepts/auth.md#起動時の認証状態の決定)） | pages に依存する | lint |
| pages | 画面単位の組み立て。URL のクエリ（`page`、`feed`）と表示状態を同期する | API を直接呼ぶ | lint（api/client を import できない） |
| features | API の呼び出しとキャッシュの更新（お気に入りやフォローの反映） | | |
| components | 再利用する表示部品 | API を呼ぶ | lint（api/client を import できない） |
| api/client | 同一オリジンへの通信。API のエラー（422 と 409 の `errors`、401、403、404、5xx、通信エラー）を1つの型にそろえる（[エラー処理と入力検証](../concepts/errors.md)） | | |

どのブロックでも、HTML の文字列を差し込まない（`dangerouslySetInnerHTML`。[XSS 対策](../concepts/xss.md)）。lint は、この名前が識別子、文字列、テンプレートリテラルとして書かれたものを止める。文字列をつないで名前を作る書き方は lint では止めない。XSS の E2E で確かめる。

api/client のほかのブロックは、ブラウザの通信の機能を直接使わない。通信は api/client を通す。lint は、`fetch` と `XMLHttpRequest` を、そのまま、または `window`、`globalThis`、`self` のすぐ下のプロパティとして参照したものを止める。別名を通した参照、`globalThis.window.fetch` のようにオブジェクトを2段以上たどった参照、ほかの通信の機能（`WebSocket` など）、通信のライブラリは lint では止めない。レビューで見る。

「守り方」が lint のものは、CI の静的検査で止める（[テストと品質ゲート](../concepts/testing.md)）。

## 技術の使い方

- SSR はしない。ルーティングはクライアント側だけで行う。そのため SEO はスコープ外とする。
- 状態管理ライブラリ（Redux など）は入れない。サーバーの状態はキャッシュで、認証状態だけをアプリの状態として持つ。
- CSS フレームワークは入れない。見た目は、取り込んだ `styles.css`（`apps/web/src/app/styles.css`）を土台にする。
- ブラウザに外部のリソースを読み込ませない。フォント、アイコン、アバターも SPA と一緒に自前で配信する。

理由は [ADR-0010](../adr/0010-spa-stack.md) と [ADR-0012](../adr/0012-no-external-resources.md)。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

### ブロックの中身

- auth: AuthProvider、ルートガード、E2E 用のデバッグ用インターフェース（`__conduit_debug__`。[画面設計](screens.md#共通部品)）。
- pages: 画面（SC-01〜SC-08）ごとに1つ。
- features: articles、comments、profiles、user、tags ごとの、TanStack Query の読み込みの定義（`queryOptions`）と更新の処理。
- components: ArticlePreview、Pagination、ErrorList、Avatar、Markdown。
- api/client: OpenAPI から Orval で生成した fetch の関数を使う。web に共通の処理は、Orval の `fetch` の差し替え口に1か所で手で書く（[ADR-0025](../adr/0025-orval-for-zod-and-fetch-client.md)）。Cookie はブラウザが自動で送る。POST と PUT では、リクエストボディ（空でも）の SHA-256 を `x-amz-content-sha256` ヘッダーで送る（[ADR-0020](../adr/0020-function-url-oac.md)）。この処理と、API のエラーを1つの型にそろえる処理を、差し替え口に置く。

### 技術

- パスの引数とクエリ（`page`、`feed`）は、ルートの定義で検証して型付きで受け取る。
- サーバーの状態は TanStack Query で管理する。認証状態は React Context で持つ。
- データは TanStack Router の公式の組み合わせ方で読む。読み込みの定義（`queryOptions`）を1つ作り、ルートの loader で先に読み始め、画面の部品では同じ定義を `useSuspenseQuery` で読む。SSR 用の連携パッケージ（`@tanstack/react-router-ssr-query`）は使わない。
- 更新したあとのキャッシュ:
  - お気に入りとフォローは、API が返した記事やプロフィールで、関係するキャッシュを直接書き換える（詳細と、その記事を含む一覧のすべて。フォローは同じ著者の記事すべての `author.following` も）。楽観的な更新はしない。
  - 記事の作成、更新、削除と、コメントの投稿、削除のあとは、関係する一覧を無効にして読み直させる。
- フォームのライブラリは入れない。入力は React の状態で持ち、送信は TanStack Query の `useMutation` で行う。送る前の検証はしない（[エラー処理と入力検証](../concepts/errors.md#入力検証)）。タグの入力（Enter で追加し、×で外す）だけは小さな部品にする。
- Markdown の描画は react-markdown で行う（[XSS 対策](../concepts/xss.md#実装までの決定事項)）。
- アバターは全ユーザー共通の [`default-avatar.svg`](../../apps/web/public/default-avatar.svg) を使う。
