import { test, expect, request } from '@playwright/test';

const MAILHOG_API = 'http://localhost:8025/api/v2/messages';
const API_BASE = 'http://localhost:5173/api';

async function fetchLatestOtpForEmail(email: string): Promise<string> {
  const apiCtx = await request.newContext();
  for (let attempt = 0; attempt < 15; attempt++) {
    const res = await apiCtx.get(MAILHOG_API);
    if (res.ok()) {
      const data = await res.json();
      const items = data.items || [];
      for (const msg of items) {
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

test.describe('Phase 2 Auth E2E Flow against Docker Compose + MailHog', () => {
  test('Citizen OTP signup via MailHog, login, i18n toggle, and Officer forced password change', async ({ page }) => {
    const uniqueEmail = `citizen.${Date.now()}@demo.com`;
    const citizenPass = 'CitizenE2E#2026';

    // 1. Register citizen with email
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: /Citizen Registration/i })).toBeVisible();
    await page.screenshot({ path: 'e2e-screenshots/01-register.png', fullPage: true });

    await page.fill('#fullName', 'Playwright Citizen');
    await page.fill('#email', uniqueEmail);
    await page.fill('#reg-password', citizenPass);
    await page.click('button[type="submit"]');

    await expect(page.getByRole('heading', { name: /Verify 6-Digit OTP/i })).toBeVisible();
    await page.screenshot({ path: 'e2e-screenshots/02-verify-otp.png', fullPage: true });

    // 2. Read real OTP from MailHog
    const otpCode = await fetchLatestOtpForEmail(uniqueEmail);
    await page.fill('#otp', otpCode);
    await page.click('button[type="submit"]');
    await expect(page.getByText(/Account verified!/i)).toBeVisible();

    // 3. Login as newly verified citizen -> redirects to /citizen
    await page.waitForURL('**/login');
    await page.screenshot({ path: 'e2e-screenshots/03-login.png', fullPage: true });
    await page.fill('#identifier', uniqueEmail);
    await page.fill('#password', citizenPass);
    await page.click('button[type="submit"]');

    await page.waitForURL('**/citizen');
    await expect(page.getByTestId('citizen-portal')).toBeVisible();
    await page.screenshot({ path: 'e2e-screenshots/04-citizen-portal.png', fullPage: true });

    // Toggle language to Tamil and back
    await page.click('[data-testid="lang-toggle"]');
    await expect(page.getByText(/குடிமக்கள் புகார் பதிவு அமைப்பு/i)).toBeVisible();
    await page.screenshot({ path: 'e2e-screenshots/05-tamil-i18n.png', fullPage: true });
    await page.click('[data-testid="lang-toggle"]');

    // Logout
    await page.click('[data-testid="logout-btn"]');
    await page.waitForURL('**/login');

    // 4. Admin provisions a new officer with mustChangePassword=true
    const apiCtx = await request.newContext();
    const adminLoginRes = await apiCtx.post(`${API_BASE}/auth/login`, {
      data: { identifier: 'admin@civic.gov', password: 'DemoPass@2026' },
    });
    expect(adminLoginRes.ok()).toBeTruthy();
    const adminBody = await adminLoginRes.json();

    const officerEmail = `officer.${Date.now()}@civic.gov`;
    const tempPass = 'TempOfficer#2026';
    const newOfficerPass = 'UpdatedOfficer#2026';

    const createOffRes = await apiCtx.post(`${API_BASE}/admin/officers`, {
      headers: { Authorization: `Bearer ${adminBody.accessToken}` },
      data: {
        fullName: 'Playwright Field Officer',
        email: officerEmail,
        mobile: `+9198${String(Date.now()).slice(-8)}`,
        temporaryPassword: tempPass,
        departmentId: 'd1000000-0000-0000-0000-000000000001',
        wardId: 'f1000000-0000-0000-0000-000000000001',
        level: 0,
        designation: 'Field Engineer',
      },
    });
    expect(createOffRes.status()).toBe(201);
    await apiCtx.dispose();

    // 5. Officer logs in -> forced redirect to /change-password
    await page.fill('#identifier', officerEmail);
    await page.fill('#password', tempPass);
    await page.click('button[type="submit"]');

    await page.waitForURL('**/change-password');
    await expect(page.getByText(/You must update your temporary password/i)).toBeVisible();
    await page.screenshot({ path: 'e2e-screenshots/06-forced-change-password.png', fullPage: true });

    await page.fill('#currentPassword', tempPass);
    await page.fill('#newPassword', newOfficerPass);
    await page.fill('#confirmPassword', newOfficerPass);
    await page.click('button[type="submit"]');

    await page.waitForURL('**/officer');
    await expect(page.getByTestId('officer-portal')).toBeVisible();
    await page.screenshot({ path: 'e2e-screenshots/07-officer-portal.png', fullPage: true });
  });
});
