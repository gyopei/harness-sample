import type { ErrorHandler, MiddlewareHandler } from "hono";
import { setCookie } from "hono/cookie";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Logger } from "../../shared/logger.ts";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../shared/errors.ts";
import type { AppEnv } from "../env.ts";
import { sessionCookieName } from "./session.ts";

type ErrorBody = { errors: Record<string, string[]> };

/** 投げられたものを、ステータスと GenericErrorModel の本文に変える。想定外のものは 500 にし、詳細を出さない。 */
export function toErrorResponse(error: unknown): {
  status: ContentfulStatusCode;
  body: ErrorBody;
} {
  if (error instanceof ValidationError) {
    return { status: 422, body: { errors: error.errors } };
  }
  if (error instanceof UnauthorizedError) {
    return { status: 401, body: { errors: { session: [error.reason] } } };
  }
  if (error instanceof ForbiddenError) {
    const message = error.target === "origin" ? "is invalid" : "forbidden";
    return { status: 403, body: { errors: { [error.target]: [message] } } };
  }
  if (error instanceof NotFoundError) {
    return { status: 404, body: { errors: { [error.target]: ["not found"] } } };
  }
  if (error instanceof ConflictError) {
    return {
      status: 409,
      body: { errors: { [error.field]: ["has already been taken"] } },
    };
  }
  return { status: 500, body: { errors: { server: ["internal error"] } } };
}

/** エラーを応答に変える。401 ではセッションの Cookie を失効させ、500 ではエラーを requestId とともにログに出す。 */
export function errorHandler(logger: Logger): ErrorHandler<AppEnv> {
  return (error, c) => {
    const { status, body } = toErrorResponse(error);
    if (status === 401) {
      setCookie(c, sessionCookieName, "", {
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Strict",
        maxAge: 0,
      });
    }
    if (status === 500) {
      logger.error(
        { requestId: c.get("requestId"), err: error },
        "unexpected error",
      );
    }
    return c.json(body, status);
  };
}

/** Error でない値が投げられたら Error に包み直す。Hono 4.13 は Error でないものを onError に渡さず、アプリの外へ投げ直すため。 */
export function wrapNonErrors(): MiddlewareHandler {
  return async (_c, next) => {
    try {
      await next();
    } catch (thrown) {
      throw thrown instanceof Error
        ? thrown
        : new Error(String(thrown), { cause: thrown });
    }
  };
}
