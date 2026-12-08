import type { MiddlewareHandler } from "hono";
import { ForbiddenError } from "../../shared/errors.ts";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

/** 状態を変えるメソッドなら、Origin が自分のオリジンと一致するときだけ通す。状態を変えないメソッドは Origin を見ない。 */
export function isAllowedOrigin(
  method: string,
  origin: string | undefined,
  appOrigin: string,
): boolean {
  return safeMethods.has(method) || origin === appOrigin;
}

/** 更新系で Origin が自分のオリジンと一致しなければ 403 にする。 */
export function csrf(appOrigin: string): MiddlewareHandler {
  return async (c, next) => {
    if (!isAllowedOrigin(c.req.method, c.req.header("origin"), appOrigin)) {
      throw new ForbiddenError("origin");
    }
    await next();
  };
}
