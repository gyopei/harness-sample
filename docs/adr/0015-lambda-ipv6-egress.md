# ADR-0015 VPC の中の Lambda は、IPv6 で Cognito に接続する

- 状態: Accepted
- 日付: 2026-12-01
- [ADR-0007](0007-aws-hosting.md) の「Lambda から外への通信は要らない」を変える

## 背景

[ADR-0007](0007-aws-hosting.md) では、Lambda を VPC の中に置き、NAT Gateway も VPC エンドポイントも置かないと決めた。DB の IAM 認証は Lambda の中で完結するので、外への通信が要らなかったため。
[ADR-0014](0014-authentication-with-cognito.md) で Cognito を使うことにしたので、API が Cognito のトークンのエンドポイントと、鍵（JWKS）を呼ぶ必要ができた。
Cognito の PrivateLink（VPC エンドポイント）は、トークンのエンドポイントを含む OAuth の操作に対応していない（[Cognito の文書](https://docs.aws.amazon.com/cognito/latest/developerguide/vpc-interface-endpoints.html)）。

## 決定

- サブネットを IPv4 と IPv6 の両方を持つ形にし、Egress-only インターネットゲートウェイ（料金はかからない）を置く。Lambda は IPv6 の外向きの通信を有効にする。
- IPv6 の外向きの通信は、Lambda から始めるものだけを通す。外から始まる通信は、Egress-only インターネットゲートウェイが通さない。
- Cognito のユーザープールのドメインが IPv6 で届くことを、stg を最初に作るときに確かめる。届かなければ、下の「検討した案」の「コールバックだけを VPC の外の Lambda で受ける」に切り替える（[R-09](../risks.md#リスク)）。
- DNS では、`cognito-idp.ap-northeast-1.amazonaws.com`（discovery と JWKS）と `auth.ap-northeast-1.amazoncognito.com` に IPv6 のアドレスがあることを確認した（2026-12-01）。ユーザープール固有のドメインは、作るまで確かめられない。

## 検討した案

- **NAT Gateway**: 確実だが、使っていない時間にも月 $45 ほどかかる。
- **NAT インスタンス（小さな EC2）**: 月数ドルで済むが、EC2 の管理が増え、止まると通信できなくなる。
- **コールバックだけを VPC の外の Lambda で受ける**: その Lambda が Cognito とやり取りし、VPC の中の Lambda を呼び出してセッションを作る。外への通信の道は要らないが、関数が増え、流れも複雑になる。
- **API の Lambda を VPC の外に出し、DB には Data API で接続する**: ADR-0007 で見送った理由（ローカルと DB ドライバーが変わる）がそのまま残る。

## 影響

- VPC に Egress-only インターネットゲートウェイを置き、Lambda の IPv6 の外向きの通信を有効にする（[デプロイ](../architecture/deployment.md#stgaws)）。
- Lambda からインターネット（IPv6）に出られるので、外へのデータの持ち出しを防ぐ層が1つ減る（[R-10](../risks.md#リスク)）。
