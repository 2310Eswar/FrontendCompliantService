import { test, expect, request } from '@playwright/test';

const API_BASE = 'http://localhost:5173/api';

test.describe('Super Admin User Management E2E', () => {
  test('enforces single super admin nav, masked contacts, reveal contact, restrict posting (403), suspend/reactivate, and audit trail', async ({ page }) => {
    const apiCtx = await request.newContext();

    // Ensure citizen@demo.com starts ACTIVE (recovers cleanly if a prior aborted run left it restricted/suspended)
    const adminApiLogin = await apiCtx.post(`${API_BASE}/auth/login`, {
      data: { identifier: 'admin@civic.gov', password: 'DemoPass@2026' },
    });
    expect(adminApiLogin.ok()).toBeTruthy();
    const { accessToken: adminToken } = await adminApiLogin.json();
    const findCitizenRes = await apiCtx.get(`${API_BASE}/admin/users?role=CITIZEN&search=Sundar`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(findCitizenRes.ok()).toBeTruthy();
    let foundCitizen = (await findCitizenRes.json()).content?.[0];
    if (foundCitizen?.postingRestricted) {
      const allowRes = await apiCtx.post(`${API_BASE}/admin/users/${foundCitizen.id}/allow-posting`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { version: foundCitizen.version, reason: 'E2E setup reset to active' },
      });
      if (allowRes.ok()) foundCitizen = await allowRes.json();
    }
    if (foundCitizen && foundCitizen.active === false) {
      await apiCtx.post(`${API_BASE}/admin/users/${foundCitizen.id}/reactivate`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { version: foundCitizen.version, reason: 'E2E setup reset to active' },
      });
    }

    // Pre-issue a citizen access token and resolve a valid category ID for submission checks
    const citizenLoginRes = await apiCtx.post(`${API_BASE}/auth/login`, {
      data: { identifier: 'citizen@demo.com', password: 'DemoPass@2026' },
    });
    expect(citizenLoginRes.ok()).toBeTruthy();
    const { accessToken: citizenToken } = await citizenLoginRes.json();

    const catsRes = await apiCtx.get(`${API_BASE}/categories`, {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    expect(catsRes.ok()).toBeTruthy();
    const cats = await catsRes.json();
    const categoryId: string = cats[0].id;

    // 1. Login as Super Admin
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto('/login');
    await page.fill('#identifier', 'admin@civic.gov');
    await page.fill('#password', 'DemoPass@2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/admin');

    // Confirm Super admin badge and navigation tabs (and no create-admin button anywhere)
    await expect(page.getByTestId('super-admin-role-badge')).toHaveText('Super admin');
    for (const tabId of [
      'admin-tab-users',
      'admin-tab-departments',
      'admin-tab-officers',
      'admin-tab-wardsAndCategories',
      'admin-tab-sla',
      'admin-tab-settings',
      'admin-tab-audit',
      'admin-tab-analytics',
    ]) {
      await expect(page.getByTestId(tabId)).toBeVisible();
    }
    await expect(page.getByRole('button', { name: /create admin|add admin|promote/i })).toHaveCount(0);

    // 2. Search seeded citizen by masked email and inspect drawer
    await page.getByLabel(/Search users/i).fill('c***@demo.com');
    const citizenRow = page.locator('tr', { hasText: 'c***@demo.com' }).first();
    await expect(citizenRow).toBeVisible({ timeout: 10_000 });
    await expect(citizenRow).toContainText('Active');
    await citizenRow.getByRole('button', { name: /Inspect/i }).click();

    await expect(page.getByText('Complaint counts by status (aggregate only)')).toBeVisible();

    // 3. Reveal contact with audit reason
    await page.getByRole('button', { name: /Reveal contact/i }).click();
    await expect(page.getByText(/recorded permanently in the admin audit log/i).first()).toBeVisible();
    await page.getByLabel(/Audit reason/i).fill('Playwright verification reveal check');
    await page.getByRole('dialog').last().getByRole('button', { name: /Reveal contact/i }).click();
    await expect(page.getByText('citizen@demo.com')).toBeVisible({ timeout: 10_000 });

    // 4. Restrict posting -> verify tracking 200 but POST /api/complaints 403 -> Allow posting
    await page.getByRole('button', { name: /Restrict posting/i }).click();
    await page.getByLabel(/Audit reason/i).fill('Playwright spam check');
    await page.getByRole('dialog').last().getByRole('button', { name: /Restrict posting/i }).click();
    await expect(page.getByRole('dialog').first().getByText('Posting restricted', { exact: true })).toBeVisible({ timeout: 10_000 });

    const trackWhileRestricted = await apiCtx.get(`${API_BASE}/complaints`, {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    expect(trackWhileRestricted.status()).toBe(200);

    const postWhileRestricted = await apiCtx.post(`${API_BASE}/complaints`, {
      headers: { Authorization: `Bearer ${citizenToken}` },
      multipart: {
        payload: {
          name: 'payload.json',
          mimeType: 'application/json',
          buffer: Buffer.from(
            JSON.stringify({
              categoryId,
              latitude: 13.0827,
              longitude: 80.2707,
              addressText: 'Anna Salai, Chennai',
              description: 'Playwright restriction enforcement verification complaint.',
              anonymous: false,
            })
          ),
        },
      },
    });
    expect(postWhileRestricted.status()).toBe(403);

    await page.getByRole('button', { name: /Allow posting/i }).click();
    await page.getByLabel(/Audit reason/i).fill('Playwright restriction cleared');
    await page.getByRole('dialog').last().getByRole('button', { name: /Allow posting/i }).click();
    await expect(page.getByRole('button', { name: /Restrict posting/i })).toBeVisible({ timeout: 10_000 });

    // 5. Suspend -> verify existing citizen JWT fails immediately and login fails -> Reactivate cleanly
    await page.getByRole('button', { name: /^Suspend$/i }).click();
    await page.getByLabel(/Audit reason/i).fill('Playwright suspension enforcement check');
    await page.getByRole('dialog').last().getByRole('button', { name: /^Suspend$/i }).click();
    await expect(page.getByRole('dialog').first().getByText('Suspended', { exact: true })).toBeVisible({ timeout: 10_000 });

    const useExistingTokenWhileSuspended = await apiCtx.get(`${API_BASE}/complaints`, {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    expect(useExistingTokenWhileSuspended.status()).toBe(401);

    const loginWhileSuspended = await apiCtx.post(`${API_BASE}/auth/login`, {
      data: { identifier: 'citizen@demo.com', password: 'DemoPass@2026' },
    });
    expect([401, 403]).toContain(loginWhileSuspended.status());

    await page.getByRole('button', { name: /^Reactivate$/i }).click();
    await page.getByLabel(/Audit reason/i).fill('Playwright account restored');
    await page.getByRole('dialog').last().getByRole('button', { name: /^Reactivate$/i }).click();
    await expect(page.getByRole('button', { name: /^Suspend$/i })).toBeVisible({ timeout: 10_000 });

    const loginAfterReactivate = await apiCtx.post(`${API_BASE}/auth/login`, {
      data: { identifier: 'citizen@demo.com', password: 'DemoPass@2026' },
    });
    expect(loginAfterReactivate.status()).toBe(200);

    // 6. Close drawer, verify Tamil toggle renders "சூப்பர் அட்மின்", then check Audit log entries
    await page.keyboard.press('Escape');
    await page.getByTestId('admin-tab-audit').click();
    await expect(page.getByText('REVEAL_CONTACT').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('SUSPEND').first()).toBeVisible();
    await expect(page.getByText('REACTIVATE').first()).toBeVisible();

    await page.getByTestId('lang-toggle').click();
    await expect(page.getByTestId('super-admin-role-badge')).toHaveText('சூப்பர் அட்மின்');
    await page.getByTestId('lang-toggle').click();

    await apiCtx.dispose();
  });
});
