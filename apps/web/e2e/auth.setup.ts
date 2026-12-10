import { test as setup } from "@playwright/test";
import { loggedInState, signInAtIdp, uniqueIdpUser } from "./helpers/auth.ts";
import { waitForAuthState } from "./helpers/debug.ts";

// ログインは裏口を作らず、模擬の IdP の画面を通す。テストごとにはせず、ここで1回だけ行う: docs/concepts/testing.md
setup("模擬の IdP でログインし、ブラウザの状態を残す", async ({ page }) => {
  await page.goto("/login");
  await signInAtIdp(page, uniqueIdpUser());
  await waitForAuthState(page, "authenticated");
  await page.context().storageState({ path: loggedInState });
});
