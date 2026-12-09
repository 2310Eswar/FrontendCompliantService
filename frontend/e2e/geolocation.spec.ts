import { test, expect } from '@playwright/test';

test.describe('Coimbatore Geolocation Flow', () => {
  test('Use my GPS updates pin and coordinates to Coimbatore (11.0168, 76.9558)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL: 'http://localhost:5173',
      permissions: ['geolocation'],
      geolocation: { latitude: 11.0168, longitude: 76.9558, accuracy: 25 },
    });
    await context.addInitScript(() => {
      (window as unknown as { __CIVIC_MOCK_MAPS__?: boolean }).__CIVIC_MOCK_MAPS__ = true;
    });
    const page = await context.newPage();

    await page.goto('/login');
    await page.fill('#identifier', 'citizen@demo.com');
    await page.fill('#password', 'DemoPass@2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/citizen');

    await page.goto('/citizen/report');
    await expect(page.getByRole('heading', { name: /Report an issue/i })).toBeVisible();

    // Step 1: Select first category
    const drainageBtn = page.getByRole('button', { name: /Drainage overflow/i });
    await expect(drainageBtn).toBeVisible();
    await drainageBtn.click();
    await page.getByRole('button', { name: 'Next' }).click();

    // Step 2: Location -> press "Use my GPS"
    const gpsButton = page.getByRole('button', { name: /Use my GPS/i });
    await expect(gpsButton).toBeVisible();
    await gpsButton.click();

    await expect(page.getByText('11.01680, 76.95580')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/GPS accuracy ~25 m/i)).toBeVisible();

    await context.close();
  });
});
