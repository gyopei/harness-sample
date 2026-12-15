---
id: T-0025
title: 画面のエラー表示をそろえる
type: feature
status: review
refs: []
---

# T-0025 画面のエラー表示をそろえる

## なぜやるか

API のエラーを、画面ごとに同じ決まりで表示する（[エラー処理と入力検証](../docs/concepts/errors.md#エラー処理)）。

## やること

- 422／409、操作中の 401、403／404、5xx と通信エラーの表示を、すべての画面でそろえる
- `error-handling.spec.ts` を移す。ログインと登録のフォームを前提にしたテストは削除する（[D-06](../docs/risks.md#技術的負債)）

## やらないこと

- なし

## 完了条件

- [ ] （検査）422／409、401、403／404、5xx と通信エラーの画面での表示を確かめる E2E がある

## メモ

前提: T-0020〜T-0024

### AI レビュー

- 判断したこと: 画面のデータの読み込みに失敗しても読み直さない（`retry: false`）。4xx は読み直しても変わらず、5xx と通信エラーでも読み直す間は約7秒何も出ないため。docs/concepts/errors.md に書いた
- 判断したこと: 操作中の 401 は、認証状態が `authenticated` の間に返ったものだけを扱う（apps/web/src/app/sign-out-on-unauthorized.ts）。起動時の決定の前の 401 は、起動時の `GET /api/user` に任せる
- 判断したこと: `/login` へは履歴を置き換えて移る。ログインが要る画面では RequireAuth も置き換えて移るので、`/login` が履歴に2つ積まれないようにするため
- 判断したこと: risks.md の D-04 の行を消し、D-02 と D-06 から `error-handling` を外した。docs/adr/0012-no-external-resources.md の D-04 への参照は、Accepted の ADR の本文なので直していない
- 手を付けなかった観点: 認証状態が決まる前に loader が 401 になると、`unauthenticated` に決まったあとも読み直さず、公開の画面に「Your session has expired」が残る（`/editor/<slug>` では `/login` にも移らない）。Cookie の Max-Age がセッションの期限と同じ7日（apps/api/src/http/cookies.ts:24）なので、Cookie が残ったまま API 側でセッションが使えなくなったときに限られる。作業者の判断で、このままにした
- 手を付けなかった観点: エラーの表示の E2E は、フォーム（記事の作成と更新、設定、コメント）とボタン（フォロー）の見え方を1つずつ確かめている。コメントの削除、記事の削除、お気に入り、ログアウトは、同じ部品のつなぎ込みなので E2E を置いていない
- 見ていない範囲: レビュー役は、api-fetch.ts（ステータスからエラーの種類への変換）、features の mutation の中身、React の書き方の規則ごとの照合を読んでいない
