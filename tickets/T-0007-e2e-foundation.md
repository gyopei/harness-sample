---
id: T-0007
title: E2E の土台を作り、web と api と DB を通した health の E2E を通す
type: harness
status: review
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

### AI レビュー

範囲外で見つけた作業

- なし

実装中に足した観点

- 確かめるのは、`/` が画面の HTML を返すことと、web の配信元から `/healthz` が 200 を返すこと（web、api、DB を通る）の2件。api、DB、web のコンテナのどれを止めても、該当するテストが落ち、戻すと通ることを手で確かめた。`just e2e` は毎回コンテナを起動し直すので、止めたあとは Playwright を直接流した。
- 1件目はブラウザで開く。どのテストもブラウザを使わないと、CI で Chromium が要る OS のパッケージ（`just install` の `--with-deps`）が入るかを確かめられないため。

判断したこと

- health の E2E はスモークテストとして、web、api、DB の通り道がつながっているかだけを見る。完了条件の「アプリの表示」は、画面の HTML が返ることと読んだ（作業者が確認）。JS が起動するか、読み込みに失敗しないか、ルートの外のパスを開けるかは、画面のチケットの E2E が確かめる。
- web のコンテナ（`apps/web/nginx.conf`）は `/healthz` だけを api に転送する。今の api には `/api` の下のルートがなく、`/api/` の転送を誤っても E2E で気づけないため。
- api のコンテナはイメージを作らず、ホストの作業ツリーを依存ごと読んで起動する（`compose.yaml`）。今の依存はすべて JS なので、glibc の環境で入れた `node_modules` を alpine で読んでも動く。ネイティブの依存を足すときは、イメージを作る形に変える必要がある。
- E2E の置き場所は `apps/web/e2e/`。`playwright.base.ts` は `apps/web/playwright.config.ts` にまとめ、`spec/realworld/e2e/` から移したテストと一緒に消した。今の health のテストは `helpers/` を使わないので、`helpers/` は移していない。

気づいたが手を付けなかった観点

- `/healthz` の配線の誤り（Node.js のアダプターが何もしない ping を渡す）は、E2E では捕まらない。E2E は DB を起動したまま流すため。DB を止めて 503 になることは手で確かめた。これはヘルスチェックの側の話なので、守るなら api の側のテストになる。
- Compose の web は、SPA のフォールバック（ルートの外のパスに index.html を返す）と `/api/` の転送を持たない。stg の CloudFront の振り分けとはここで食い違う。最初にパスを直接開く E2E や、`/api` を呼ぶ E2E を書くチケットで、テストと一緒に足す。

見ていない範囲

- レビュー役は、`pnpm-lock.yaml` の差分を読んでいない。
