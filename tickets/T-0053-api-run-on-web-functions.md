---
id: T-0053
title: api を Web Functions で動かせるようにする（待ち受け、DB の IAM 認証、シークレットの読み込み、マイグレーションのエントリー）
type: api
status: proposed
refs: []
---

# T-0053 api を Web Functions で動かせるようにする（待ち受け、DB の IAM 認証、シークレットの読み込み、マイグレーションのエントリー）

## なぜやるか

api を Lambda Web Functions で動かす（T-0050）。Web Functions は、Node.js の HTTP サーバーをそのまま動かすので、Lambda のアダプターは作らない。ローカルとの違いは、待ち受けの指定、DB の認証、シークレットの読み込みだけになる。違いは設定とアダプターに閉じ込め、アプリのコードは動かす場所に依存させない（[api の構造](../docs/architecture/api.md#組み立て方)）。

## やること

- Web Functions が渡す待ち受けの指定で起動できるようにする。ローカルは今の `PORT` のまま
- DB に IAM 認証で接続できるようにする。接続のたびにトークンを作り、パスワードの代わりに使う。ローカルは今の `DATABASE_URL` のまま
- OIDC のクライアント ID とシークレットを、起動時に Secrets Manager から読む形にできるようにする（[設定とシークレット](../docs/concepts/operations.md#設定とシークレット)）
- マイグレーションを Lambda から1回流すエントリーを足す（イベントの関数として動かす）
- 自分のオリジンを、CloudFront が付ける `X-Forwarded-Host` から決める（[CSRF 対策](../docs/concepts/auth.md#csrf-対策)）。今の実装と食い違っていれば合わせる

## やらないこと

- CDK のコード（T-0058）
- web の変更（T-0054）

## 完了条件

- [ ] （検査）IAM 認証の設定のとき、DB への接続にトークンを作って使うことを確かめる単体テストがある
- [ ] （検査）AWS で動かす設定が足りないと起動しないことを確かめるテストがある
- [ ] （検査）ローカルの設定で、`just check` がこれまでどおり通る

## メモ

前提: T-0050

Web Functions は、起動から10秒以内に待ち受けを始める必要がある。Secrets Manager の読み込みと DB への最初の接続を、起動の中でするか、最初のリクエストでするかは、実装のときに決める。Aurora が一時停止から戻るのに15秒ほどかかる（R-05）。
