# ADR-0034 web の features に、API と認証状態を使い、複数の画面で使う部品を置く

- 状態: Accepted
- 日付: 2026-12-14

## 背景

web の features は、TanStack Query の読み込みの定義と更新の処理だけを持ち、UI を持たなかった。components は、どのブロックにも依存できない。そのため、API や認証状態を使い、複数の画面で使う UI を置く場所がなかった。T-0023 で、お気に入りとフォローのボタンと記事の一覧を pages に置いた。画面のファイルが、画面ではない pages のファイルを import していた。

広く参照される構成は、どちらもこうした UI を機能のまとまりに、API の呼び出しと一緒に置く。

- bulletproof-react は `features/<機能>/` に `api`、`components`、`hooks` をまとめる。`src/components` は何にも依存しない共有の部品だけを置き、依存は shared、features、app の一方向にする（[Project Structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)）。
- Feature-Sliced Design は、利用者の操作（features の層）に、その UI と API の呼び出しを置く。複数の画面で使う大きな UI の塊は widgets の層に置く（[Layers](https://feature-sliced.design/docs/reference/layers)）。

置き場所のない部品は、この時点で2ファイルだけだった。

## 決定

- features は、API の呼び出しとキャッシュに加えて、それを使い、複数の画面で使う部品を持つ。お気に入りとフォローのボタンと、記事の一覧がこれに当たる。
- features から components と auth への依存を許す。components は、今までどおりどのブロックにも依存しない。
- ページング（URL の `page` と、API の `offset` と `limit` の換算）は pages に残す。URL のクエリと表示状態を同期するのは pages の責務なので、ページの一覧は画面が組み立てて記事の一覧に渡し、記事の一覧は記事があるときだけ最後に出す。

## 検討した案

- **今のまま pages に置き、設計書の pages の責務に「画面どうしで共有する部品」を足す**: 費用はいちばん小さい。ただ、pages の中で画面が画面ではないファイルを import する形が残り、共有の部品が増えるほど pages の中の依存がからむ。
- **widgets の層を足す**: Feature-Sliced Design に近い。画面が8つの規模には層が多すぎる。記事の一覧1つのために層を増やすことになる。
- **ボタンを components に置き、押したときの処理と認証状態を props で渡す**: lint は今のままで済む。画面ごとに同じ受け渡しを書くことになり、書き忘れると押しても何も起きない。

## 影響

- ブロックの図と表、ブロックの中身（[web の構造](../architecture/web.md#ブロック)）。
- 依存の向きの lint（`eslint.config.js` の `webArrows`）と、それを確かめるテスト（`apps/web/test/lint/blocks.test.ts`）。
