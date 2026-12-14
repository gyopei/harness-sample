---
id: T-0045
title: web の features に UI を置けるようにし、画面ではない部品を pages から移す
type: debt
status: proposed
refs: []
---

# T-0045 web の features に UI を置けるようにし、画面ではない部品を pages から移す

## なぜやるか

web の features は、TanStack Query の読み込みの定義と更新の処理だけを持ち、UI を持たない。
components は、どのブロックにも依存できない（[web の構造](../docs/architecture/web.md#ブロック)）。
そのため、API や認証状態を使い、複数の画面で使う UI を置く場所がない。
T-0023 で、お気に入りとフォローのボタン（`pages/social-buttons.tsx`）と記事の一覧（`pages/article-list.tsx`）を pages に置いた。
画面のファイルが、画面ではない pages のファイルを import している。

一般的な構成では、こうした UI は機能のまとまりに、API の呼び出しと一緒に置く。
bulletproof-react は `features/<機能>/components` に置き（[Project Structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)）、
Feature-Sliced Design は features の層の `ui` に置く（[Layers](https://feature-sliced.design/docs/reference/layers)）。
どちらも、何にも依存しない共有の部品は、今の components と同じように扱う。

置き場所のない部品は、今は2ファイルだけで、移す費用は小さい。増える前に直す。

## やること

- features に UI を置けるようにする。lint の依存の向き（features から components と auth へ）を足す
- `pages/social-buttons.tsx` と `pages/article-list.tsx` を features に移す
- web の構造（ブロックの図と表、「実装までの決定事項」のブロックの中身）を直す
- 依存の向きを変える判断を ADR に残す（[ADR-0010](../docs/adr/0010-spa-stack.md) のブロックの分け方を変えるため）

## やらないこと

- widgets の層は足さない
- `pages/home-search.ts` と `pages/article-comments.ts` は動かさない。どちらも1つの画面だけが使う

## 完了条件

- [ ] （検査）`just check` が通り、お気に入りとフォローのボタンと記事の一覧が features にある
- [ ] （検査）features が components と auth を import でき、components はどのブロックも import できないことを、lint のテストで確かめる

## メモ

前提: T-0023

T-0023 の作業中に、作業者と議論して起こした。
