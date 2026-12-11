import { expect, it } from "vitest";
import { popularTags } from "../../src/features/tags.ts";

it("GET /api/tags の順のまま、先頭の20件にする", () => {
  // 名前の順に並べ直すと、先頭が z になる並びが崩れる
  const tags = ["z", ...Array.from({ length: 20 }, (_, i) => `t${i}`)];

  expect(popularTags(tags)).toEqual(tags.slice(0, 20));
});

it("20件より少なければ、すべて出す", () => {
  expect(popularTags(["b", "a"])).toEqual(["b", "a"]);
});
