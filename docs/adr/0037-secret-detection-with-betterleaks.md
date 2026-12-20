# ADR-0037 秘密の検出は Betterleaks で作業ツリーを調べ、`just check` で止める

- 状態: Accepted
- 日付: 2026-12-20

## 背景

鍵、パスワード、トークンが git の履歴に入ると、取り消せない。リポジトリは公開なので、push した時点で誰でも読める。守りは GitHub の既定の push protection だけで、リポジトリの中にはなかった。インフラの作業で、AWS や Cognito の値を扱うようになる。

`just check` に入れる検査は、リポジトリの中だけで結果が決まり、外に問い合わせないものにしている。

AI は検査を通すために、検査を弱めることがある。秘密の検出なら、行末に除外のコメントを足す、除外のファイルに足す、が当たる。

## 決定

- Betterleaks 2.0 を `mise.toml` で入れ、`just lint` で作業ツリーを `betterleaks fs .` で調べる。見つけたら `just check` が落ちる。
- 設定（`.betterleaks.toml`）と、除く値の一覧（`.betterleaksignore`）は、`just lint` で名指しする。Betterleaks はどちらも自動では読まないので、justfile が名指ししたファイルのほかは効かない。
- 誤検知は、`.betterleaksignore` に値の SHA-256 を書いて除く。場所ではなく値で除くので、行がずれても外れず、ファイルを丸ごと外すこともできない。
- 形でまとめて捨てられる誤検知は、`.betterleaks.toml` の `filter` で捨てる。今は `@example.com` で終わる値（テストのメールアドレス）だけ。テストにメールアドレスを足すたびに、値の一覧に足さずに済むようにするため。
- 行末のコメントでの除外（`betterleaks:allow`、`gitleaks:allow`）は、`--no-allow-signatures` で止める。除き方を2つのファイルに集め、差分で見つけやすくするため。
- 鍵が今も有効かを外に問い合わせる機能は、`--validate=false --analyze=false` で明示して止める。既定でも止まっているが、環境変数で入るため。
- パスで外すのは `.git/` と `.work/` だけにする。`.git/` は、fs では git のオブジェクトをファイルとして読んでしまう。`.work/` は git の管理外で、`just check` のログに残ったローカルの DB の接続先で落ちた。
- git の履歴は `just check` では調べない。入れた時点で、すべての参照の履歴を `betterleaks git .` で手で1回調べた。検出は57件で、どれも RealWorld から取り込んだ `spec/realworld/` のテストと文書のサンプルのパスワード（5種類）だった。秘密ではなく、今の作業ツリーにもないので、除く値の一覧には足していない。

入れた時点の誤検知は12件で、値は6種類だった。ローカルの Compose の PostgreSQL のユーザー名とパスワード（`conduit`）、テストの DB の接続先のパスワード（2種類）、テストのメールアドレス（3種類）。メールアドレスは `filter` で、ほかは値の一覧で除いた。

## 検討した案

- **gitleaks**: 単体のバイナリで、既定のルールの誤検知も少なかった（このリポジトリで0件）。しかし README で「feature complete。今後はセキュリティの修正だけ」と宣言していて、最後のリリースは 8.30.1（2026-03-21）。新しい種類の鍵の形が足されない。除外のファイル（`.gitleaksignore`）は `ファイル:ルール:行` で指定するので、行がずれると外れる。設定と除外のファイルは、置けば自動で読まれる。
- **secretlint**: npm の依存とルールのパッケージが増える。
- **TruffleHog**: 強みは、見つけた鍵が有効かを外に問い合わせること。外に問い合わせる検査は `just check` に入れない。ライセンスは AGPL-3.0。
- **detect-secrets**: 既存の検出を残すベースラインの仕組みが強み。このリポジトリには既存の検出がないので要らない。

## 影響

- 道具の版（[mise.toml](../../mise.toml)、[mise.lock](../../mise.lock)）、検査と版の確かめ（[justfile](../../justfile) の `lint` と `versions`）、設定と除く値の一覧（[.betterleaks.toml](../../.betterleaks.toml)、[.betterleaksignore](../../.betterleaksignore)）。
- 誤検知の除き方（[テストと品質ゲート](../concepts/testing.md)）、必要なもの（[README](../../README.md#ローカルでの動かし方)）。
