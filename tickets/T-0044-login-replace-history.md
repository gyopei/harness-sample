---
id: T-0044
title: ログイン画面から IdP へ戻るとホームに戻れない
type: debt
status: review
refs: []
---

# T-0044 ログイン画面から IdP へ戻るとホームに戻れない

## なぜやるか

ホームから Sign in を押して IdP のログイン画面に移り、少し待ってからブラウザバックをすると、
ホームに戻れずに IdP の画面に戻ってくる。

原因: `LoginPage` が `window.location.assign("/api/auth/login")` を使っているため、
`/login` が履歴に残る。IdP からブラウザバックすると `/login` に戻り、
`useEffect` が再び発火して IdP へ再転送される。ホームが一瞬見えるのは bfcache の復元による。

## やること

- `LoginPage` の `window.location.assign` を `window.location.replace` に変える
  （`/login` を履歴から置き換えるので、IdP からバックすると `/` に戻る）

## やらないこと

- `/login?error=login_failed` のエラー表示の変更

## 完了条件

- [ ] （検査）IdP からブラウザバックするとホームに戻れることを確かめる E2E がある

## メモ

T-0022 のローカル確認中に発見。
