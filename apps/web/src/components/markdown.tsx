import ReactMarkdown from "react-markdown";

/**
 * 記事の本文の Markdown を、HTML の文字列を経由せずに React の要素として描画する（docs/concepts/xss.md）。
 * 本文の生の HTML は描画しない。生の HTML を描画させる rehype-raw は入れず、リンクの URL を無害にする既定の urlTransform は差し替えない。
 * どちらも、入れると XSS の入り口になる。GFM の拡張は入れない。
 */
export function Markdown({ children }: { children: string }) {
  return <ReactMarkdown>{children}</ReactMarkdown>;
}
