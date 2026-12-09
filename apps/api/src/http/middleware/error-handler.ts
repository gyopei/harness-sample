import type { ErrorHandler, MiddlewareHandler } from "hono";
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
import { clearSessionCookie } from "../cookies.ts";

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
      clearSessionCookie(c);
    }
    if (status === 500) {
      logger.error(
        { requestId: c.get("requestId"), err: withoutSecretParams(error) },
        "unexpected error",
      );
    }
    return c.json(body, status);
  };
}

// 秘密（OIDC の state、nonce、code_verifier）を持つテーブル。HTTP 層は db を import できないので、名前で持つ
const tablesWithSecrets = ["login_attempts"];

/**
 * ログに出すエラーから、秘密を持つテーブルのクエリのパラメーターを除く。cause もたどる。除くものがなければ、そのまま返す。
 * drizzle の DrizzleQueryError は、query と params を持ち、メッセージにも params を入れるので、メッセージとスタックも作り直す。
 */
export function withoutSecretParams(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const cause = withoutSecretParams(error.cause);
  const query = (error as { query?: unknown }).query;
  const hidesParams =
    typeof query === "string" &&
    tablesWithSecrets.some((table) => query.includes(`"${table}"`));
  if (!hidesParams && cause === error.cause) return error;

  const message = hidesParams ? `Failed query: ${query}` : error.message;
  const copy = new Error(message, { cause });
  copy.name = error.name;
  const frames = (error.stack ?? "")
    .split("\n")
    .filter((line) => line.trimStart().startsWith("at "));
  copy.stack = [`${error.name}: ${message}`, ...frames].join("\n");
  return copy;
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
