---
id: T-0007
title: E2E の土台を作り、web と api と DB を通した health の E2E を通す
type: harness
status: doing
refs: []
---

# T-0007 E2E の土台を作り、web と api と DB を通した health の E2E を通す

## なぜやるか

画面のチケット（`feature`）の完了条件は E2E なので、その仕組みを先に作る。web、api、DB をコンテナで通す経路を早く作っておくと、アプリが動かす場所に依存しないことも確かめられる。構成は [local / ci](../docs/architecture/deployment.md#local--ci)。

## やること

- Playwright を入れ、E2E を流すコマンドを `just` に足し、`just check` に入れる
- Compose の `full` プロファイルで、api のコンテナと、ビルド済みの web を配信するコンテナを起動する
- E2E の置き場所を決め、`spec/realworld/e2e/` から `playwright.base.ts` と、必要な `helpers/` を移す
- `health.spec.ts` のうち、アプリの表示と API への到達を確かめるテストを移す
- CI で E2E を流す
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 模擬 IdP でのログインのセットアップ（T-0019）
- ログイン画面と新規登録画面に移るテスト（T-0019。新規登録画面はない）
- ほかの spec の移植

## 完了条件

- [ ] （検査）アプリの表示と API への到達を確かめる E2E が `just check` で流れる。api のコンテナを止めると落ちる
- [ ] （検査）CI で `just check` が通り、E2E が流れている

## メモ

前提: T-0004, T-0006

機能（[機能一覧](../docs/requirements/features.md) の F-xx）とテストの対応を、どちらの側に書くかを決める。`features.md` に E2E の列を足すと、要求が実装を参照する向きになる（`features.md` は、設計を変えても直さずに済むように、画面や API を参照しない）。テストの側が F-ID を持つ形（Playwright のタグ `@F-05` など）なら、[画面](../docs/architecture/screens.md) が機能の列を持つのと同じ向きになる。どちらにするかは、人が決める。

テストの側（Playwright のタグ）に書くと決めた（作業者、2026-12-08）。このチケットで移す health の E2E は、どの機能にも当たらないので、タグは書かない。タグの書き方（1つのテストに複数の機能を付けてよいかなど）は、最初の `feature` のチケットで決める。

T-0004 では、`GET /healthz` のテストは `createApp` に DB の ping を直接渡していて、Node.js のアダプター（`apps/api/src/adapters/node.ts`）の配線を通らない。配線を何もしない ping に変えても `just check` は通る。この E2E で、api のコンテナを起動して `/healthz`（DB まで通る）を叩き、DB を止めると落ちることも確かめると、配線の誤りを捕まえられる。T-0004 の作業者のレビュー（2026-12-07）から。
