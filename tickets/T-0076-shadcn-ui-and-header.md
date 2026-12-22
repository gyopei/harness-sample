---
id: T-0076
title: Tailwind CSS と shadcn/ui を入れ、ヘッダーを載せ替える
type: feature
status: todo
refs: [QS-03]
---

# T-0076 Tailwind CSS と shadcn/ui を入れ、ヘッダーを載せ替える

## なぜやるか

残りの画面を載せ替える前に、部品の取り込み方、今の `styles.css` との併存、CSP の下での動作を、小さい範囲で確かめる。ヘッダーは全画面に出て、リンク、アイコン、アバターを使うので、試す対象にする。

## やること

- Tailwind CSS と shadcn/ui の設定を入れる。緑のブランド色を CSS の変数で指定し、使わない変数（ダークモード、グラフ、サイドバー）は入れない
- 部品を足すコマンドを justfile に足す。取り込んだコードを読んでからコミットすることを説明に書く
- ヘッダーに必要な部品だけを `components/ui` に取り込み、ヘッダーを載せ替える。アバターは複数の画面で使うので `components` の部品にする
- 載せ替えていない画面が崩れないように、`styles.css` と Tailwind の基本のスタイルの優先順位を決める
- 取り込んだ部品が、ブロックの依存の lint、型検査、整形を通るようにする
- web の構造の「実装までの決定事項」から、実装したことを本文に移す

## やらないこと

- ヘッダーのほかの画面の載せ替え（T-0077〜T-0079）
- 使う予定だけの部品の先回りした取り込み
- ダークモード

## 完了条件

- [ ] （検査）ヘッダーの E2E が、CSP の付いた配信で違反なしに通る
- [ ] （検査）`components/ui` から `features` や `api/client` を import すると `just lint` が落ち、直すと通る
- [ ] （レビュー）載せ替えていない画面の見た目が崩れていない
- [ ] （レビュー）狭い画面幅でもヘッダーが使える

## メモ

前提: T-0073、T-0074、T-0075

確かめた公式資料（2026-12-22）:

- [手動での導入](https://ui.shadcn.com/docs/installation/manual): `shadcn`、`class-variance-authority`、`cn`、`lucide-react`、`tw-animate-css` を入れ、import の別名を設定する。例にある `src/lib` は今のブロックになく、置くと lint（`boundaries/no-unknown-files`）が落ちるので、置き場所を決める
- [Base UI の CSP](https://base-ui.com/react/utils/csp-provider): `<style>` を差し込むのは ScrollArea と、一部の設定の Select。どちらも使う予定はない。使うときは `disableStyleElements` を付ける

取り込む部品のコードは npm のパッケージではないので、pnpm の依存の守り（[ADR-0039](../docs/adr/0039-dependency-supply-chain-with-pnpm-settings.md)）がかからない。差分を人が読む。
