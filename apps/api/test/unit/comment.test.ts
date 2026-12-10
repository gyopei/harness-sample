import { describe, expect, it } from "vitest";
import { canDeleteComment } from "../../src/modules/comments/domain/authorization.ts";

describe("canDeleteComment", () => {
  it("投稿者なら削除できる", () => {
    expect(canDeleteComment(1, 1)).toBe(true);
  });

  it("投稿者でなければ削除できない", () => {
    expect(canDeleteComment(2, 1)).toBe(false);
  });
});
