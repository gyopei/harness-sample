import { describe, expect, it } from "vitest";
import { canChangeArticle } from "../../src/modules/articles/domain/authorization.ts";
import {
  slugFromTitle,
  slugRandomBytes,
} from "../../src/modules/articles/domain/slug.ts";
import { uniqueTags } from "../../src/modules/articles/domain/tags.ts";

/** 乱数の代わりに、英小文字と数字の並び（0 から a、1 から b ...）になるバイト列 */
const random = Uint8Array.from({ length: slugRandomBytes }, (_, i) => i);

describe("slugFromTitle", () => {
  it("タイトルを小文字のケバブケースにし、乱数から作った8文字を付ける", () => {
    expect(slugFromTitle("How to Train Your Dragon", random)).toBe(
      "how-to-train-your-dragon-abcdefgh",
    );
  });

  it("文字と数字以外の並びは、ハイフン1つにする", () => {
    expect(slugFromTitle("Hello,  World!! 2026 -- Part_2", random)).toBe(
      "hello-world-2026-part-2-abcdefgh",
    );
  });

  it("前後の文字と数字以外は除く", () => {
    expect(slugFromTitle("  ...Dragons?! ", random)).toBe("dragons-abcdefgh");
  });

  it("日本語などの文字は残す", () => {
    expect(slugFromTitle("ドラゴンの 育て方", random)).toBe(
      "ドラゴンの-育て方-abcdefgh",
    );
  });

  it("結合文字（濁点、ダイアクリティカルマーク）は、前の文字と切り離さずに残す", () => {
    expect(slugFromTitle("ガイド Café".normalize("NFD"), random)).toBe(
      `${"ガイド-café".normalize("NFD")}-abcdefgh`,
    );
  });

  it("文字と数字が1つもなければ、乱数から作った8文字だけにする", () => {
    expect(slugFromTitle("!!! ???", random)).toBe("abcdefgh");
  });

  it("乱数の値を、英小文字と数字の36文字に割り当てる", () => {
    const bytes = Uint8Array.from([0, 25, 26, 35, 36, 61, 62, 255]);
    expect(slugFromTitle("a", bytes)).toBe("a-az09az0d");
  });

  it("乱数が違えば、同じタイトルでも別の slug になる", () => {
    const other = Uint8Array.from({ length: slugRandomBytes }, () => 1);
    expect(slugFromTitle("Same", other)).not.toBe(
      slugFromTitle("Same", random),
    );
  });

  it("乱数のバイト数が違えば、例外を投げる", () => {
    expect(() => slugFromTitle("a", new Uint8Array(7))).toThrow();
  });
});

describe("canChangeArticle", () => {
  it("著者なら変更できる", () => {
    expect(canChangeArticle(1, 1)).toBe(true);
  });

  it("著者でなければ変更できない", () => {
    expect(canChangeArticle(2, 1)).toBe(false);
  });
});

describe("uniqueTags", () => {
  it("同じ名前は、最初の位置の1つにまとめる", () => {
    expect(uniqueTags(["b", "a", "b", "c", "a"])).toEqual(["b", "a", "c"]);
  });

  it("大文字と小文字、全角と半角は別の名前として扱う", () => {
    expect(uniqueTags(["React", "react", "ＲＥＡＣＴ"])).toEqual([
      "React",
      "react",
      "ＲＥＡＣＴ",
    ]);
  });

  it("空の配列は空の配列のまま返す", () => {
    expect(uniqueTags([])).toEqual([]);
  });
});
