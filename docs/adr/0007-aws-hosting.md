# ADR-0007 AWSでは CloudFront＋S3 と Lambda＋Aurora Serverless v2 で構成する

- 状態: Accepted
- 日付: 2026-12-01
- 一部を [ADR-0015](0015-lambda-ipv6-egress.md) で変更: 「Lambda から外への通信は要らない」
- 一部を [ADR-0020](0020-function-url-oac.md) で変更: 「関数 URL に OAC は使わない」
- 一部を [ADR-0021](0021-rollback-by-redeploy.md) で変更: 「切り戻しは、Lambda のバージョンとエイリアスで前のバージョンに戻す」

## 背景

AWS 上で、SPA、API、PostgreSQL を動かす。環境は stg だけを作り、費用は最小にしたい（[制約](../overview.md#組織的制約)）。使っていない時間にはほとんど費用がかからない構成にしたい。独自ドメインは用意しない。

## 決定

- SPA は S3 に置き、CloudFront（OAC）で配信する。
- API は Lambda で動かす。Hono のアプリはそのままにして、ローカルは Node.js のアダプター、AWS は Lambda のアダプターで動かす（[ADR-0004](0004-api-framework.md)）。Lambda は関数 URL で公開する。
- CloudFront で `/api/*` を Lambda の関数 URL に振り分け、SPA と API を同じオリジン（CloudFront の既定ドメイン）にする。CORS は使わない。
- 関数 URL に OAC は使わない。OAC を使うと、POST と PUT でクライアントが本文の SHA-256 を `x-amz-content-sha256` ヘッダーで送る必要があるため。代わりに、CloudFront が付ける秘密の値のヘッダーを api で確かめる（[CSRF 対策](../concepts/auth.md#csrf-対策)）。
- DB は Aurora Serverless v2（Aurora PostgreSQL 17.4 以上。0 ACU に対応するのはこの版から）。最小容量を 0 ACU にし、使われていない間は自動で一時停止させる。
- 開いたままの接続があると Aurora は一時停止しないので、DB 側で `idle_session_timeout` を設定し、使われていない接続を切る。
- Lambda は VPC の中に置き、Aurora に接続する。DB の認証は IAM 認証にし、接続用のトークンは Lambda の中で作る。そのため、Lambda から AWS のサービスへの通信が要らず、NAT Gateway も VPC エンドポイントも置かない（Cognito への通信は [ADR-0015](0015-lambda-ipv6-egress.md) で、IPv6 の出口を足した）。
- 環境は stg だけにする。prod は将来の拡張として、必要になったら追加する。
- 費用の見込み: 使っていない間は、ほぼ Aurora のストレージ（月 $0.12/GB）と S3 の分だけになる。動いている間は Aurora が 1 ACU で 1 時間 $0.15。Lambda は無料枠（月 100万リクエスト、40万 GB 秒）に収まる見込み。
- 金額は、AWS の価格表（東京リージョン、2026-11-27 公開版）の単価から1か月を730時間として計算した。

## 検討した案

- **ALB＋ECS Fargate＋RDS**: ローカルとの差が小さく、ECS のサーキットブレーカーで切り戻せる。しかし ALB（月 約 $18）、RDS db.t4g.micro（月 約 $18）、VPC エンドポイント（1つ・1 AZ あたり月 約 $10。4つを2つの AZ に置くと 約 $82）が、使っていない時間にもかかる。
- **ECS のタスクをパブリックサブネットに置いて、VPC エンドポイントをなくす**: 費用は下がるが、ALB と RDS の固定費（月 約 $36）とパブリック IPv4（1つ月 約 $3.7）が残る。
- **Lambda から Aurora の Data API を使い、VPC をなくす**: 構成はもっとも単純だが、ローカル（PostgreSQL への直接接続）と DB ドライバーが変わり、テストの前提がずれる。
- **RDS for PostgreSQL**: Aurora Serverless v2 のように 0 まで縮まず、一時停止しても7日で再開する。
- **API Gateway（HTTP API）**: 関数 URL で足りるので、要素を増やさない。

## 影響

- 止まっている状態からの最初のアクセスは遅い（Aurora の再開に約15秒、Lambda のコールドスタート）（[R-05](../risks.md#リスク)）。
- 切り戻しは、Lambda のバージョンとエイリアスで前のバージョンに戻す（[デプロイと切り戻し](../architecture/deployment.md#デプロイと切り戻し)）。
- ローカルは Node.js のサーバー、AWS は Lambda で動くので、アダプターの部分だけ動き方が違う。違いを小さく保つ組み立て方は [api の構造](../architecture/api.md#組み立て方) にある。
- 関数 URL はインターネットから直接呼べるので、CloudFront を通らないリクエストへの対策が要る（[CSRF 対策](../concepts/auth.md#csrf-対策)）。
