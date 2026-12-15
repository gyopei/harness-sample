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

一覧の表示に必要な情報（著者、タグ、お気に入りの件数、閲覧者から見た状態）を、記事ごとにクエリを投げずにまとめて取る（[ADR-0005](../adr/0005-orm-and-migration.md)）。フィードも、絞り込みの条件が違うだけで同じ流れになる。記事の件数によらずクエリの数が変わらないことは、結合テストで確かめる。

`favoritesCount` を articles の列に持つ（非正規化）ことは、一覧が遅いと分かってから検討する。

## マイグレーション

- スキーマは Drizzle ORM で TypeScript で定義し（`apps/api/src/db/schema.ts`。列、型、制約、索引の正本）、drizzle-kit で SQL のマイグレーションファイルを作る（`just gen-migration`。出力は `apps/api/drizzle/`）。SQL はレビューしてからコミットする（[ADR-0005](../adr/0005-orm-and-migration.md)）。スキーマを変えてマイグレーションを生成し忘れると、`just check` が落ちる（`apps/api/test/integration/migrations.test.ts`）。
- ローカルの DB には `just migrate` で流す。制約（一意、削除の連鎖、CHECK）は、マイグレーションを流したデータベースで結合テストが確かめる。
- Drizzle と drizzle-kit のバージョンは固定し、上げるときは API の結合テストで確かめる。
- 破壊的な変更（列の削除や名前の変更など）の扱いは、[運用開始](deployment.md#環境の一覧)の前後で変える。
  - 運用開始まで: そのまま入れてよい。切り戻しでスキーマと api が合わなくなったら、stg の DB を作り直してシードを入れ直す。
  - 運用開始のあと: expand / contract の2回のリリースに分ける。DB を新しいスキーマにしたまま、api を前のバージョンに戻せるようにするため（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。
- マイグレーションは api とは別の Lambda のエントリーで、デプロイの流れの中で実行する（[デプロイと切り戻し](deployment.md#デプロイと切り戻し)）。
