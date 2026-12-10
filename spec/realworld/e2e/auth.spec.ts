import { test, expect } from '@playwright/test';
import { register, logout, generateUniqueUser } from './helpers/auth';

test.describe('Authentication', () => {
  test('should logout successfully', async ({ page }) => {
    const user = generateUniqueUser();
    await register(page, user.username, user.email, user.password);
    // User should be logged in
    await expect(page.locator(`a[href="/profile/${user.username}"]`)).toBeVisible();
    // Logout
    await logout(page);
    // Should see Sign in link (user is logged out)
    await expect(page.locator('a[href="/login"]')).toBeVisible();
    // Should not see profile link
    await expect(page.locator(`a[href="/profile/${user.username}"]`)).not.toBeVisible();
  });
});
