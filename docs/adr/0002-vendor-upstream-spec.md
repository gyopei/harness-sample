# ADR-0002 RealWorldの仕様を出発点として取り込み、自分たちの仕様として持つ

- 状態: Accepted
- 日付: 2026-12-01

## 背景

ある程度整った仕様（API契約、画面、テスト）を一から用意するのは手間がかかる。そこで RealWorld の仕様を材料として使う。
ただし RealWorld を使うのは手間を省くためであって、従う義務があるからではない。本PJの技術方針によって、仕様を変えることは十分ありうる。

## 決定

- RealWorld の `specs/`、仕様の説明文、共通テーマ、LICENSE を `spec/realworld/` に取り込む。取り込んだコミットは [UPSTREAM.md](../../spec/realworld/UPSTREAM.md) に出どころとして記録する。
- 取り込んだ時点から、これらは**本PJの持ち物**とする。自由に編集、削除、別の形式への移植をしてよい。
- 正本は次のとおり。
  - API契約: [`packages/api-contract/openapi.yml`](../../packages/api-contract/openapi.yml)（取り込んだものを移し、本PJで保守する）
  - 振る舞いの細部: 本PJのテスト（API契約テストとE2E。[ADR-0011](0011-api-test-with-vitest.md)）
  - 設計の意図: `docs/` の設計書
- 仕様を変えるときは、OpenAPI、テスト、設計書を同じPRで変える。
- RealWorld 本家の更新は追いかけない。参考になる変更があれば、個別に取り込む。

## 検討した案

- RealWorld を変えてはいけない正本として扱う: 本PJの技術方針で仕様を変えられなくなる。題材を使う目的（手間を省く）と合わない。
- 仕様を設計書の本文に書き写す: 二重管理になり、ずれる原因になる。

## 影響

- RealWorld の他の実装と互換かどうかは保証しなくなる。互換を崩したところは、ADR と [OpenAPI](../../packages/api-contract/openapi.yml) に記録する。
