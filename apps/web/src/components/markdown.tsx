import ReactMarkdown from "react-markdown";

/** 利用者が書いた URL を、閲覧者のブラウザに読み込ませないため、画像は描画しない（docs/adr/0012-no-external-resources.md）。 */
const disallowedElements = ["img"];

/**
 * 記事の本文の Markdown を、HTML の文字列を経由せずに React の要素として描画する（docs/concepts/xss.md）。
 * 本文の生の HTML は描画しない。生の HTML を描画させる rehype-raw は入れず、リンクの URL を無害にする既定の urlTransform は差し替えない。
 * どちらも、入れると XSS の入り口になる。GFM の拡張は入れない。
 */
export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown disallowedElements={disallowedElements}>
      {children}
    </ReactMarkdown>
  );
}
