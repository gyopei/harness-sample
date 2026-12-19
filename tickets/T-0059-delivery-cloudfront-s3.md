---
id: T-0059
title: 配信（S3、CloudFront、OAC、CloudFront Function、応答ヘッダー）を作り、Cognito のコールバックを結ぶ
type: harness
status: proposed
refs: [QS-03, QS-07]
---

# T-0059 配信（S3、CloudFront、OAC、CloudFront Function、応答ヘッダー）を作り、Cognito のコールバックを結ぶ

## なぜやるか

SPA と api を CloudFront の既定のドメインで同じオリジンにする（[デプロイ](../docs/architecture/deployment.md#stgaws)）。S3 と api には CloudFront からだけ届くようにする。CloudFront のドメインは立てるたびに変わるので、Cognito のコールバックもそのたびに結ぶ。

## やること

- web のビルドを置く S3 を作る。パブリックアクセスをすべて止め、TLS を必須にし、CloudFront の OAC からだけ読めるようにする。消すときに中身ごと消す
- CloudFront を作る
  - 既定の振り分けは S3、`/api/*` と `/healthz` は api の Web Function（OAC、キャッシュしない、Cookie と `Origin` を転送、ビューアーの `Host` は転送しない）
  - CloudFront Function で `X-Forwarded-Host` を付ける（[CSRF 対策](../docs/concepts/auth.md#csrf-対策)）
  - 応答ヘッダーのポリシーで CSP などを付ける（[XSS 対策](../docs/concepts/xss.md)）
- Cognito のアプリクライアントに、CloudFront のドメインのコールバックとログアウトの URL を結ぶ（循環しない形は T-0057 で決めたもの）

## やらないこと

- 独自ドメインと WAF（費用のため。[R-03](../docs/risks.md#リスク)）

## 完了条件

- [ ] （検査）S3 と api が CloudFront の OAC からだけ届くことを確かめる CDK のテストがある
- [ ] （検査）応答ヘッダーに CSP が付くことを確かめる CDK のテストがある

## メモ

前提: T-0058

既定のドメインの証明書では、ビューアーとの TLS の最小の版を選べない。独自ドメインを使わないので、受け入れる。
