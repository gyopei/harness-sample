---
id: T-0003
title: OpenAPI から型と Zod のスキーマを生成し、生成物のずれを検査する
type: harness
status: doing
refs: []
---

# T-0003 OpenAPI から型と Zod のスキーマを生成し、生成物のずれを検査する

## なぜやるか

API の型と入力検証のスキーマは OpenAPI から生成し、手で書かない（[ADR-0018](../docs/adr/0018-contract-first-openapi.md)、[ADR-0019](../docs/adr/0019-generated-types-and-hand-written-client.md)）。生成し忘れたまま main に入らないようにする。

## やること

- 生成の道具を選ぶ（[エラー処理と入力検証](../docs/concepts/errors.md#実装までの決定事項)）
- `packages/api-contract` に、`paths` の型と Zod のスキーマを生成する。生成のコマンドを `just` に足す
- 生成物が OpenAPI と合っていなければ `just check` で落とす
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 生成したスキーマを api と web で使うこと（使う側のチケットで行う）
- OpenAPI の中身の変更

## 完了条件

- [ ] （検査）`openapi.yml` を変えて生成し直さないと `just check` が落ち、生成し直すと通る
- [ ] （レビュー）道具を選んだ理由が、設計書か ADR に書いてある

## メモ
