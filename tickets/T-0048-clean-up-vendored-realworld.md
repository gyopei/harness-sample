---
id: T-0048
title: spec/realworld/ に残った、取り込んだテストと資料を片づける
type: debt
status: proposed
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
