---
id: T-0020
title: ホーム（記事一覧、フィード、タグ、ページング）を作る
type: feature
status: review
refs: [F-05, F-06, F-07, SC-01]
---

# T-0020 ホーム（記事一覧、フィード、タグ、ページング）を作る

## なぜやるか

SC-01 の画面。[SC-01 ホーム](../docs/architecture/screens.md#sc-01-ホーム)。

## やること

- タブ（Your Feed、Global Feed、タグ）、Popular Tags、記事のプレビュー、ページング
- URL のクエリ（`page`、`feed`）をルートの定義で検証し、表示と同期する（単体テストを置く）
- `navigation.spec.ts`、`url-navigation.spec.ts` を移す

## やらないこと

- ♡ボタンでのお気に入りの切り替え（T-0023）

## 完了条件

- [ ] （検査）タブ、タグでの絞り込み、ページング、URL との同期を確かめる E2E がある
- [ ] （検査）URL のクエリの検証の単体テストが通る

## メモ

前提: T-0013, T-0016, T-0019

`navigation.spec.ts` には記事やプロフィールへ移るテストがある。先に入れる画面がないときは、そのテストを該当する画面のチケットで通す。

### AI レビュー

実装中に足した観点

- URL のクエリの不正な `page`（0、負の数、小数、文字列、読み飛ばす件数が安全な整数を超えるもの）と `page=1` は落とし、1ページ目として出す（`apps/web/test/pages/home-search.test.ts`）
- Popular Tags が `GET /api/tags` の先頭の20件を、その並びのまま出すことを、テストの中で20件を超えるタグを作って確かめる
- 2ページ目から Your Feed と Global Feed を切り替えると、`page` のない URL に移る。2ページ目から「1」を押すと `page` が消える
- E2E のデータは、別の利用者として模擬の IdP でログインし、API で記事とフォローを作る（`apps/web/e2e/helpers/data.ts`）。デモ用のデータに頼らない

判断したこと

- タブの `active` は、見ている一覧で決める。TanStack Router の Link が足す `active` はクエリを部分一致で比べるので、`/?feed=following` でも Global Feed に付く。そのため使わない
- Your Feed の一覧は loader で読まず、`RequireAuth` の内側の画面で読む。loader は認証状態が決まる前に走るので、loader で読むと未ログインのときに 401 でルートのエラーになり、`/login` へ移れない。理由は `loadHome` のコメント（`apps/web/src/app/router.tsx`）に書き、`apps/web/e2e/auth.spec.ts` の未ログインで `/?feed=following` を開くテストが守る（作業者）
- 範囲の外のページ（`?page=99`）は、空の表示だけを出し、ページの一覧は出さない（作業者）
- 移したテストは `spec/realworld/e2e/` から消した。`url-navigation.spec.ts` はファイルごと消した。`navigation.spec.ts` には、ヘッダー、記事、プロフィールの画面を前提にしたテストを、その画面のチケットのために残した
- [web の構造](../docs/architecture/web.md) の「実装までの決定事項」から、実装してコードで分かる項目を消した。データの読み方などの方針は残した。アバターは `<img>` で出し、部品にしない（作業者）

気づいたが手を付けなかった観点

- 一覧と Popular Tags の読み込みの失敗と、Your Feed を読む途中のセッション切れ（401）は、TanStack Router の既定のエラー表示になる。画面のエラーの表示は T-0025 で扱う
- ページの一覧は、すべてのページの番号を並べる。E2E の DB は流すたびに記事が増え、Global Feed は20ページを超える。省いて出す表示はしていない
- プレビューの日付は、作った直後の記事でしか確かめていない。`createdAt` の代わりに `updatedAt` を出しても、テストは通る。記事を更新する画面（T-0022）ができてから確かめられる
- ♡ボタンは数を出すだけ（T-0023）。記事とプロフィールへのリンクは、ルートがないので画面ごと移る `<a>` にした

見ていない範囲

- レビュー役は、React の書き方のスキルの規則ごとのファイル（`rules/`）を読んでいない。規則の一覧に照らして見た
- レビュー役は、[XSS 対策](../docs/concepts/xss.md) と [リスクと技術的負債](../docs/risks.md) の全文を読んでいない。表示はすべて JSX のテキストで、HTML を差し込まないことを差分のコードから見た
