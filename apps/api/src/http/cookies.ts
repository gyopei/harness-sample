import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

const sessionCookieName = "__Host-session";
const loginCookieName = "__Host-login";

const sessionCookie = {
  path: "/",
  secure: true,
  httpOnly: true,
  sameSite: "Strict",
} as const;

// コールバックは IdP からの別サイトの遷移なので、Strict では Cookie が付かない
const loginCookie = { ...sessionCookie, sameSite: "Lax" } as const;

export function getSessionCookie(c: Context): string | undefined {
  return getCookie(c, sessionCookieName);
}

export function setSessionCookie(c: Context, sessionId: string): void {
  setCookie(c, sessionCookieName, sessionId, {
    ...sessionCookie,
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, sessionCookieName, sessionCookie);
}

export function getLoginCookie(c: Context): string | undefined {
  return getCookie(c, loginCookieName);
}

export function setLoginCookie(c: Context, loginId: string): void {
  setCookie(c, loginCookieName, loginId, { ...loginCookie, maxAge: 10 * 60 });
}

export function clearLoginCookie(c: Context): void {
  deleteCookie(c, loginCookieName, loginCookie);
}
