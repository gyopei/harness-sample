---
id: T-0063
title: 秘密の漏えいを毎回のゲートで止める
type: harness
status: doing
refs: []
---

# T-0063 秘密の漏えいを毎回のゲートで止める

## なぜやるか

鍵、パスワード、トークンが git の履歴に入ると、取り消せない。リポジトリは公開なので、push した時点で誰でも読める。今は GitHub の既定の push protection だけで、リポジトリの中には守りがない。インフラの作業で、AWS や Cognito の値を扱うようになる。方向性は T-0062。

## やること

- 秘密を検出する道具を選び、`just check` に入れる。候補: gitleaks、secretlint
- 誤検知を除くときは、理由を書く
- 今のリポジトリ全体と git の履歴に、検出されるものがないかを確かめる

## やらないこと

- GitHub の secret scanning の設定を変えること（リポジトリに書けないため）

## 完了条件

- [x] （検査）秘密に見える値（例: AWS のアクセスキーの形）をファイルに置くと `just check` が落ち、消すと通る

## メモ

前提: T-0062

### AI レビュー

- 判断したこと: 道具は Betterleaks 2.0 にした。gitleaks は README で feature complete を宣言していて、新しい鍵の形が足されない。候補の比較は [ADR-0037](../docs/adr/0037-secret-detection-with-betterleaks.md)
- 判断したこと: 誤検知は、値の SHA-256（`.betterleaksignore`）か、形（`.betterleaks.toml` の `filter`、今は `@example.com`）で除く。行末のコメントでは除けない（`--no-allow-signatures`）
- 判断したこと: `filter` は末尾が `@example.com` の値を、メールアドレスの形でなくても捨てる。`conduit`、`secret` はどのファイルに出ても除かれる。`.gitignore` に入っていない `.env` も読む。どれもこのままにする（作業者、2026-12-20）
- 実装中に足した観点: 行末のコメントでの除外を止めた。Betterleaks の版を `just versions` で確かめる
- 履歴: すべての参照の 517 コミットを `betterleaks git .` で1回調べた。57件で、どれも `spec/realworld/` の RealWorld のサンプルのパスワード（5種類）。`just check` では履歴を調べない
- 手で確かめるときの注意: AWS の文書の例のキー `AKIAIOSFODNN7EXAMPLE` は既定のルールで許されていて、置いても落ちない。base32 にない文字（`8` など）を含む値も検出されない
- 気づいたが手を付けなかった観点: 検査の設定（`.betterleaks.toml`、`.betterleaksignore`、justfile の `lint` の行）を弱める変更は、機械では止めない。差分を人が見る。T-0066 の候補にも入っていない
- 見ていない範囲: `mise.lock` の Betterleaks のチェックサムが上流と合うか
