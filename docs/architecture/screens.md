# 画面設計

画面の見た目（HTML構造とCSSクラス）は、RealWorld から取り込んだ [Templates](https://github.com/realworld-apps/realworld/blob/4248dbe042138a357578c15a655a38c12abba353/docs/src/content/docs/specifications/frontend/templates.md) を土台にする。本PJで変えてよいが、E2E はこの HTML 構造と CSS クラスで画面の要素を探すので、変えるときは E2E も同時に直す。
この文書では画面の一覧、遷移、項目、アクション、アクセス条件をまとめる。マークアップは書き写さない。

## 画面一覧

| ID | 画面 | URL | 未ログイン時 | 機能 | 主な関連API |
|---|---|---|---|---|---|
| SC-01 | ホーム | `/`、`/?page=N`、`/?feed=following`、`/tag/:tag`、`/tag/:tag?page=N` | 閲覧できる。`?feed=following` は `/login` へ移る | F-05, F-06, F-07, F-15 | GetArticles, GetArticlesFeed, GetTags, CreateArticleFavorite, DeleteArticleFavorite |
| SC-02 | ログイン | `/login`、`/login?error=login_failed` | 表示する | F-01, F-02 | StartLogin（画面遷移で移る） |
| SC-03 | 新規登録（使わない。新規登録は IdP の画面で行う） | - | - | - | - |
| SC-04 | 設定 | `/settings` | `/login` へ移る | F-03, F-04 | GetCurrentUser, UpdateCurrentUser, Logout |
| SC-05 | 記事の作成 | `/editor` | `/login` へ移る | F-11 | CreateArticle |
| SC-06 | 記事の編集 | `/editor/:slug` | `/login` へ移る | F-12 | GetArticle, UpdateArticle |
| SC-07 | 記事の詳細 | `/article/:slug` | 閲覧できる（コメント欄は投稿できない） | F-08, F-09, F-13, F-14, F-15, F-16, F-17 | GetArticle, GetArticleComments, CreateArticleComment, DeleteArticleComment, DeleteArticle, Favorite系, Follow系 |
| SC-08 | プロフィール | `/profile/:username`、`/profile/:username/favorites` | 閲覧できる | F-10, F-14, F-15 | GetProfileByUsername, GetArticles（`author` / `favorited`）, Follow系, Favorite系 |

## 画面遷移

```mermaid
flowchart LR
  H[SC-01 ホーム]
  L[SC-02 ログイン]
  IDP["IdP のログイン画面<br/>（Cognito。新規登録もここ）"]
  S[SC-04 設定]
  EN[SC-05 記事の作成]
  EE[SC-06 記事の編集]
  A[SC-07 記事の詳細]
  P[SC-08 プロフィール]
  H -- ヘッダー --> L
  L -- "/api/auth/login" --> IDP
  IDP -- "成功（/api/auth/callback 経由）" --> H
  IDP -- "失敗、取り消し" --> L
  H -- 記事のプレビュー --> A
  H -- 著者名 --> P
  H -- ヘッダー（ログイン時） --> EN & S & P
  EN -- 公開に成功 --> A
  A -- Edit Article（著者のみ） --> EE
  EE -- 更新に成功 --> A
  A -- Delete Article（著者のみ） --> H
  A -- 著者名 --> P
  P -- Edit Profile Settings（本人のみ） --> S
  P -- 記事のプレビュー --> A
  S -- 更新に成功 --> P
  S -- "ログアウト（IdP のログアウトを経由）" --> H
```

## 共通部品

| 部品 | 内容 |
|---|---|
| ヘッダー | 未ログイン: Home、Sign in。ログイン時: Home、New Article、Settings、自分のプロフィール（アバターとユーザー名）。表示中のページのリンクを強調する |
| フッター | テンプレートどおり |
| エラー表示 | 422 と 409 は API の `errors` を「キー メッセージ」の形で1行ずつ、ほかのエラーは種類ごとに決まった1行を表示する（[エラー処理](../concepts/errors.md#エラー処理)）。操作に失敗したら、その操作のフォームかボタンの近くに出す。画面のデータを読めなかったら、ヘッダーを残して、画面の代わりに出す |
| 記事のプレビュー | 著者、日付、♡ボタン（件数つき）、タイトル、説明、タグ、「Read more...」 |
| ページング | 現在のページを強調する。1ページ10件。URL の `?page=N` と同期する |
| アバター | 全員に共通の `default-avatar.svg` を表示する（[ADR-0012](../adr/0012-no-external-resources.md)） |
| エラー画面 | `/error`。認証状態が `unavailable` になったら移る（[起動時の認証状態の決定](../concepts/auth.md#起動時の認証状態の決定)）。api を呼ばない静的な画面で、ヘッダーは出さない。文言と、ページごと読み込み直す「Back to home」（`/` へ）を置く |
| デバッグ用インターフェース | `window.__conduit_debug__`（getAuthState、getCurrentUser）。E2E が認証状態を確かめるために使う。トークンは扱わない |

## 画面ごとの詳細

### SC-01 ホーム

| 項目 | 内容 |
|---|---|
| タブ | Your Feed（ログイン時のみ。`/?feed=following`）、Global Feed（`/`）、タグ名（タグを選んだとき。`/tag/:tag`） |
| サイドバー | Popular Tags（`GET /api/tags` の結果を最大20件表示）。クリックすると `/tag/:tag` へ |
| 空のとき | Your Feed が空なら、空であることと Global Feed へのリンク |
| アクション | ♡ボタンでお気に入りを切り替える（未ログインなら `/login` へ）。タブを切り替えたらページを1に戻す |

### SC-02 ログイン

入力欄は持たない。ログインと新規登録は IdP の画面で行う（[ADR-0014](../adr/0014-authentication-with-cognito.md)）。

| 状況 | 振る舞い |
|---|---|
| `/login` を開いた | すぐに `/api/auth/login` へ、履歴の `/login` を置き換えて画面ごと移る（fetch ではない）。IdP の画面から戻ると、`/login` を開く前の画面に戻る |
| `/login?error=login_failed` | ログインできなかったことを表示し、「Sign in」ボタン（`/api/auth/login` へ）を置く |

成功すると、API がセッションの Cookie を設定してホームへ戻す。SPA は起動時の `GET /api/user` で認証状態を決める（[起動時の認証状態の決定](../concepts/auth.md#起動時の認証状態の決定)）。

### SC-04 設定

| 入力欄 | 初期値 | 備考 |
|---|---|---|
| `username` | 現在の値 | |
| `bio` | 現在の値（null は空文字） | textarea |

メールアドレスとパスワードは IdP で管理するので、この画面では変えられない。メールアドレスは表示だけする。

ボタン: 「Update Settings」（成功したらプロフィールへ）、「Or click here to logout.」（`POST /api/auth/logout` を呼び、応答の `logoutUrl` へ、履歴の設定の画面を置き換えて画面ごと移る。IdP のログアウトのあと、ホームへ戻る。戻るを押しても設定の画面には戻らない）。

### SC-05 記事の作成 / SC-06 記事の編集

| 入力欄 | 必須 | 備考 |
|---|---|---|
| `title` | ○ | |
| `description` | ○ | |
| `body` | ○ | textarea。Markdown |
| タグ | | Enter で追加し、×で外す。編集時に全部外すこともできる |

ボタン: 「Publish Article」。編集画面は、著者以外が開いたら記事の詳細へ戻す（APIも403で拒否する）。

### SC-07 記事の詳細

| 領域 | 内容 |
|---|---|
| バナー | タイトル、著者、日付。著者本人なら「Edit Article」「Delete Article」、他人なら「Follow / Unfollow {username}」と「Favorite / Unfavorite」（件数つき） |
| 本文 | Markdown を描画する。生の HTML は要素として描画せず、文字のまま出す（[XSS 対策](../concepts/xss.md)）。タグ一覧 |
| コメント | ログイン時は投稿フォーム（「Post Comment」。投稿後は空に戻す）。未ログイン時は「Sign in」へのリンク。コメントは新しい順。自分のコメントにだけ削除アイコン |

### SC-08 プロフィール

| 領域 | 内容 |
|---|---|
| ユーザー情報 | アバター、ユーザー名、bio（null なら何も表示しない）。本人なら「Edit Profile Settings」（`/settings` へのリンク）、他人なら「Follow / Unfollow {username}」 |
| タブ | My Articles（`/profile/:username`、`author=`）、Favorited Articles（`/profile/:username/favorites`、`favorited=`） |
| 一覧 | 記事のプレビューとページング |
| 存在しないユーザー | エラーを表示する（白い画面にしない） |

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

- 見た目は shadcn/ui の標準に寄せ、緑のブランド色は残す。RealWorld の Templates は土台にしなくなる。理由は [ADR-0042](../adr/0042-shadcn-ui-and-tailwind.md)。
- E2E は、CSS クラスや HTML の構造ではなく、役割とラベルで画面の要素を探す。見た目の載せ替えで E2E が落ちないように、載せ替えより先に直す。例外は次の2つ。
  - 役割とラベルで決められない範囲は、`data-testid` で探す。
  - XSS の E2E で、差し込まれた要素がないことを確かめるときは、要素と属性そのものを見る。
