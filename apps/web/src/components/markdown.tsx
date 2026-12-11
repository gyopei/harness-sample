import ReactMarkdown, { type Components } from "react-markdown";

const components: Components = {
  // 画像は読み込ませず、alt の文字のリンクにする（docs/adr/0012-no-external-resources.md）。
  // react-markdown 10 は、src にもリンクと同じ既定の urlTransform をかける
  img: ({ src, alt }) => {
    const url = typeof src === "string" ? src : "";
    return <a href={url}>{alt || url}</a>;
  },
};

/** 記事の本文の Markdown を、React の要素として描画する。生の HTML は要素にせず、文字のまま出す。 */
export function Markdown({ children }: { children: string }) {
  return <ReactMarkdown components={components}>{children}</ReactMarkdown>;
}
