import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import {
  articleQuery,
  articlesQuery,
  feedQuery,
} from "../../src/features/articles.ts";
import {
  profileQuery,
  setProfileInCache,
} from "../../src/features/profiles.ts";
import { article, listItem } from "./fixtures.ts";

it("フォローの API が返したプロフィールで、プロフィールと、その人の記事のすべての author を書き換え、ほかの人の記事は変えない", () => {
  const queryClient = new QueryClient();
  const alice = { username: "alice", bio: "hi", following: false };
  const byAlice1 = article("a1", "alice");
  const byAlice2 = article("a2", "alice");
  const byBob = article("b1", "bob");
  const global = articlesQuery({ limit: 10, offset: 0 });
  const feed = feedQuery({ limit: 10, offset: 0 });
  const bob = { username: "bob", bio: null, following: false };
  queryClient.setQueryData(profileQuery("alice").queryKey, { profile: alice });
  queryClient.setQueryData(profileQuery("bob").queryKey, { profile: bob });
  queryClient.setQueryData(articleQuery("a1").queryKey, { article: byAlice1 });
  queryClient.setQueryData(articleQuery("b1").queryKey, { article: byBob });
  queryClient.setQueryData(global.queryKey, {
    articles: [listItem(byAlice2), listItem(byBob), listItem(byAlice1)],
    articlesCount: 3,
  });
  queryClient.setQueryData(feed.queryKey, {
    articles: [listItem(byAlice1), listItem(byBob)],
    articlesCount: 2,
  });
  const followed = { ...alice, following: true };

  setProfileInCache(queryClient, followed);

  expect(queryClient.getQueryData(profileQuery("alice").queryKey)).toEqual({
    profile: followed,
  });
  expect(queryClient.getQueryData(profileQuery("bob").queryKey)).toEqual({
    profile: bob,
  });
  expect(queryClient.getQueryData(articleQuery("a1").queryKey)).toEqual({
    article: { ...byAlice1, author: followed },
  });
  expect(queryClient.getQueryData(articleQuery("b1").queryKey)).toEqual({
    article: byBob,
  });
  expect(queryClient.getQueryData(global.queryKey)).toEqual({
    articles: [
      listItem({ ...byAlice2, author: followed }),
      listItem(byBob),
      listItem({ ...byAlice1, author: followed }),
    ],
    articlesCount: 3,
  });
  expect(queryClient.getQueryData(feed.queryKey)).toEqual({
    articles: [listItem({ ...byAlice1, author: followed }), listItem(byBob)],
    articlesCount: 2,
  });
});
