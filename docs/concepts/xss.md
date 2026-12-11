# XSS 対策

- 記事本文の Markdown は、HTML の文字列を経由せず、React の要素として描画する。本文の中に書かれた生の HTML は、要素として描画せず、文字のまま出す。HTML の文字列を差し込む箇所（`dangerouslySetInnerHTML`）は、どこにも作らない。
- それ以外のユーザー入力は、React の通常のテキスト描画だけで表示する。ユーザーが入力したURLを、画像としてブラウザに読み込ませない（[ADR-0012](../adr/0012-no-external-resources.md)）。
- 本文の Markdown の画像は、読み込まずに、alt の文字（空なら URL）のリンクにする。読み手が押したときだけ、画像の URL に移る。リンクの中の画像は、リンクにせず文字だけを出す。alt も URL も空なら何も出さない。
- CSP は、スクリプト、スタイル、フォント、画像のすべてを `'self'` に限る。
- HttpOnly でもセッションの悪用は防げないので（RFC 10017 §8）、これらは認証方式と関係なく必要。
- 守り方: `dangerouslySetInnerHTML` を lint で禁じる。XSS の E2E と、スモークテストでの CSP ヘッダーの確認（QS-03）。
