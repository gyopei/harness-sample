import { describe, expect, it } from "vitest";
import {
  ApiError,
  type ApiErrorDetail,
} from "../../src/api/client/api-fetch.ts";
import { authFromError, authFromUserResponse } from "../../src/auth/startup.ts";

const user = { username: "user-abc12345", email: "a@example.com", bio: null };

describe("authFromUserResponse", () => {
  it("user があれば authenticated", () => {
    expect(authFromUserResponse({ user })).toEqual({
      state: "authenticated",
      user,
    });
  });

  it.each([
    ["null", null],
    ["user がない", {}],
    ["user が null", { user: null }],
    ["username がない", { user: {} }],
    ["username が文字列でない", { user: { username: 1 } }],
  ])("%s なら unavailable", (_, body) => {
    expect(authFromUserResponse(body)).toEqual({
      state: "unavailable",
      user: null,
    });
  });
});

describe("authFromError", () => {
  it.each<[string, ApiErrorDetail]>([
    ["401", { kind: "unauthorized" }],
    ["403", { kind: "forbidden" }],
    ["404", { kind: "not-found" }],
    ["422", { kind: "invalid", status: 422, errors: { body: ["x"] } }],
    ["409", { kind: "invalid", status: 409, errors: { user: ["x"] } }],
    ["形の違う 4xx", { kind: "bad-response", status: 400 }],
    ["形の違う 499", { kind: "bad-response", status: 499 }],
  ])("%s なら unauthenticated", (_, detail) => {
    expect(authFromError(new ApiError(detail))).toEqual({
      state: "unauthenticated",
      user: null,
    });
  });

  it.each<[string, ApiErrorDetail]>([
    ["5xx", { kind: "server", status: 500 }],
    ["503", { kind: "server", status: 503 }],
    ["通信エラー", { kind: "network" }],
    ["200 で読めない本文", { kind: "bad-response", status: 200 }],
    ["3xx", { kind: "bad-response", status: 302 }],
  ])("%s なら unavailable", (_, detail) => {
    expect(authFromError(new ApiError(detail))).toEqual({
      state: "unavailable",
      user: null,
    });
  });

  it("ApiError でない例外なら unavailable", () => {
    expect(authFromError(new TypeError("x"))).toEqual({
      state: "unavailable",
      user: null,
    });
  });
});
