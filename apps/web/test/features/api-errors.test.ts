import { describe, expect, it } from "vitest";
import { ApiError } from "../../src/api/client/api-fetch.ts";
import {
  errorMessages,
  isUnauthorized,
  shouldRetryQuery,
} from "../../src/features/api-errors.ts";

describe("errorMessages", () => {
  it("422 と 409 は、errors を「項目名 メッセージ」の形で1件ずつ並べる", () => {
    const error = new ApiError({
      kind: "invalid",
      status: 422,
      errors: { title: ["can't be blank"], body: ["can't be blank", "is bad"] },
    });

    expect(errorMessages(error)).toEqual([
      "title can't be blank",
      "body can't be blank",
      "body is bad",
    ]);
  });

  it.each([
    [{ kind: "unauthorized" } as const, "Your session has expired."],
    [{ kind: "forbidden" } as const, "You do not have permission"],
    [{ kind: "not-found" } as const, "could not be found"],
    [{ kind: "network" } as const, "Unable to connect"],
    [{ kind: "server", status: 500 } as const, "Something went wrong"],
    [{ kind: "bad-response", status: 200 } as const, "Something went wrong"],
  ])("%o は1件の決まった文言にする", (detail, text) => {
    const messages = errorMessages(new ApiError(detail));

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(text);
  });

  it("API のエラーでない例外は、サーバーのエラーと同じ文言にする", () => {
    expect(errorMessages(new TypeError("x is undefined"))).toEqual(
      errorMessages(new ApiError({ kind: "server", status: 500 })),
    );
  });
});

describe("isUnauthorized", () => {
  it("401 の API のエラーだけを true にする", () => {
    expect(isUnauthorized(new ApiError({ kind: "unauthorized" }))).toBe(true);
    expect(isUnauthorized(new ApiError({ kind: "forbidden" }))).toBe(false);
    expect(isUnauthorized(new Error("401"))).toBe(false);
  });
});

describe("shouldRetryQuery", () => {
  it.each([
    { kind: "invalid", status: 422, errors: {} } as const,
    { kind: "unauthorized" } as const,
    { kind: "forbidden" } as const,
    { kind: "not-found" } as const,
  ])("%o は読み直しても変わらないので、読み直さない", (detail) => {
    expect(shouldRetryQuery(0, new ApiError(detail))).toBe(false);
  });

  it("5xx と通信エラーは、3回まで読み直す", () => {
    const server = new ApiError({ kind: "server", status: 503 });
    const network = new ApiError({ kind: "network" });

    expect(shouldRetryQuery(0, server)).toBe(true);
    expect(shouldRetryQuery(2, network)).toBe(true);
    expect(shouldRetryQuery(3, server)).toBe(false);
  });
});
