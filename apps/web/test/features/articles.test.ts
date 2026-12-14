import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import {
  articleQuery,
  articlesQuery,
  feedQuery,
  setArticleInCache,
  type Article,
} from "../../src/features/articles.ts";
import { article, listItem } from "./fixtures.ts";

it("お気に入りの API が返した記事で、記事の詳細と、その記事を含む一覧のすべてを書き換え、ほかの記事は変えない", () => {
  const queryClient = new QueryClient();
  const target = article("target", "alice");
  const otherDetail = article("other", "bob");
  const other = listItem(otherDetail);
  const global = articlesQuery({ limit: 10, offset: 0 });
  const byAuthor = articlesQuery({ author: "alice", limit: 10, offset: 0 });
  const feed = feedQuery({ limit: 10, offset: 0 });
  queryClient.setQueryData(articleQuery("target").queryKey, {
    article: target,
  });
  queryClient.setQueryData(articleQuery("other").queryKey, {
    article: otherDetail,
  });
  queryClient.setQueryData(global.queryKey, {
    articles: [other, listItem(target)],
    articlesCount: 2,
  });
  queryClient.setQueryData(byAuthor.queryKey, {
    articles: [listItem(target)],
    articlesCount: 1,
  });
  queryClient.setQueryData(feed.queryKey, {
    articles: [listItem(target)],
    articlesCount: 1,
  });
  const favorited: Article = { ...target, favorited: true, favoritesCount: 1 };

  setArticleInCache(queryClient, favorited);

  expect(queryClient.getQueryData(articleQuery("target").queryKey)).toEqual({
    article: favorited,
  });
  expect(queryClient.getQueryData(articleQuery("other").queryKey)).toEqual({
    article: otherDetail,
  });
  expect(queryClient.getQueryData(global.queryKey)).toEqual({
    articles: [other, listItem(favorited)],
    articlesCount: 2,
  });
  expect(queryClient.getQueryData(byAuthor.queryKey)).toEqual({
    articles: [listItem(favorited)],
    articlesCount: 1,
  });
  expect(queryClient.getQueryData(feed.queryKey)).toEqual({
    articles: [listItem(favorited)],
    articlesCount: 1,
  });
});
