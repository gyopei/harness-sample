# ADR-0010 SPAは React＋Vite＋TanStack Router＋TanStack Query で作る

- 状態: Accepted
- 日付: 2026-12-02
- 一部を [ADR-0042](0042-shadcn-ui-and-tailwind.md) で変更: 「見た目は取り込んだ `styles.css` を土台にし、CSS フレームワークは入れない」。shadcn/ui と Tailwind CSS で作る

## 背景

SPA は React と TypeScript で作る（[制約](../overview.md#技術的制約)）。URL とクエリ（`?page=N`、`?feed=following`、`/tag/:tag`）を画面の状態と同期させる必要がある。お気に入りやフォローの結果を、一覧と詳細の両方にすぐ反映したい。記事の本文は利用者が書いた Markdown で、XSS の入り口になる。
本PJの主題は、変更の正しさを機械的に確かめることなので、型や lint で止められるずれは、止められる道具を選びたい。

## 決定

- ビルドは Vite。描画はクライアント側だけで行い、SSR はしない。
- ルーティングは TanStack Router。ルートはコードで定義し、パスの引数とクエリはルートの定義で検証して型付きで受け取る。
- サーバーの状態は TanStack Query で管理する。データはルートの loader で先に読み始め、画面の部品では同じ定義を `useSuspenseQuery` で読む（TanStack Router の公式の組み合わせ方）。お気に入りとフォローは API の応答でキャッシュを書き換え、それ以外の更新のあとは一覧を読み直させる。
- 状態管理ライブラリ（Redux など）は入れない。認証状態だけを React Context で持つ。
- フォームのライブラリは入れない。送る前の入力の検証はせず、API が返したエラーを表示する。
- Markdown は react-markdown で React の要素として描画する。本文の中の生の HTML は表示しない。
- 見た目は取り込んだ `styles.css` を土台にし、CSS フレームワークは入れない。
- web のテストは、純粋な関数の単体テスト（Vitest）と E2E（Playwright）にする。画面の部品だけを描画するテストは、今は入れない。
- ブロックの間の依存の向きは、eslint-plugin-boundaries で守る。

## 検討した案

- **Next.js / Remix（SSR）**: SSR 用のサーバーを運用する必要があり、配信が静的ファイルだけで済まなくなる。取り込んだ E2E の `spa` モード（ブラウザから API を呼ぶ形）も書き直しが要る。
- **React Router v7（宣言的モード、データモード）**: 広く知られているが、パスの引数もクエリも文字列で、変換と検証を手で書く。リンクの書き間違いも型では止まらない。
- **React Router v7（フレームワークモード）**: ルートごとの型を生成できるが、ファイルの置き方の決まりと生成の仕組みが増える。
- **画面の部品の中だけで `useQuery` を使う**: 覚えることは少ないが、公式の組み合わせ方から外れる。
- **SWR**: TanStack Router と組み合わせる前提の作りではなく、更新後のキャッシュ操作も TanStack Query のほうが書きやすい。
- **React Hook Form、TanStack Form（生成した Zod で送る前に検証）**: フォームが3つの規模には重い。エラーの表示が、送る前と API の2つの仕組みになる。送る前に止めると、API のエラーの表示を確かめる E2E と合わない。
- **marked ＋ DOMPurify**: HTML の文字列を差し込むので、危険な部分を取り除く処理の正しさに頼ることになり、`dangerouslySetInnerHTML` の例外も要る。
- **markdown-to-jsx**: 小さいが、既定で本文の中の HTML を解釈する。XSS の脆弱性の履歴もある。
- **部品のテスト（Testing Library、Vitest のブラウザモード）**: API の応答を差し替える E2E と、確かめる範囲が重なる。
- **ESLint 標準の `no-restricted-imports`、dependency-cruiser**: 前者は禁止を並べる書き方で、図の矢印だけを許す形にならない。後者は道具が1つ増え、エディタの上では指摘されない。

## 影響

- SPA は静的ファイルとして CloudFront と S3 で配信する（[デプロイ](../architecture/deployment.md#stgaws)）。
- 最初の表示はクライアントでの描画になるので、SEO はスコープ外にする（[web の構造](../architecture/web.md#技術の使い方)）。
- ブロックの中身と技術の使い方を [web の構造](../architecture/web.md) に書いた。
- 記事の本文の描画と `dangerouslySetInnerHTML` の禁止を [XSS 対策](../concepts/xss.md) に書いた。
- 送る前に検証しないことを [エラー処理と入力検証](../concepts/errors.md#入力検証) に書いた。
- web の単体テストの対象と、E2E が結合テストの役割を持つことを [テストと品質ゲート](../concepts/testing.md) に書いた。
