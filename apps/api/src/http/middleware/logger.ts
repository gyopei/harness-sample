import type { MiddlewareHandler } from "hono";
import type { Logger } from "../../shared/logger.ts";
import type { AppEnv } from "../env.ts";

/** 1リクエストにつき1行、requestId、ルート、ステータス、処理時間、ユーザーIDをログに出す。ヘッダーと本文は出さない。 */
export function requestLogger(logger: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const start = performance.now();
    await next();
    logger.info(
      {
        requestId: c.get("requestId"),
        method: c.req.method,
        route: c.req.routePath,
        status: c.res.status,
        durationMs: Math.round(performance.now() - start),
        userId: c.get("userId") ?? null,
      },
      "request",
    );
  };
}
