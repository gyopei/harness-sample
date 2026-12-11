import { describe, expect, it } from "vitest";
import { canDeleteComment } from "../../src/pages/article-comments.ts";

describe("canDeleteComment", () => {
  const comment = { author: { username: "alice" } };

  it("コメントの投稿者なら削除できる", () => {
    expect(canDeleteComment({ username: "alice" }, comment)).toBe(true);
  });

  it("投稿者でなければ削除できない", () => {
    expect(canDeleteComment({ username: "bob" }, comment)).toBe(false);
  });

  it("ログインしていなければ削除できない", () => {
    expect(canDeleteComment(null, comment)).toBe(false);
  });
});
