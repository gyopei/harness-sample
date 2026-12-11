import { test as setup } from "@playwright/test";
import { loggedInState, signInAtIdp, uniqueIdpUser } from "./helpers/auth.ts";
import { waitForAuthState } from "./helpers/debug.ts";

setup("模擬の IdP でログインし、ブラウザの状態を残す", async ({ page }) => {
  await page.goto("/login");
  await signInAtIdp(page, uniqueIdpUser());
  await waitForAuthState(page, "authenticated");
  await page.context().storageState({ path: loggedInState });
});
