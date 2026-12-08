import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  generateSessionId,
  hashSessionId,
} from "../../src/shared/session-id.ts";

describe("generateSessionId", () => {
  it("32バイトの乱数を base64url で返す", () => {
    const id = generateSessionId();

    expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(id, "base64url")).toHaveLength(32);
  });

  it("呼ぶたびに違う値を返す", () => {
    const ids = new Set(Array.from({ length: 100 }, generateSessionId));

    expect(ids.size).toBe(100);
  });
});

describe("hashSessionId", () => {
  it("セッションIDの SHA-256 を返す", () => {
    const id = generateSessionId();

    expect(hashSessionId(id)).toEqual(
      createHash("sha256").update(id).digest(),
    );
  });

  it("同じIDからは同じハッシュを、違うIDからは違うハッシュを返す", () => {
    const id = generateSessionId();

    expect(hashSessionId(id)).toEqual(hashSessionId(id));
    expect(hashSessionId(id)).not.toEqual(hashSessionId(generateSessionId()));
  });
});
