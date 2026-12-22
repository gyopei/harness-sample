---
id: T-0075
title: E2E で配信する web に CSP のヘッダーを付ける
type: harness
status: todo
refs: [QS-03]
---

# T-0075 E2E で配信する web に CSP のヘッダーを付ける

## なぜやるか

[XSS 対策](../docs/concepts/xss.md) は、スクリプト、スタイル、フォント、画像を `'self'` に限ると決めている。しかし、E2E で web を配信する nginx（[nginx.conf](../apps/web/nginx.conf)）は CSP のヘッダーを付けていない。
これから入れる部品が `<style>` を差し込んでも、今はデプロイするまで気づけない。部品を入れる前に、手元と CI で違反が分かるようにする。

## やること

- `nginx.conf` の応答に、XSS 対策で決めた CSP を付ける
- E2E で、CSP の違反が起きたらテストを落とす
- XSS 対策と [テストと品質ゲート](../docs/concepts/testing.md) に、CSP を E2E でも確かめることを書く

## やらないこと

- CloudFront の応答ヘッダー（T-0059）。T-0059 は、ここで決めた CSP の値に合わせる
- 開発サーバー（Vite）への CSP。開発中の画面の更新のために `<style>` を差し込むため

## 完了条件

- [ ] （検査）E2E で開くページの応答に CSP のヘッダーが付くことを確かめるテストがある
- [ ] （検査）画面に `<style>` を差し込むと `just e2e` が落ち、外すと通る

## メモ

前提: T-0073

今の画面が CSP に違反していないかは確かめていない。違反が見つかったら、CSP を緩めずに画面を直す。
