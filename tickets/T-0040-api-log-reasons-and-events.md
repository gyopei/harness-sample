---
id: T-0040
title: api のログを、1リクエスト1行に理由とイベントを集める形に見直す
type: api
status: proposed
refs: []
---

# T-0040 api のログを、1リクエスト1行に理由とイベントを集める形に見直す

## なぜやるか

T-0010 で、ログのあるべき姿を調べた（作業者、2026-12-09）。今の api のログは、1リクエスト1行（`requestId`、ルート、ステータス、処理時間、ユーザーID）と、500 のときの別の error の行だけで、次のものが足りない。

- 4xx の理由が残らない。422 のどの項目か、401 が `is missing` か `is invalid` か、403 が Origin か、はステータスからしか分からない
- 認証のイベント（ログインの成功と失敗、CSRF での拒否、無効なセッション）がない。OWASP の Logging Cheat Sheet は、認証の成功と失敗を必ず記録するとしている
- レベルを使い分けていない。4xx も 2xx と同じ info
- 500 のときに行が2本に分かれ、`requestId` でつなぐ必要がある。アプリのバージョンも出していない

調べた資料: Stripe の canonical log lines、AWS Prescriptive Guidance の Logging best practices と Event attributes、OWASP Logging Cheat Sheet、OpenTelemetry の exceptions in logs。

## やること

- 1リクエスト1行に、エラーのキー（値ではなく）、認証のイベント、アプリのバージョンを足す
- 500 のエラーを同じ行に入れるか決める
- レベルを決める（5xx は error、4xx は warn か info）
- [ログと可観測性](../docs/concepts/operations.md#ログと可観測性) を書き直す

## やらないこと

- ログの保存期間とアクセスの制御（AWS の環境の作業）

## 完了条件

- [ ] （検査）4xx の行に、エラーのキーが出ることを確かめるテストがある
- [ ] （検査）ログインの成功と失敗が、ログに出ることを確かめるテストがある

## メモ

前提: T-0010（想定外のエラーのログから秘密を除く関数 `withoutSecretParams` を、1行にまとめるときにも使う）

T-0010 の作業中に、作業者の指示で起こした。
