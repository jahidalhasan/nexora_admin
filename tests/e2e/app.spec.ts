import { expect, test } from '@playwright/test';

test.describe('Nexora Admin E2E', () => {
  test('renders dashboard overview, navigation, theme toggle, and global search', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /nexora admin overview/i })).toBeVisible();
    await expect(page.getByText(/supabase not configured/i)).toBeVisible();

    // Theme toggle
    const html = page.locator('html');
    const wasDark = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByRole('button', { name: /toggle color theme/i }).click();
    const isDarkNow = await html.evaluate((el) => el.classList.contains('dark'));
    expect(isDarkNow).toBe(!wasDark);

    // Navigate to Customers, Products, Tasks, AI Assistant, Settings
    await page.getByRole('link', { name: 'Customers' }).click();
    await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();

    await page.getByRole('link', { name: 'Tasks' }).click();
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
    await expect(page.getByText('Backlog')).toBeVisible();

    await page.getByRole('link', { name: 'AI Assistant' }).click();
    await expect(page.getByRole('heading', { name: 'AI Assistant' })).toBeVisible();

    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    // Global Search modal via Ctrl+K
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('heading', { name: 'Global Search' })).toBeVisible();
    await page.getByPlaceholder(/type a module/i).fill('Orders');
    await page.getByRole('button', { name: /orders/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
  });

  test('supports mobile navigation drawer and auth validation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await page.getByRole('button', { name: /open navigation menu/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('link', { name: 'Notes' }).click();
    await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();

    await page.goto('/auth/login');
    await page.getByLabel(/email address/i).fill('not-an-email');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByText(/please enter a valid email address/i)).toBeVisible();
  });
});
