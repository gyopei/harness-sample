import { describe, expect, it } from "vitest";
import { toErrorResponse } from "../../src/http/middleware/error-handler.ts";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../src/shared/errors.ts";

describe("toErrorResponse", () => {
  it("入力の誤りは 422 にし、項目ごとのメッセージを返す", () => {
    expect(
      toErrorResponse(
        new ValidationError({
          title: ["can't be blank"],
          body: ["is too long"],
        }),
      ),
    ).toEqual({
      status: 422,
      body: { errors: { title: ["can't be blank"], body: ["is too long"] } },
    });
  });

  it("認証されていなければ 401 にし、キーを session にする", () => {
    expect(toErrorResponse(new UnauthorizedError("is missing"))).toEqual({
      status: 401,
      body: { errors: { session: ["is missing"] } },
    });
  });

  it("権限がなければ 403 にし、キーを対象の種類にする", () => {
    expect(toErrorResponse(new ForbiddenError("article"))).toEqual({
      status: 403,
      body: { errors: { article: ["forbidden"] } },
    });
  });

  it("見つからなければ 404 にし、キーを対象の種類にする", () => {
    expect(toErrorResponse(new NotFoundError("profile"))).toEqual({
      status: 404,
      body: { errors: { profile: ["not found"] } },
    });
  });

  it("競合は 409 にし、キーを項目名にする", () => {
    expect(toErrorResponse(new ConflictError("username"))).toEqual({
      status: 409,
      body: { errors: { username: ["has already been taken"] } },
    });
  });

  it("想定外のエラーは 500 にし、メッセージやスタックを返さない", () => {
    const response = toErrorResponse(
      new Error("connect ECONNREFUSED 10.0.0.1:5432 password=hunter2"),
    );

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      errors: { server: ["internal error"] },
    });
  });

  it("Error でない値が投げられても 500 にする", () => {
    expect(toErrorResponse("boom").status).toBe(500);
  });
});
