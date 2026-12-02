# データモデル

APIの入出力の正本は [OpenAPI](../../packages/api-contract/openapi.yml)。この文書は、それを支える PostgreSQL のテーブル設計を示す。

## ER図

```mermaid
erDiagram
  users ||--o{ sessions : "持つ"
  users ||--o{ articles : "書く"
  users ||--o{ comments : "書く"
  users ||--o{ favorites : "付ける"
  users ||--o{ follows : "follower"
  users ||--o{ follows : "followee"
  articles ||--o{ comments : "持つ"
  articles ||--o{ favorites : "付けられる"
  articles ||--o{ article_tags : "持つ"
  tags ||--o{ article_tags : "使われる"

  users {
    bigint id PK
    text idp_subject UK "IdPのsub"
    text username UK
  }
  sessions {
    bytea id_hash PK "セッションIDのハッシュ"
    bigint user_id FK
  }
  follows {
    bigint follower_id PK,FK
    bigint followee_id PK,FK
  }
  articles {
    bigint id PK
    text slug UK
    bigint author_id FK
  }
  tags {
    bigint id PK
    text name UK
  }
  article_tags {
    bigint article_id PK,FK
    bigint tag_id PK,FK
  }
  favorites {
    bigint user_id PK,FK
    bigint article_id PK,FK
  }
  comments {
    integer id PK
    bigint article_id FK
    bigint author_id FK
  }
  login_attempts {
    bytea id_hash PK "ログインCookieのIDのハッシュ"
  }
```

テーブル、関係、キーだけを示す。login_attempts は、ログインを始めてから IdP から戻るまでの照合値を一時的に持つテーブルで、ほかのテーブルとは関係を持たない。

## 制約の置き場所

- 列の長さの上限は、DB では持たず（`text` にする）、API の入力検証で制限する。上限の値は [OpenAPI](../../packages/api-contract/openapi.yml) の `maxLength` を正とする。
- 一意性、外部キー、削除の連鎖（ON DELETE CASCADE）は DB の制約で守る。

## 一覧クエリの方針

一覧の表示に必要な情報（著者、タグ、お気に入りの件数、閲覧者から見た状態）を、記事ごとにクエリを投げずにまとめて取る（[ADR-0005](../adr/0005-orm-and-migration.md)）。フィードも、絞り込みの条件が違うだけで同じ流れになる。

- 条件（tag、author、favorited、フィード）で記事のIDを絞り、`created_at DESC, id DESC` で並べ、`LIMIT/OFFSET` をかける。
- 絞った記事について、tagList、favoritesCount、favorited、author.following をまとめて取得する（相関サブクエリか LATERAL JOIN。記事ごとにクエリを投げない）。
- 件数（articlesCount）は別のクエリで数える。
- `favoritesCount` を articles の列に持つ（非正規化）ことは、一覧が遅いと分かってから検討する。

## マイグレーション

