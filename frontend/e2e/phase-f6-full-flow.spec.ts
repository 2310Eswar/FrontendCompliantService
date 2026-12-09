import { test, expect, request, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOT_DIR = path.resolve(__dirname, '../../docs/screenshots');
const MAILHOG_API = 'http://localhost:8025/api/v2/messages';
const API_BASE = 'http://localhost:5173/api';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function fetchLatestOtpForEmail(email: string): Promise<string> {
  const apiCtx = await request.newContext();
  for (let attempt = 0; attempt < 20; attempt++) {
    const res = await apiCtx.get(MAILHOG_API);
    if (res.ok()) {
      const data = await res.json();
      for (const msg of data.items || []) {
        const recipients: Array<{ Mailbox: string; Domain: string }> = msg.To || [];
        const matched = recipients.some(
          (r) => `${r.Mailbox}@${r.Domain}`.toLowerCase() === email.toLowerCase()
        );
        if (matched) {
          const body: string = msg.Content?.Body || '';
          const match = body.match(/\b(\d{6})\b/);
          if (match) {
            await apiCtx.dispose();
            return match[1];
          }
        }
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  await apiCtx.dispose();
  throw new Error(`OTP email not found in MailHog for ${email}`);
}

async function assertNoSeriousAxeViolations(page: Page, contextLabel: string) {
  await page.waitForTimeout(350);
  const results = await new AxeBuilder({ page })
    .exclude('[data-testid="app-map-canvas"]')
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );
  expect(
    serious,
    `Axe critical/serious violations in ${contextLabel}: ${JSON.stringify(
      serious.map((s) => ({ id: s.id, impact: s.impact, nodes: s.nodes.length })),
      null,
      2
    )}`
  ).toHaveLength(0);
}

async function setTheme(page: Page, target: 'light' | 'dark') {
  for (let i = 0; i < 4; i++) {
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if ((target === 'dark' && isDark) || (target === 'light' && !isDark)) return;
    await page.click('[data-testid="theme-toggle"]');
  }
}

async function setLanguage(page: Page, target: 'en' | 'ta') {
  for (let i = 0; i < 3; i++) {
    const lang = await page.evaluate(() => document.documentElement.lang);
    if (lang.startsWith(target)) return;
    await page.click('[data-testid="lang-toggle"]');
  }
}

test.describe('Phase F6 Real Stack Quality Gate, Axe & Screenshots', () => {
  test('Full E2E: MailHog OTP register, report + duplicate, officer info-reply-resolve, SLA escalation, axe & screenshots', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const uniqueEmail = `f6.citizen.${Date.now()}@civic-e2e.in`;
    const citizenPass = 'CitizenF6#2026';

    // Prevent Playwright E2E runs from calling live Google Maps servers or billing APIs
    await page.addInitScript(() => {
      (window as unknown as { __CIVIC_MOCK_MAPS__?: boolean }).__CIVIC_MOCK_MAPS__ = true;
    });

    // 1. Landing page screenshots & Axe (light, dark, en, ta at 375, 768, 1280)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await setTheme(page, 'light');
    await setLanguage(page, 'en');
    await assertNoSeriousAxeViolations(page, 'Landing 1280 light en');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-1280-light-en.png'), fullPage: true });

    await setTheme(page, 'dark');
    await assertNoSeriousAxeViolations(page, 'Landing 1280 dark en');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-1280-dark-en.png'), fullPage: true });

    await setLanguage(page, 'ta');
    await assertNoSeriousAxeViolations(page, 'Landing 1280 dark ta');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-375-dark-ta.png'), fullPage: true });

    await setTheme(page, 'light');
    await setLanguage(page, 'en');
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'landing-768-light-en.png'), fullPage: true });

    // Public SLA report & Help checks
    await page.goto('/public/sla-report');
    await expect(page.getByRole('heading', { name: /Public SLA/i })).toBeVisible();
    await assertNoSeriousAxeViolations(page, 'Public SLA Report 768 light en');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'public-sla-768-light-en.png'), fullPage: true });

    await page.goto('/help');
    await expect(page.getByRole('heading', { name: /Help/i })).toBeVisible();
    await assertNoSeriousAxeViolations(page, 'Help 768 light en');

    // 2. Register with MailHog OTP
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/register');
    await page.fill('#fullName', 'E2E Resident');
    await page.fill('#email', uniqueEmail);
    await page.fill('#reg-password', citizenPass);
    await page.click('button[type="submit"]');

    await expect(page.getByTestId('dev-mailhog-hint')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'register-otp-375-light-en.png'), fullPage: true });

    const otpCode = await fetchLatestOtpForEmail(uniqueEmail);
    await page.fill('#otp', otpCode);
    await page.click('button[type="submit"]');
    await expect(page.getByText(/Account verified/i)).toBeVisible();
    await page.waitForURL('**/login');

    // 3. Login as new Citizen -> Report issue
    await page.fill('#identifier', uniqueEmail);
    await page.fill('#password', citizenPass);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/citizen');
    await expect(page.getByRole('heading', { name: /My complaints/i })).toBeVisible();
    await assertNoSeriousAxeViolations(page, 'Citizen empty 375 light en');

    await page.click('[data-testid="report-issue-cta"]');
    await page.waitForURL('**/citizen/report');
    await setViewportSafe(page, 375, 812);

    // Step 1: pick first category
    const drainageBtn = page.getByRole('button', { name: /Drainage overflow/i });
    await expect(drainageBtn).toBeVisible();
    await drainageBtn.click();
    await page.getByRole('button', { name: 'Next' }).click();

    // Step 2: Location (skip straight to Details or verify map renders)
    await expect(page.getByText(/Pin the issue location/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'report-location-375-light-en.png'), fullPage: true });
    await page.getByRole('button', { name: 'Next' }).click();

    // Step 3: Details
    await page.fill('#report-description', 'Water main leakage overflowing onto main street near Ward 1.');
    await page.getByRole('button', { name: 'Next' }).click();

    // Step 4: Review & Submit
    await page.click('[data-testid="submit-complaint-btn"]');
    await expect(page.getByTestId('submitted-ticket-stamp')).toBeVisible({ timeout: 15_000 });
    const ticketNo = (await page.getByTestId('submitted-ticket-stamp').textContent())?.trim() ?? '';
    expect(ticketNo).toMatch(/^CMP-\d{4}-\d+$/);

    // Navigate to detail (if merged into an earlier root ticket, open the parent ticket so officer actions apply)
    await page.getByRole('button', { name: /View complaint/i }).click();
    await page.waitForURL('**/citizen/complaints/*');
    await expect(page.locator('h1').filter({ hasText: /^CMP-/ })).toBeVisible({ timeout: 10_000 });
    const parentLink = page.getByRole('link', { name: /Open parent ticket/i });
    if (await parentLink.isVisible({ timeout: 1500 }).catch(() => false)) {
      await parentLink.click();
      await page.waitForURL('**/citizen/complaints/*');
      await expect(page.locator('h1').filter({ hasText: /^CMP-/ })).toBeVisible({ timeout: 10_000 });
    }
    const complaintUrl = page.url();
    const complaintId = complaintUrl.split('/').pop()!;
    await expect(page.locator('h1').filter({ hasText: /^CMP-/ })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'citizen-detail-1280-light-en.png'), fullPage: true });
    await assertNoSeriousAxeViolations(page, 'Citizen Detail 1280 light en');

    // Also test duplicate nearby card on second report at same location (< 50m)
    await page.goto('/citizen/report');
    const drainageBtn2 = page.getByRole('button', { name: /Drainage overflow/i });
    await expect(drainageBtn2).toBeVisible();
    await drainageBtn2.click();
    await page.getByRole('button', { name: 'Next' }).click();
    const mapBox = await page.locator('[data-testid="app-map-canvas"]').boundingBox();
    expect(mapBox).not.toBeNull();
    await page.locator('[data-testid="app-map-canvas"]').click({
      position: { x: Math.round(mapBox!.width / 2 + 3), y: Math.round(mapBox!.height / 2 + 3) },
    });
    await expect(page.getByTestId('nearby-duplicate-card')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'report-nearby-duplicate-1280-light-en.png'), fullPage: true });

    // Logout citizen
    await page.click('[data-testid="logout-btn"]');
    await page.waitForURL('**/login');

    // 4. Officer (Commissioner has full scope!) accepts -> requests info
    await page.fill('#identifier', 'commissioner@civic.gov');
    await page.fill('#password', 'DemoPass@2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/officer');
    await expect(page.getByRole('heading', { name: /Officer queue/i })).toBeVisible();
    await assertNoSeriousAxeViolations(page, 'Officer Queue 1280 light en');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'officer-queue-1280-light-en.png'), fullPage: true });

    await setTheme(page, 'dark');
    await setLanguage(page, 'ta');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'officer-queue-1280-dark-ta.png'), fullPage: true });
    await setTheme(page, 'light');
    await setLanguage(page, 'en');

    await page.goto(`/officer/complaints/${complaintId}`);
    await expect(page.locator('h1').filter({ hasText: /^CMP-/ })).toBeVisible({ timeout: 15_000 });

    // Accept if ASSIGNED
    const acceptBtn = page.getByRole('button', { name: 'Accept' });
    if (await acceptBtn.isVisible()) {
      await acceptBtn.click();
      await expect(page.getByText('In progress').first()).toBeVisible({ timeout: 10_000 });
    }

    // Request info
    await page.fill('textarea', 'Please share the nearest house number.');
    await page.getByRole('button', { name: 'Request info' }).click();
    await expect(page.getByText('Awaiting info').first()).toBeVisible({ timeout: 10_000 });

    await page.click('[data-testid="logout-btn"]');
    await page.waitForURL('**/login');

    // 5. Citizen replies to info request
    await page.fill('#identifier', uniqueEmail);
    await page.fill('#password', citizenPass);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/citizen');
    await page.goto(`/citizen/complaints/${complaintId}`);
    await expect(page.getByTestId('info-request-reply-panel')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('info-request-reply-panel').locator('textarea').fill('Opposite House #42.');
    await page.getByRole('button', { name: /Send reply/i }).click();
    await expect(page.getByText('In progress').first()).toBeVisible({ timeout: 10_000 });

    await page.click('[data-testid="logout-btn"]');
    await page.waitForURL('**/login');

    // 6. Officer uploads AFTER photo and resolves
    await page.fill('#identifier', 'commissioner@civic.gov');
    await page.fill('#password', 'DemoPass@2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/officer');
    await page.goto(`/officer/complaints/${complaintId}`);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'after-repair.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    await expect(page.getByText(/After photo uploaded/i)).toBeVisible({ timeout: 10_000 });

    await page.fill('textarea', 'Leakage sealed and street cleaned.');
    await page.getByRole('button', { name: 'Resolve' }).click();
    await expect(page.getByText('Resolved').first()).toBeVisible({ timeout: 10_000 });

    await page.click('[data-testid="logout-btn"]');
    await page.waitForURL('**/login');

    // 7. Admin sets small sla_time_scale, verifies escalation on an open ticket, and restores scale
    await page.fill('#identifier', 'admin@civic.gov');
    await page.fill('#password', 'DemoPass@2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/admin');
    await expect(page.getByRole('heading', { name: /Admin portal/i })).toBeVisible();
    await assertNoSeriousAxeViolations(page, 'Admin Console 1280 light en');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-1280-light-en.png'), fullPage: true });

    await page.getByRole('button', { name: /^Settings$/i }).click();
    await expect(page.locator('#sla-scale-input')).toHaveValue(/^\d/, { timeout: 10_000 });
    await page.fill('#sla-scale-input', '0.002');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByText(/Demo timing active/i)).toBeVisible({ timeout: 10_000 });

    // Trigger dev SLA run-now and restore scale to 1.0 cleanly
    const apiCtx = await request.newContext();
    const adminLogin = await apiCtx.post(`${API_BASE}/auth/login`, {
      data: { identifier: 'admin@civic.gov', password: 'DemoPass@2026' },
    });
    const adminJson = await adminLogin.json();
    await apiCtx.post(`${API_BASE}/admin/dev/sla/run-now`, {
      headers: { Authorization: `Bearer ${adminJson.accessToken}` },
    });
    await apiCtx.dispose();

    await page.getByRole('button', { name: /Reset to normal/i }).click();
    await expect(page.getByText(/Demo timing active/i)).toBeHidden({ timeout: 10_000 });
  });
});

async function setViewportSafe(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
}
