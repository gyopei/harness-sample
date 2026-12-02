# ADR-0020 Lambda の関数 URL は、CloudFront の OAC からだけ呼べるようにする

- 状態: Accepted
- 日付: 2026-12-02
- [ADR-0007](0007-aws-hosting.md) の「関数 URL に OAC は使わない」を変える

## 背景

Lambda の関数 URL はインターネットから直接呼べるので、CloudFront を通らないリクエストを拒否する必要がある。ADR-0007 では、OAC を使うと POST と PUT でクライアントが本文の SHA-256 を送る必要があるため、OAC を使わず、CloudFront が付ける秘密の値のヘッダー（`X-Origin-Verify`）を api で確かめることにした。
しかし、この秘密の値の置き場所と入れ替えの手順が決まっておらず、「シークレットは Lambda の環境変数に入れない」の方針（[ログ、設定、シークレット](../concepts/operations.md#設定とシークレット)）ともぶつかっていた。一方、[ADR-0019](0019-generated-types-and-hand-written-client.md) で、web の API の呼び出しを手で書く薄いラッパー1か所に集めたので、本文のハッシュを付ける処理は、そこに足すだけで済むようになった。

## 決定

- 関数 URL の認証を IAM 認証にし、CloudFront の OAC（署名は常に行う）からだけ呼べるようにする。署名のない直接の呼び出しは、Lambda が起動する前に AWS が拒否する。
- SPA は、POST と PUT で、本文（空でも）の SHA-256 を `x-amz-content-sha256` ヘッダーで送る。
- 秘密の値のヘッダー（`X-Origin-Verify`）と、それを api で照合する処理は持たない。
- OAC は `Authorization` ヘッダーを署名に使うので、api はこのヘッダーを使わない（認証は Cookie で行う）。

## 検討した案

- **秘密の値のヘッダーを続け、Secrets Manager に置く**: AWS が紹介している定番の形。ただ、秘密の値と、新旧を両方受け付ける2段階の入れ替えの手順を持ち続けることになる。値は CloudFront の設定から読める。直接の呼び出しでも Lambda が起動するので、課金とログが発生する。
- **API Gateway（HTTP API）**: 既定のエンドポイントも直接呼べ、独自ドメインがないと無効にできない。結局、秘密の値のヘッダーが要る。
- **Lambda Web Functions（2026年10月発表）**: OAC を使っても、クライアントが本文のハッシュを送らなくてよい。Hono をローカルと同じ Node.js のサーバーとして動かせる。ただ、VPC の中に置く設定が CDK でまだできず、待っている間もメモリの分が課金される。VPC の中に置けることと、使っていない時間の費用がほぼゼロであることが確かめられたら、乗り換えを検討する。

## 影響

- 関数 URL の公開のしかたを [デプロイ](../architecture/deployment.md#stgaws) に、直接の呼び出しを拒否する仕組みを [CSRF 対策](../concepts/auth.md#csrf-対策) に書いた。
- api/client が本文のハッシュを付けることを [web の構造](../architecture/web.md#ブロックの中身) に書いた。
- ローカルと CI は CloudFront を通らないので、ハッシュと署名の組み合わせは stg でしか確かめられない。stg のスモークテストに更新の操作を含める（[デプロイと切り戻し](../architecture/deployment.md#デプロイと切り戻し)）。
