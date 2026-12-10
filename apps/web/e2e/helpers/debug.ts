import type { Page } from "@playwright/test";

export type AuthState =
  "loading" | "authenticated" | "unauthenticated" | "unavailable";

interface DebugUser {
  username: string;
  email: string;
  bio: string | null;
}

declare global {
  interface Window {
    __conduit_debug__?: {
      getAuthState(): AuthState;
      getCurrentUser(): DebugUser | null;
    };
  }
}

/** アプリのデバッグ用インターフェースから認証状態を読む。アプリが起動する前なら undefined。 */
export async function getAuthState(page: Page): Promise<AuthState | undefined> {
  return page.evaluate(() => window.__conduit_debug__?.getAuthState());
}

/** 認証状態が state になるまで待つ。 */
export async function waitForAuthState(
  page: Page,
  state: AuthState,
): Promise<void> {
  await page.waitForFunction(
    (expected) => window.__conduit_debug__?.getAuthState() === expected,
    state,
  );
}

/** アプリのデバッグ用インターフェースからログイン中のユーザーを読む。 */
export async function getCurrentUser(page: Page): Promise<DebugUser | null> {
  return page.evaluate(
    () => window.__conduit_debug__?.getCurrentUser() ?? null,
  );
}
