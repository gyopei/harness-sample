---
id: T-0021
title: 記事の詳細、Markdown の描画、コメントを作る
type: feature
status: doing
refs: [F-08, F-09, F-16, F-17, SC-07, QS-03]
---

# T-0021 記事の詳細、Markdown の描画、コメントを作る

## なぜやるか

SC-07 の画面。本文の Markdown は HTML の文字列を経由せずに描画する（[XSS 対策](../docs/concepts/xss.md)、[SC-07](../docs/architecture/screens.md#sc-07-記事の詳細)）。

## やること

- 記事の詳細と、react-markdown での本文の描画（rehype-raw を入れず、`urlTransform` を差し替えない。GFM の拡張は入れない）
- コメントの一覧、投稿、削除（投稿者のみ）
- `comments.spec.ts` と `xss-security.spec.ts` を移す。画像の URL への XSS のテストは削除する（[D-04](../docs/risks.md#技術的負債)）
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 記事の編集と削除のボタン（T-0022）
- フォローとお気に入りのボタン（T-0023）

## 完了条件

- [ ] （検査）コメントの投稿と削除、本文・コメント・プロフィールに入れたスクリプトが実行されないことを確かめる E2E がある
- [ ] （レビュー）Markdown の描画に、HTML の文字列を差し込む経路がない

## メモ

前提: T-0015, T-0019
