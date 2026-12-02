# ADR-0006 認証はサーバー側セッションにし、セッションIDを HttpOnly Cookie で渡す

- 状態: Superseded by [ADR-0014](0014-authentication-with-cognito.md)
- 日付: 2026-12-01

## 背景

取り込んだ RealWorld の仕様は、JWT を `localStorage` に保存し、`Authorization: Token <jwt>` ヘッダーで送る方式だった。この方式は、どの言語の実装でも同じE2Eを流せるように選ばれたもので、セキュリティ上の推奨ではない。

- OWASP HTML5 Security Cheat Sheet: セッション識別子を localStorage に保存してはいけない。JavaScript から常に読めるため。
- RFC 10017（OAuth 2.0 for Browser-Based Applications, BCP、2026年8月）§7.1: フロントとAPIが同じドメインにある構成では、アクセストークンを使わず、サーバー側の Cookie セッションで認証状態を管理すればよい。

本PJは CloudFront で SPA と API を同一オリジンにしている（[ADR-0007](0007-aws-hosting.md)）ので、§7.1 の構成にあたる。仕様は本PJの持ち物なので変更できる（[ADR-0002](0002-vendor-upstream-spec.md)）。

## 決定

- **セッション**: ログインと登録のときに、推測できないランダムなセッションID（32バイト）を発行する。DB の `sessions` テーブルには、ID の SHA-256 ハッシュ、ユーザーID、有効期限、最終アクセス日時を保存する。
- **有効期限**: 最大7日。14日を超えて使われなかったセッションは無効にする。認証のたびに最終アクセス日時を更新する（書き込みは1時間に1回まで）。
- **Cookie**: `__Host-session=<id>; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=604800`。RFC 10017 §6.1.3.2 の要件（Secure と HttpOnly は MUST、SameSite=Strict、Path=/、Domain なし、接頭辞は SHOULD）に合わせる。接頭辞は、ブラウザの対応が広い `__Host-` を使う。
- **CSRF 対策**: SameSite=Strict と同一オリジンに加え、更新系（POST、PUT、DELETE）では `Origin` ヘッダーが自分のオリジンと一致することを確かめる。一致しなければ 403 を返す。
- **ログアウト**: `POST /api/users/logout` で DB のセッションを削除し、Cookie を失効させる。
- **セッションIDの再発行**: ログインのたびに新しいIDを発行する（セッション固定攻撃への対策）。パスワードを変えたときは、そのユーザーの他のセッションをすべて削除する。
- **パスワード**: argon2id でハッシュ化する。ログインに失敗したときは、ユーザーがいない場合もパスワードが違う場合も同じ応答を返す。
- **JWT は使わない。**

## 検討した案

- JWT を localStorage に保存する（RealWorld の方式）: XSS でトークンを盗まれ、攻撃者の環境で使われる。OWASP も RFC 10017 も推奨していない。
- JWT を HttpOnly Cookie に入れる（ステートレス）: 盗まれにくさは同じ。ただし、ログアウトしてもトークンを失効できず、失効させるには拒否リストが要る。同一オリジンの構成では、ステートレスにする利点が小さい。
- 短命のアクセストークンをメモリに、リフレッシュトークンを HttpOnly Cookie に置く: APIが別ドメインにある場合の折衷案。本PJでは複雑になるだけ。
- BFF（OAuth を使う構成）: 外部のIDプロバイダーを使わないので不要。

## 影響

- XSS があっても、セッションIDを盗まれて攻撃者の環境で使われることはない。ただし、XSS が起きている間に、ユーザーのブラウザからリクエストを送られることは防げない（RFC 10017 §8）。そのため、[XSS 対策](../concepts/xss.md)（サニタイズ、CSP）はそのまま必要。
- ログアウトや強制失効を、DB の行を消すだけで実現できる。
- 認証のたびに DB を1回引く。主キーでの検索なので、負荷は小さい。
- 取り込んだ RealWorld の仕様と互換でなくなる。具体的には、API契約、Hurl のテスト、E2E のうち `localStorage` とトークンを直接扱う部分。移植や書き直しの作業は [技術的負債](../risks.md#技術的負債) で管理する。
- ローカル開発は `http://localhost` で動かす。主要なブラウザは localhost を安全なコンテキストとして扱うので、`Secure` 付きの Cookie を使える。
