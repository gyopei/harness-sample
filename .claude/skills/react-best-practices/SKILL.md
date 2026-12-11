---
name: react-best-practices
description: web（apps/web）の React のコンポーネント、フック、ルートの loader を書くときと見直すときに読む。effect、状態、再描画、データの待ち方で、性能と不具合を生みやすい書き方を避ける。
---

# React の書き方

web は SSR をしない SPA で、データは TanStack Router の loader と TanStack Query で読む（[web の構造](../../../docs/architecture/web.md#技術)）。ここには、その上で当てはまる規則だけを置く。データの読み方とキャッシュの更新は web の構造に従い、ここでは書かない。React Compiler は入れていない。

各規則の例は、取り込み元の規則のファイル（`rules/<名前>.md`）にある。

## データを待つ

- 互いに依存しない読み込みは、順に待たずに並べて始める（`async-parallel`）。ルートの loader で複数の `queryOptions` を読むときは、`Promise.all` でまとめて待つ。
- `await` は、その結果を使う分岐の中に置く（`async-defer-await`）。同期の安い条件で決まるなら、先にそれを見る。
- Suspense の境界は、データを待つ部品のすぐ外に置く（`async-suspense-boundaries`）。ヘッダーやサイドバーのように待たない部分まで、同じ境界で待たせない。

## effect と状態

- props や状態から計算できる値は、状態に持たず、描画の中で計算する（`rerender-derived-state-no-effect`）。props が変わったときに effect で状態を合わせない。部品を作り直したいなら `key` を変える。
- 利用者の操作（送信、クリック）で起きることは、イベントハンドラーの中で行う（`rerender-move-effect-to-event`）。操作を状態にして effect で拾わない。
- アプリの読み込みごとに1回だけ行う初期化は、部品の `useEffect(..., [])` に置かない（`advanced-init-once`）。部品は作り直されることがあり、開発のときは `StrictMode` が effect を2回走らせる。エントリーのモジュールで行う。
- effect の依存には、オブジェクトではなく、実際に使う値（`user.id` など）を入れる（`rerender-dependencies`）。依存の違う仕事は、1つの effect や `useMemo` にまとめず、分ける（`rerender-split-combined-hooks`）。
- 今の状態から次の状態を作るときは、関数の形で更新する（`setItems((prev) => [...prev, item])`。`rerender-functional-setstate`）。古い値を閉じ込める不具合を防ぐ。
- 部品の中で部品を定義しない（`rerender-no-inline-components`）。描画のたびに別の部品になり、状態と DOM が作り直される。入力欄なら、1文字ごとにフォーカスが外れる。

## 再描画

- 状態は、使うところで読む（`rerender-defer-reads`、`rerender-derived-state`）。`useRouterState` や `useSearch` は `select` で使う値だけを取り出す。コールバックの中でしか使わない値のために、描画で購読しない。
- 重い計算は `memo` した部品に出し、読み込み中などで先に返せるときに計算を飛ばす（`rerender-memo`）。結果が数や真偽値の簡単な式は `useMemo` で包まない（`rerender-simple-expression-in-memo`）。`memo` した部品の引数の既定値に、配列、オブジェクト、関数を直接書かない。定数に出す（`rerender-memo-with-default-value`）。

## 描画

- 条件が `0` や `NaN` になりうるときは、`&&` ではなく三項演算子で書く（`rendering-conditional-render`）。`count && <span>{count}</span>` は、`count` が `0` のとき `0` を描く。

## 取り込まなかった規則

取り込み元の規則のうち、次のものは入れていない。足すのは、当てはまる場面が出てからにする。

- `server-`、ハイドレーション、`next/dynamic`、Server Actions の規則: SSR と Next.js を前提にしている
- `client-swr-dedup`、`client-event-listeners`: SWR を前提にしている。同じ読み込みをまとめるのは TanStack Query が行う
- `rendering-usetransition-loading`: 送信中の状態は `useMutation` の `isPending` で持つ（web の構造）
- `bundle-`、`js-` の規則、そのほかの `rendering-`、`rerender-`、`advanced-` の規則: 今の web に当てはまる場面がない

## 出どころ

[vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/5a37a6329fbad3666c3207392a6a7c0110e92efb/skills/react-best-practices) の react-best-practices（コミット 5a37a63）。作者は Vercel。MIT License（リポジトリの README と SKILL.md の表示）。規則のファイルは `rules/` にある。