- スキーマは Drizzle ORM で TypeScript で定義し、drizzle-kit で SQL のマイグレーションファイルを作る。SQL はレビューしてからコミットする（[ADR-0005](../adr/0005-orm-and-migration.md)）。
- Drizzle と drizzle-kit のバージョンは固定し、上げるときは API の結合テストで確かめる。
- 破壊的な変更（列の削除や名前の変更など）の扱いは、[運用開始](deployment.md#環境の一覧)の前後で変える。
  - 運用開始まで: そのまま入れてよい。切り戻しでスキーマと api が合わなくなったら、stg の DB を作り直してシードを入れ直す。
  - 運用開始のあと: expand / contract の2回のリリースに分ける。DB を新しいスキーマにしたまま、api を前のバージョンに戻せるようにするため（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。
- マイグレーションは api とは別の Lambda のエントリーで、デプロイの流れの中で実行する（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

### テーブル定義

#### users

| 列 | 型 | NULL | 制約・既定値 | 備考 |
|---|---|---|---|---|
| id | bigint | × | identity | |
| idp_subject | text | × | UNIQUE | IdP の ID トークンの `sub`。ユーザーを特定するキー |
| username | text | × | UNIQUE | 大文字・小文字を区別する。作り方は [api の構造](api.md#業務のルール) |
| email | text | × | | ID トークンの `email` の写し。ログインのたびに更新する。一意かどうかは IdP が保証する |
| bio | text | ○ | | |
| created_at / updated_at | timestamptz | × | `now()` | |

#### sessions

| 列 | 型 | NULL | 制約・既定値 | 備考 |
|---|---|---|---|---|
| id_hash | bytea | × | PK | セッションIDの SHA-256。ID そのものは保存しない（[認証と認可](../concepts/auth.md#方針)） |
| user_id | bigint | × | FK users ON DELETE CASCADE。INDEX | ユーザーのセッションをまとめて削除するのに使う |
| created_at | timestamptz | × | `now()` | |
| last_seen_at | timestamptz | × | `now()` | 更新は1時間に1回まで。14日より前なら無効 |
| expires_at | timestamptz | × | | 作成から7日後。INDEX（期限切れの行を定期的に削除する） |

有効かどうかの条件: `expires_at > now() AND last_seen_at > now() - interval '14 days'`（[認証と認可](../concepts/auth.md#方針)）。

#### login_attempts

ログインを始めてから、IdP から戻ってくるまでの照合用の値（[認証と認可](../concepts/auth.md#セッション)）。

| 列 | 型 | NULL | 制約・既定値 | 備考 |
|---|---|---|---|---|
| id_hash | bytea | × | PK | `__Host-login` の Cookie の ID（32バイトの乱数）の SHA-256 |
| state / nonce / code_verifier | text | × | | OIDC の照合用の値 |
| expires_at | timestamptz | × | | 作成から10分後。コールバックで使ったら行を消す。期限切れの行は定期的に削除する |

#### follows

| 列 | 型 | NULL | 制約 |
|---|---|---|---|
| follower_id | bigint | × | FK users ON DELETE CASCADE。PK（follower_id, followee_id） |
| followee_id | bigint | × | FK users ON DELETE CASCADE。INDEX |
| created_at | timestamptz | × | `now()` |

CHECK（follower_id <> followee_id）で、自分自身のフォローを禁止する。

#### articles

| 列 | 型 | NULL | 制約 |
|---|---|---|---|
| id | bigint | × | identity |
| slug | text | × | UNIQUE |
| title / description / body | text | × | |
| author_id | bigint | × | FK users ON DELETE CASCADE |
| created_at / updated_at | timestamptz | × | `now()` |

インデックス: `(created_at DESC, id DESC)`、`(author_id, created_at DESC)`

#### tags / article_tags

| テーブル | 列 | 制約 |
|---|---|---|
| tags | id bigint identity、name text | name UNIQUE |
| article_tags | article_id、tag_id、position smallint | PK（article_id, tag_id）。article_id は ON DELETE CASCADE。INDEX（tag_id, article_id） |

`position` は `tagList` の入力順を保つために使う（[OpenAPI](../../packages/api-contract/openapi.yml) の Article の `tagList`）。記事の作成・更新と、タグの付け替えは1つのトランザクションで行う。

#### favorites

| 列 | 型 | 制約 |
|---|---|---|
| user_id | bigint | FK users ON DELETE CASCADE。PK（user_id, article_id） |
| article_id | bigint | FK articles ON DELETE CASCADE。INDEX |
| created_at | timestamptz | `now()` |

#### comments

| 列 | 型 | NULL | 制約 |
|---|---|---|---|
| id | integer | × | identity（OpenAPI の `Comment.id` が integer のため） |
| article_id | bigint | × | FK articles ON DELETE CASCADE。INDEX（article_id, created_at DESC） |
| author_id | bigint | × | FK users ON DELETE CASCADE |
| body | text | × | |
| created_at / updated_at | timestamptz | × | `now()` |

### APIのフィールドとの対応

OpenAPI のスキーマの全フィールドが、どこから来るかを示す。

| スキーマ | フィールド | 出どころ |
|---|---|---|
| User | email, username, bio | users の同名の列 |
| Profile | username, bio | users |
| Profile | following | 算出: 閲覧者がいて、follows に（閲覧者, 対象）の行があれば true |
| Article | slug, title, description, body | articles。一覧APIでは body を返さない |
| Article | tagList | 算出: article_tags と tags を position の順に結合 |
| Article | createdAt, updatedAt | articles.created_at / updated_at（ISO 8601） |
| Article | favorited | 算出: 閲覧者がいて、favorites に（閲覧者, 記事）の行があれば true |
| Article | favoritesCount | 算出: favorites の記事ごとの件数 |
| Article | author | Profile と同じ（記事の著者） |
| Comment | id, body, createdAt, updatedAt | comments |
| Comment | author | Profile と同じ（コメントの投稿者） |
| Multiple Articles | articlesCount | 算出: ページングをかける前の、条件に合う件数 |
| （Cookie） | `__Host-session` | sessions.id_hash（IDのハッシュ）。JSON の応答には含めない |
