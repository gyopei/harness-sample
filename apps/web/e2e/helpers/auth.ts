import path from "node:path";
import { expect, type Page } from "@playwright/test";

/** セットアップでログインしたブラウザの状態（Cookie）の置き場所。ログイン済みで始めるテストは test.use({ storageState: loggedInState }) で読む。 */
export const loggedInState = path.join(
  import.meta.dirname,
  "../.auth/user.json",
);

/** 模擬の IdP のログイン画面の URL。 */
export const idpSignInUrl = /\/default\/authorize\?/;

/**
 * 模擬の IdP のログイン画面で、sub と claims を入れてログインする。開いているページが IdP のログイン画面であること。
 * email を渡さなければ、api はログインを断る。
 */
export async function signInAtIdp(
  page: Page,
  user: { sub: string; email?: string },
): Promise<void> {
  await expect(page).toHaveURL(idpSignInUrl);
  await page.fill('input[name="username"]', user.sub);
  await page.fill(
    'textarea[name="claims"]',
    JSON.stringify(user.email === undefined ? {} : { email: user.email }),
  );
  await page.click('input[type="submit"]');
}

/** テストごとに違う IdP の利用者を作る。 */
export function uniqueIdpUser(): { sub: string; email: string } {
  const id = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  return { sub: `e2e-${id}`, email: `e2e-${id}@example.com` };
}
