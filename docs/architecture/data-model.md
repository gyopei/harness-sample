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
- ID は bigint の identity にし、api では JavaScript の number で扱う（2^53 を超えない前提）。comments の ID だけは、OpenAPI の `Comment.id` に合わせて integer にする。

## 索引

外部キーで逆から引くための索引のほかに、一覧の並びと、定期的な削除のための索引を置く。

- articles: 一覧の並び（`created_at DESC, id DESC`）と、著者での絞り込みとフィード（`author_id, created_at DESC`）
- comments: 記事ごとのコメントの一覧（`article_id, created_at DESC`）
- sessions: ユーザーのセッションをまとめて消すため（`user_id`）と、期限切れの行を定期的に消すため（`expires_at`）

## 一覧クエリの方針

一覧の表示に必要な情報（著者、タグ、お気に入りの件数、閲覧者から見た状態）を、記事ごとにクエリを投げずにまとめて取る（[ADR-0005](../adr/0005-orm-and-migration.md)）。フィードも、絞り込みの条件が違うだけで同じ流れになる。

- 条件（tag、author、favorited、フィード）で記事のIDを絞り、`created_at DESC, id DESC` で並べ、`LIMIT/OFFSET` をかける。
- 絞った記事について、tagList、favoritesCount、favorited、author.following をまとめて取得する（相関サブクエリか LATERAL JOIN。記事ごとにクエリを投げない）。
- 件数（articlesCount）は別のクエリで数える。
- `favoritesCount` を articles の列に持つ（非正規化）ことは、一覧が遅いと分かってから検討する。

設計書で書く `DESC` は、PostgreSQL の意味（NULL を先頭に並べる。`NULLS FIRST`）とする。Drizzle の `.desc()` は `NULLS LAST` の索引を作り、`ORDER BY ... DESC` と並びが合わずに並べ替えを省けないので、降順の索引には `NULLS FIRST` を明記する。

## マイグレーション

- スキーマは Drizzle ORM で TypeScript で定義し（`apps/api/src/db/schema.ts`。列、型、制約、索引の正本）、drizzle-kit で SQL のマイグレーションファイルを作る（`just gen-migration`。出力は `apps/api/drizzle/`）。SQL はレビューしてからコミットする（[ADR-0005](../adr/0005-orm-and-migration.md)）。スキーマを変えてマイグレーションを生成し忘れると、`just check` が落ちる（`apps/api/test/integration/migrations.test.ts`）。
- ローカルの DB には `just migrate` で流す。制約（一意、削除の連鎖、CHECK）は、マイグレーションを流したデータベースで結合テストが確かめる。
- Drizzle と drizzle-kit のバージョンは固定し、上げるときは API の結合テストで確かめる。
- 破壊的な変更（列の削除や名前の変更など）の扱いは、[運用開始](deployment.md#環境の一覧)の前後で変える。
  - 運用開始まで: そのまま入れてよい。切り戻しでスキーマと api が合わなくなったら、stg の DB を作り直してシードを入れ直す。
  - 運用開始のあと: expand / contract の2回のリリースに分ける。DB を新しいスキーマにしたまま、api を前のバージョンに戻せるようにするため（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。
- マイグレーションは api とは別の Lambda のエントリーで、デプロイの流れの中で実行する（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

- 記事の作成、更新とタグの付け替え（`article_tags` の `position` は tagList の順）は、1つのトランザクションで行う。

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
