import ReactMarkdown, { type Components } from "react-markdown";

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

/** リンクの中の画像を、alt の文字にする。画像をリンクにすると、リンクの中にリンクができるため。 */
function imagesInLinksToText() {
  const walk = (node: HastNode, inLink: boolean): void => {
    if (node.children === undefined) return;
    node.children = node.children.map((child) => {
      if (inLink && child.type === "element" && child.tagName === "img") {
        return {
          type: "text",
          value: String(child.properties?.alt ?? ""),
        } as HastNode;
      }
      walk(child, inLink || child.tagName === "a");
      return child;
    });
  };
  return (tree: HastNode) => walk(tree, false);
}

const rehypePlugins = [imagesInLinksToText];

const components: Components = {
  // 画像は読み込ませず、alt の文字のリンクにする（docs/adr/0012-no-external-resources.md）。
  // react-markdown 10 は、src にもリンクと同じ既定の urlTransform をかける
  img: ({ src, alt }) =>
    alt ? <a href={typeof src === "string" ? src : ""}>{alt}</a> : null,
};

/** 記事の本文の Markdown を、React の要素として描画する。生の HTML は要素にせず、文字のまま出す。 */
export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown rehypePlugins={rehypePlugins} components={components}>
      {children}
    </ReactMarkdown>
  );
}
