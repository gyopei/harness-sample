---
id: T-0030
title: HTTP層から DB のドライバーへの import を lint で禁じる
type: harness
status: proposed
refs: []
---

# T-0030 HTTP層から DB のドライバーへの import を lint で禁じる

## なぜやるか

[api の構造](../docs/architecture/api.md#層) の表では、HTTP層が DB に直接アクセスすることを lint で止めることになっている。今の lint は `drizzle-orm` を名前で禁じているだけで、Drizzle と組み合わせる DB のドライバー（`pg`、`postgres` など）を直接 import しても通る。ドライバーはまだ決まっていないので、決めたときに合わせて塞ぐ。

## やること

- Drizzle と組み合わせるドライバーが決まったら、HTTP層からそのドライバーへの import を禁じる

## やらないこと

- ドライバーを選ぶこと（DB のスキーマとマイグレーションのチケットで決める）

## 完了条件

- [ ] （検査）HTTP層から DB のドライバーを import すると `just lint` が落ち、消すと通る

## メモ

T-0001 の実装の AI レビューの指摘2から起こした。拒否リストで書くと、名前を挙げていないパッケージは通ってしまう。ドライバーを決めるときに、名前を並べる代わりに、HTTP層から使ってよい外部のパッケージを許すリストにするかを比べてもよい。
