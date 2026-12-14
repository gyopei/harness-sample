import { describe, expect, it } from "vitest";
import {
  listRange,
  pageCount,
  validateFeedSearch,
  validatePageSearch,
} from "../../src/pages/home-search.ts";

const invalidPages: [string, unknown][] = [
  ["1（既定のページ）", 1],
  ["0", 0],
  ["負の数", -1],
  ["小数", 1.5],
  ["数字の文字列", "2"],
  ["文字列", "abc"],
  ["null", null],
  ["配列", [2]],
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["読み飛ばす件数が安全な整数を超える", Number.MAX_SAFE_INTEGER],
];

describe("validateFeedSearch", () => {
  it("feed が following なら残す", () => {
    expect(validateFeedSearch({ feed: "following" })).toEqual({
      feed: "following",
    });
  });

  it.each<[string, unknown]>([
    ["ほかの文字列", "global"],
    ["空の文字列", ""],
    ["真偽値", true],
  ])("feed が %s なら落とす", (_, feed) => {
    expect(validateFeedSearch({ feed })).toEqual({});
  });

  it("2以上の整数の page を残す", () => {
    expect(validateFeedSearch({ feed: "following", page: 3 })).toEqual({
      feed: "following",
      page: 3,
    });
  });

  it.each(invalidPages)("page が %s なら落とす", (_, page) => {
    expect(validateFeedSearch({ page })).toEqual({});
  });

  it("知らないキーを落とす", () => {
    expect(validateFeedSearch({ tag: "a", author: "b", page: 2 })).toEqual({
      page: 2,
    });
  });
});

describe("validatePageSearch", () => {
  it("2以上の整数の page を残す", () => {
    expect(validatePageSearch({ page: 2 })).toEqual({ page: 2 });
  });

  it.each(invalidPages)("page が %s なら落とす", (_, page) => {
    expect(validatePageSearch({ page })).toEqual({});
  });

  it("feed を落とす。タグの一覧はフィードと組み合わせない", () => {
    expect(validatePageSearch({ feed: "following", page: 2 })).toEqual({
      page: 2,
    });
  });
});

describe("listRange", () => {
  it("page がなければ、先頭から10件", () => {
    expect(listRange(undefined)).toEqual({ offset: 0, limit: 10 });
  });

  it("page が N なら、(N - 1) × 10 件を読み飛ばして10件", () => {
    expect(listRange(3)).toEqual({ offset: 20, limit: 10 });
  });
});

describe("pageCount", () => {
  it.each([
    [0, 0],
    [1, 1],
    [10, 1],
    [11, 2],
    [15, 2],
    [20, 2],
    [21, 3],
  ])("%i 件なら %i ページ", (count, pages) => {
    expect(pageCount(count)).toBe(pages);
  });
});
