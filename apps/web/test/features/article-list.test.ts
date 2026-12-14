import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ArticleList } from "../../src/features/article-list.tsx";

it("記事がなければ empty だけを出し、footer は出さない", () => {
  const html = renderToStaticMarkup(
    createElement(ArticleList, {
      articles: [],
      empty: createElement("p", null, "empty"),
      footer: createElement("nav", null, "footer"),
    }),
  );

  expect(html).toBe("<p>empty</p>");
});
