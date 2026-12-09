import fs from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test.describe('Complaint Full-Detail Download E2E', () => {
  test('downloads a complete HTML complaint detail record from Complaint Detail page', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto('/login');
    await page.fill('#identifier', 'citizen@demo.com');
    await page.fill('#password', 'DemoPass@2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/citizen');

    // Open the first existing complaint for citizen@demo.com
    const firstTicketLink = page.locator('a[href^="/citizen/complaints/"]').first();
    await expect(firstTicketLink).toBeVisible({ timeout: 10_000 });
    await firstTicketLink.click();
    await page.waitForURL('**/citizen/complaints/*');

    const ticketHeading = page.locator('h1', { hasText: /^CMP-/ }).first();
    await expect(ticketHeading).toBeVisible({ timeout: 10_000 });
    const ticketNo = (await ticketHeading.textContent())?.trim() ?? '';
    expect(ticketNo).toMatch(/^CMP-/);

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download-complaint-btn').click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe(`${ticketNo}-complaint-details.html`);
    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();

    const html = await fs.readFile(downloadedPath!, 'utf-8');
    expect(html).toContain(ticketNo);
    expect(html).toContain('Complaint Overview');
    expect(html).toContain('Location &amp; Geo-Routing');
    expect(html).toContain('SLA &amp; Resolution Tracking');
    expect(html).toContain('Description');
    expect(html).toContain('Activity timeline');
    expect(html).toContain('<svg xmlns="http://www.w3.org/2000/svg"');

    // Also verify the bottom QR block Download button downloads the same full details record
    const qrDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('qr-download-btn').click();
    const qrDownload = await qrDownloadPromise;
    expect(qrDownload.suggestedFilename()).toBe(`${ticketNo}-complaint-details.html`);
  });
});
