import { expect, it } from "vitest";
import { profileListQuery } from "../../src/pages/profile.tsx";

it("My Articles は、その人が書いた記事の page ページ目を読む", () => {
  expect(profileListQuery("alice", "articles", 2).queryKey).toEqual([
    "articles",
    "list",
    { offset: 10, limit: 10, author: "alice" },
  ]);
});

it("Favorited Articles は、その人がお気に入りにした記事の page ページ目を読む", () => {
  expect(profileListQuery("alice", "favorites", 3).queryKey).toEqual([
    "articles",
    "list",
    { offset: 20, limit: 10, favorited: "alice" },
  ]);
});
