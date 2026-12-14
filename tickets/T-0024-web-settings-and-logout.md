---
id: T-0024
title: 設定画面とログアウトを作る
type: feature
status: doing
refs: [F-03, F-04, SC-04, D-04, D-06]
---

# T-0024 設定画面とログアウトを作る

## なぜやるか

SC-04 の画面。[SC-04 設定](../docs/architecture/screens.md#sc-04-設定)。

## やること

- ユーザー名と bio の更新。メールアドレスは表示だけ
- ログアウト（IdP のログアウトを経由する）
- `settings.spec.ts`、`null-fields.spec.ts`、`auth.spec.ts` のログアウトのテストを移す。画像の設定とメールアドレス・パスワードの変更のテストは削除し、アバターは常に `default-avatar.svg` であることを確かめる
- SELECTORS.md から `input[name="image"]` と画像の約束を消す
- [リスクと技術的負債](../docs/risks.md) の D-04 と D-06 から E2E の部分を消す。残りがなければ行を消す

## やらないこと

- なし

## 完了条件

- [ ] （検査）bio の更新、アバターが常に既定の画像であること、null の項目の表示、ログアウトを確かめる E2E がある
- [ ] （レビュー）削除したテストと、その理由（D-04、D-06）が PR に書いてある

## メモ

前提: T-0010, T-0019
