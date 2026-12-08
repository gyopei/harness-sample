import { test, expect } from '@playwright/test';

test.describe('Health Checks', () => {
  test('can navigate to login page', async ({ page }) => {
    await page.goto('/login');

    // Should see login form
    await expect(page.locator('h1')).toContainText('Sign in', { timeout: 10000 });
    await expect(page.locator('input[name="email"]')).toBeVisible();
  });

  test('can navigate to register page', async ({ page }) => {
    await page.goto('/register');

    // Should see register form
    await expect(page.locator('h1')).toContainText('Sign up', { timeout: 10000 });
    await expect(page.locator('input[name="username"]')).toBeVisible();
  });
});
