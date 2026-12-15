---
id: T-0048
title: spec/realworld/ に残った、取り込んだテストと資料を片づける
type: debt
status: review
refs: [D-02, D-06]
---

# T-0048 spec/realworld/ に残った、取り込んだテストと資料を片づける

## なぜやるか

`spec/realworld/` には、RealWorld から取り込んだもののうち、まだ移していないものを置く（[取り込み元の記録](../spec/realworld/UPSTREAM.md)）。画面のチケットで E2E を `apps/web/e2e/` に移し終えたが、移したテストと、そのための部品が残っている。`just check` で流れず lint からも外れているので、古いまま残り、D-02 と D-06 の負債もここに残っている。

## やること

- `spec/realworld/e2e/` のテスト（`articles.spec.ts`、`navigation.spec.ts`）を1件ずつ、`apps/web/e2e/` か下の層のテストに同じ観点があるかを確かめる。あるものは消し、ないものは移す
- `helpers/` と `SELECTORS.md` を消し、参照している設計書（screens.md など）を直す
- `spec/realworld/docs/` の参考資料を、残すか消すか決める
- [リスクと技術的負債](../docs/risks.md) の D-02 と D-06 を見直し、解消したものは行を消す。UPSTREAM.md の「今後の扱い」を今の状態に直す

## やらないこと

- 移したテストの観点を増やすこと

## 完了条件

- [ ] （検査）`just check` が通り、`spec/realworld/e2e/` にテストと部品が残っていない
- [ ] （レビュー）消したテストの観点が、`apps/web/e2e/` か下の層のテストにある

## メモ

T-0026 の作業で、T-0022 で移したテスト（記事の作成、編集、タグの削除、削除、著者以外のボタン）が `spec/realworld/e2e/articles.spec.ts` に残っていると分かった。T-0026 のあとの作業者との会話で、起こすことにした。

### AI レビュー

- 判断したこと: `spec/realworld/e2e/` に残っていた13件を、`apps/web/e2e/` か下の層と照らし合わせた。残っていなかった4つの観点（タグを Enter で入れて作成、タグをすべて外す、削除が API に届く、ロゴがホームへのリンク）は、apps/web/e2e/articles.spec.ts と auth.spec.ts に移した。誤りを一時的にコードへ入れて、落ちることを確かめた
- 判断したこと: 「削除が 204 の代わりに 200 で返っても動く」は移さない。api/client は OpenAPI にないステータスを不正な応答にする（apps/web/test/api/client/api-fetch.test.ts）。Sign up と `/register` は、画面がない（ADR-0014）ので移さない。空の状態のテストは、件数が0以上であることしか確かめていなかったので、観点なしとして消した
- 判断したこと: `spec/realworld/docs/` は全部消した。設計書が出発点として参照する3つ（Features、Expectations、Templates）は、UPSTREAM.md に記録したコミットに固定した上流の URL へのリンクに替えた。残りは CORS や Postman など本PJの設計と食い違う説明で、読んだ人やエージェントが古い仕様に従うおそれがあったため（作業者）
- 判断したこと: D-02 と D-06 を消した。apps/web/e2e/ に、トークンを入れる操作と、パスワードでのログインと登録は残っていない
- 手を付けなかった観点: 過去のチケット（T-0009 など）が D-06 にリンクしているが、done の記録なのでそのままにした。`tickets/` は `just check` の対象外
- 見ていない範囲: 再レビューは、最初に「同じ観点がある」とした残りの件（フィードから記事を開く、プレビュー、ログイン済みのナビゲーション、著者名からプロフィール、プロフィールのタブ）を確かめ直していない。1回目のレビューは、これらに指摘を出していない
