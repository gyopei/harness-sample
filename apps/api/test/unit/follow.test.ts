import { describe, expect, it } from "vitest";
import { canFollow } from "../../src/modules/profiles/domain/follow.ts";

describe("canFollow", () => {
  it("ほかのユーザーならフォローできる", () => {
    expect(canFollow(1, 2)).toBe(true);
  });

  it("自分自身はフォローできない", () => {
    expect(canFollow(1, 1)).toBe(false);
  });
});
