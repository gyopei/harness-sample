import { describe, expect, it } from "vitest";
import { isAllowedOrigin } from "../../src/http/middleware/csrf.ts";

const appOrigin = "http://localhost:4173";

describe("isAllowedOrigin", () => {
  it.each(["POST", "PUT", "DELETE", "PATCH"])(
    "%s は Origin が自分のオリジンと一致すれば通す",
    (method) => {
      expect(isAllowedOrigin(method, appOrigin, appOrigin)).toBe(true);
    },
  );

  it.each(["POST", "PUT", "DELETE", "PATCH"])(
    "%s は Origin がなければ通さない",
    (method) => {
      expect(isAllowedOrigin(method, undefined, appOrigin)).toBe(false);
    },
  );

  it.each([
    "http://evil.example",
    "https://localhost:4173",
    "http://localhost:4174",
    "http://localhost",
    "http://localhost:4173.evil.example",
    "null",
    "",
  ])("POST は Origin が自分のオリジンと違えば通さない（%j）", (origin) => {
    expect(isAllowedOrigin("POST", origin, appOrigin)).toBe(false);
  });

  it.each(["GET", "HEAD", "OPTIONS"])(
    "%s は状態を変えないので Origin を見ない",
    (method) => {
      expect(isAllowedOrigin(method, "http://evil.example", appOrigin)).toBe(
        true,
      );
      expect(isAllowedOrigin(method, undefined, appOrigin)).toBe(true);
    },
  );
});
