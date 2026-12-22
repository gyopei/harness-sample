---
id: T-0080
title: styles.css と Ionicons を消す
type: debt
status: proposed
refs: []
---

# T-0080 styles.css と Ionicons を消す

## なぜやるか

すべての画面を載せ替えると、取り込んだ `styles.css` と Ionicons は使われなくなる。

## やること

- `styles.css`、Ionicons、使わないフォントを消す
- [取り込み元の記録](../spec/realworld/UPSTREAM.md) の `styles.css` の行と、設計書に残った古い見た目の記述を直す
- `features` を機能別のフォルダに分けるかを、載せ替えたあとの見通しで決める

## やらないこと

- `features` を分ける作業。分けると決めたら別のチケットにする

## 完了条件

T-0076 で分かったことを受けて書く。書けたら、人が `todo` にする。

## メモ

前提: T-0077、T-0078、T-0079
