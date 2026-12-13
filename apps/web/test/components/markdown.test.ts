import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Markdown } from "../../src/components/markdown.tsx";

const render = (body: string) =>
  renderToStaticMarkup(createElement(Markdown, null, body));

it.each([
  ["<script>alert(1)</script>", "&lt;script&gt;alert(1)&lt;/script&gt;"],
  [
    '<img src=x onerror="alert(1)">',
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
  ],
  [
    '<a href="javascript:alert(1)">click me</a>',
    "<p>&lt;a href=&quot;javascript:alert(1)&quot;&gt;click me&lt;/a&gt;</p>",
  ],
])("生の HTML %s を要素にせず、文字のまま出す", (body, html) => {
  expect(render(body)).toBe(html);
});

it.each([
  ["取り消し線", "~~struck~~"],
  ["表", "| a | b |\n|---|---|\n| 1 | 2 |"],
])("GFM の拡張の%sを描画しない", (_, body) => {
  expect(render(body)).toBe(`<p>${body}</p>`);
});

it.each([
  ["javascript", "javascript:alert(1)"],
  ["vbscript", "vbscript:msgbox(1)"],
  ["data", "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="],
])("リンクの %s: の URL をリンク先にしない", (_, url) => {
  expect(render(`[x](${url})`)).toBe('<p><a href="">x</a></p>');
});

it("リンクの https の URL はリンク先にする", () => {
  expect(render("[x](https://example.com/)")).toBe(
    '<p><a href="https://example.com/">x</a></p>',
  );
});

it("画像は読み込まずに、alt の文字のリンクにする", () => {
  expect(render("![tracker](https://tracker.example/p.gif)")).toBe(
    '<p><a href="https://tracker.example/p.gif">tracker</a></p>',
  );
});

it("画像の javascript: の URL をリンク先にしない", () => {
  expect(render("![x](javascript:alert(1))")).toBe('<p><a href="">x</a></p>');
});

it("画像の alt が空なら何も出さない", () => {
  expect(render("![](https://tracker.example/p.gif)")).toBe("<p></p>");
});

it("リンクの中の画像は、alt の文字だけにする", () => {
  expect(
    render(
      "[![badge](https://tracker.example/badge.svg)](https://ci.example/)",
    ),
  ).toBe('<p><a href="https://ci.example/">badge</a></p>');
});
