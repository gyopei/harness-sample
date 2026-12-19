---
id: T-0054
title: web から x-amz-content-sha256 を送るのをやめる
type: feature
status: proposed
refs: []
---

# T-0054 web から x-amz-content-sha256 を送るのをやめる

## なぜやるか

web は、Lambda の関数 URL の OAC のために、POST と PUT でリクエストボディの SHA-256 を `x-amz-content-sha256` で送っている（[ADR-0020](../docs/adr/0020-function-url-oac.md)）。api を Lambda Web Functions で動かすと、OAC を使ってもこのヘッダーは要らなくなる（T-0050）。クラウドの都合がアプリのコードに入っているので、消す。

## やること

- `apps/web/src/api/client/` の、本文のハッシュを付ける処理と、そのテストを消す
- web の構造の設計書に残っていれば消す（T-0050 で直していなければ）

## やらないこと

- api の変更

## 完了条件

- [ ] （検査）更新系のリクエストに `x-amz-content-sha256` が付かないことを確かめるテストがある

## メモ

前提: T-0050
