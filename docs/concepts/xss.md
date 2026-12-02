# XSS 対策

- 記事本文の Markdown は、HTML の文字列を経由せず、React の要素として描画する。本文の中に書かれた生の HTML は表示しない。HTML の文字列を差し込む箇所（`dangerouslySetInnerHTML`）は、どこにも作らない。
- それ以外のユーザー入力は、React の通常のテキスト描画だけで表示する。ユーザーが入力したURLを、画像としてブラウザに読み込ませない（[ADR-0012](../adr/0012-no-external-resources.md)）。
- CSP は、スクリプト、スタイル、フォント、画像のすべてを `'self'` に限る。
- HttpOnly でもセッションの悪用は防げないので（RFC 10017 §8）、これらは認証方式と関係なく必要。
- 守り方: `dangerouslySetInnerHTML` を lint で禁じる。XSS の E2E と、スモークテストでの CSP ヘッダーの確認（QS-03）。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

- Markdown の描画は react-markdown で行う。生の HTML を描画させる追加（rehype-raw）は入れない。リンクの URL を無害にする既定の変換（`urlTransform`）は差し替えない。どちらも、入れると XSS の入り口になるため。
- GFM の拡張（表、取り消し線など）は入れない。
