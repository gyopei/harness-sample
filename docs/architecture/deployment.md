# デプロイ

どの環境で何を動かすか、変更をどう反映し、どう切り戻すかを示す。

## 環境の一覧

| 環境 | 目的 | 構成 | データ |
|---|---|---|---|
| local | 開発、テスト | Docker Compose（PostgreSQL、模擬の OIDC サーバー。E2E では api と web も）＋ ホストで動かす web と api（`just dev`） | シードデータ（[テストと品質ゲート](../concepts/testing.md)） |
| ci | PRごとの検証 | GitHub Actions 上で Compose の全サービスを起動 | テストのたびに作り直す |
| stg | 動かして確かめる | AWS（[ADR-0007](../adr/0007-aws-hosting.md)） | シードデータ。運用開始日: 未定 |

運用開始は、stg に消したくないデータを入れ始める時点を指す。これより前は、DB を作り直してシードを入れ直してよい。これより後は、データを残したままスキーマを変える（[マイグレーション](data-model.md#マイグレーション)）。

prod は作らない。必要になったら、stg と同じ CDK のコードを別の環境名でデプロイする形で追加する。

## local / ci

```mermaid
flowchart LR
  subgraph host[開発マシン / CIランナー]
    web["web<br/>Vite の開発サーバー"]
    api["api<br/>Node.js のアダプター"]
    subgraph compose[Docker Compose]
      pg[(PostgreSQL)]
      idp[mock-oauth2-server]
      subgraph full[full プロファイル（E2E）]
        webc["web<br/>nginx でビルドした web を配信"]
        apic["api<br/>Node.js のアダプター"]
      end
    end
  end
  web -- "/api をプロキシ" --> api --> pg
  api -- "OIDC（トークンの交換）" --> idp
  webc -- "/api と /healthz を転送" --> apic --> pg
```

- 開発中は web と api をホストで動かし、PostgreSQL と mock-oauth2-server だけを Compose で動かす（再読み込みを速くするため）。
- 開発中は Vite の proxy で `/api` を api に転送する。AWS と同じく同一オリジンになるので、CORSの設定はしない。
- ログインは、Compose の mock-oauth2-server（模擬の OIDC サーバー）で行う。
- `just check` は、ローカルでも CI でも、Compose の PostgreSQL と mock-oauth2-server を使って APIテスト（Vitest）を流す。そのあと、Compose の `full` プロファイルで web と api もコンテナで起動し、E2Eを流す。web はビルドしたものを配信し、`/api` と `/healthz` を api に転送する。api はビルドせず、作業ツリーのソースをそのまま動かす（[ADR-0009](../adr/0009-local-environment.md)、[ADR-0011](../adr/0011-api-test-with-vitest.md)）。

## stg（AWS）

```mermaid
flowchart TB
  user[ブラウザ]
  subgraph edge[エッジ]
    cf["CloudFront（既定ドメイン）<br/>+ CloudFront Function"]
  end
  subgraph region[ap-northeast-1]
    s3[("S3<br/>SPAの静的ファイル（OAC）")]
    url["Lambda 関数 URL（OAC）"]
    subgraph vpc[VPC（外への出口は IPv6 の Egress-only IGW だけ）]
      subgraph priv[プライベートサブネット x2]
        api["Lambda<br/>api、マイグレーション"]
        db[("Aurora Serverless v2<br/>PostgreSQL")]
      end
    end
    cw[CloudWatch Logs / Alarms]
    cog[Cognito ユーザープール<br/>（管理されたログイン画面）]
    sm[Secrets Manager]
  end
  user --> cf
  cf -- "既定の振り分け" --> s3
  cf -- "/api/*、/healthz" --> url --> api -- "IAM 認証" --> db
  api -.-> cw
  user -- ログイン --> cog
  api -- "IPv6" --> cog
  api -- "IPv6" --> sm
```

| 基盤の要素 | 置くもの | アーキテクチャ上の特徴 |
|---|---|---|
| CloudFront（既定ドメイン） | - | SPA と API を同じオリジンにする。`/api/*` はキャッシュせず、Cookie と `Origin` を転送する。CloudFront Function で、Origin の検証に使うヘッダーを付ける（[CSRF 対策](../concepts/auth.md#csrf-対策)） |
| S3 | web（ビルドした静的ファイル） | CloudFront からだけ読める（OAC） |
| Lambda | api（Lambda のアダプター）、マイグレーション用のエントリー | VPC の中に置き、関数 URL で公開する。関数 URL は IAM 認証にし、CloudFront の OAC からだけ呼べるようにする（[CSRF 対策](../concepts/auth.md#csrf-対策)、[ADR-0020](../adr/0020-function-url-oac.md)）。使われていなければ課金されない |
| Aurora Serverless v2 | db | 0 ACU まで縮み、使われていなければ自動で一時停止する。api は IAM 認証で接続し、パスワードを持たない |
| Cognito | - | ユーザープール（Essentials のプラン）。コールバックの URL に CloudFront のドメインを登録する。アプリクライアントはシークレットを持つ（PKCE も使う） |
| Secrets Manager | Cognito のアプリクライアントのシークレット | api が実行中に読む（[ログ、設定、シークレット](../concepts/operations.md#設定とシークレット)） |
| VPC | - | サブネットは IPv4 と IPv6 の両方。外への出口は Egress-only インターネットゲートウェイ（IPv6、Cognito と Secrets Manager への通信用）だけで、NAT も VPC エンドポイントも持たない（[ADR-0015](../adr/0015-lambda-ipv6-egress.md)） |

外から始まる通信は、Egress-only インターネットゲートウェイが通さない。WAF は、費用を抑えるために置かない。設定値（メモリ、同時実行数、容量の上限など）は CDK のコード（`infra/`）を正とする。理由は [ADR-0007](../adr/0007-aws-hosting.md)。

### 通信の経路

| チャネル | プロトコル | 内容 |
|---|---|---|
| ブラウザ → CloudFront `/` | HTTPS | SPAの静的ファイル（HTML、JS、CSS、フォント、アイコン、既定のアバター） |
| ブラウザ → CloudFront `/api/*` | HTTPS、JSON | REST API。CloudFront経由でLambdaの関数URLに転送する。SPAと同じオリジンになるので、CORSは不要 |
| ブラウザ → Cognito | HTTPS（画面の遷移） | 管理されたログイン画面。終わると `/api/auth/callback` に戻る |
| api → Cognito | HTTPS（IPv6） | 認可コードとトークンの交換、ID トークンを検証する鍵の取得 |
| api → Secrets Manager | HTTPS（IPv6） | クライアントシークレットの取得 |
| api → Aurora | PostgreSQL のワイヤープロトコル（TLS、IAM認証） | 永続化 |
| api → CloudWatch | - | ログ、メトリクス |

## デプロイと切り戻し

```mermaid
flowchart LR
  pr[PR] --> ci{CI: lint, 型, 単体, APIテスト, E2E}
  ci -- 合格 --> merge[mainにマージ]
  merge --> deploy["cdk deploy（stg）<br/>マイグレーション → api、web"]
  manual[手動実行] --> deploy
  deploy --> smoke{スモークテスト}
  smoke -- 失敗 --> back[最後に合格したコミットで cdk deploy をやり直す]
  smoke -- 合格 --> login[Cognito でのログインの確認<br/>失敗したら知らせる]
```

- GitHub Actions から OIDC で AWS のロールを引き受けてデプロイする。長期のアクセスキーは置かない。
- 環境の最初の構築も CDK で行い、手作業を残さない。
- マイグレーションの書き方と、破壊的な変更の扱いは [データモデル](data-model.md#マイグレーション) にある。
- 切り戻しは、最後にスモークテストに合格したコミットで `cdk deploy` をやり直す。api、web、インフラがまとめて前の状態に戻る。マイグレーションは戻さない（[マイグレーション](data-model.md#マイグレーション)）。理由は [ADR-0021](../adr/0021-rollback-by-redeploy.md)。
- スモークテストと、Cognito でのログインの確認の中身は [テストと品質ゲート](../concepts/testing.md) にある。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

### local / ci

- mock-oauth2-server のログイン画面で入力したユーザー名が、そのまま `sub` になる。事前にユーザーを登録しなくてよい。
- シードデータは api のスクリプト（`apps/api/seed/`）で投入する。

### stg

- Aurora は PostgreSQL 17.4 以上（0 ACU に対応する版）。開いたままの接続があると一時停止しないので、DB 側で `idle_session_timeout` を設定する。
- DB の IAM 認証のトークンは Lambda の中で作る。
- Secrets Manager には、通常のエンドポイント（IPv4 と IPv6 の両方に対応）に IPv6 で接続する。VPC エンドポイントは置かない（[R-09](../risks.md#リスク)）。
- api が使う DB ユーザーの作成は、管理者の認証情報を使って RDS Data API で行うカスタムリソースにする。

### インフラのコード

- AWS の構成は AWS CDK（TypeScript）で書き、`infra/` に置く。
- スタックは「ネットワーク（VPC）」「データ（Aurora）」「アプリ（Lambda）」「配信（S3、CloudFront）」に分ける。
- 環境名（今は `stg` だけ）を CDK のコンテキストで渡し、リソースの名前に含める。
- マイグレーションは `cdk deploy` の中で、api の Lambda を更新する前に実行する（CDK の Trigger など、実装のときに決める）。
- 最後にスモークテストに合格したコミットは、GitHub Actions の側で記録する。記録のしかた（GitHub の環境のデプロイの記録、タグなど）と、そのコミットのビルド結果を残して切り戻しを速くするかは、実装のときに決める。
- PR では `cdk diff` の結果をコメントに出す。CDK のバージョンを上げるときも、`cdk diff` で差分を確かめる。

理由は [ADR-0008](../adr/0008-iac.md)。
