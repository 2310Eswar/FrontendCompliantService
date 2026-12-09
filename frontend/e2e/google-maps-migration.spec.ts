import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

type MockRole = 'CITIZEN' | 'OFFICER' | 'ADMIN';

async function stubBackendForMapsE2E(page: Page, role: MockRole) {
  page.on('pageerror', (err) => console.error('[PAGEERROR]', err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error('[CONSOLE_ERR]', msg.text());
  });

  const userByRole = {
    CITIZEN: {
      id: 'u-citizen-1',
      fullName: 'Maya Citizen',
      email: 'citizen@demo.com',
      mobile: '9876543210',
      role: 'CITIZEN',
      mustChangePassword: false,
    },
    OFFICER: {
      id: 'u-officer-1',
      fullName: 'Junior Engineer',
      email: 'officer@demo.com',
      mobile: '9876543211',
      role: 'OFFICER',
      level: 1,
      departmentId: 'd-1',
      wardId: 'w-1',
      designation: 'Junior Engineer',
      mustChangePassword: false,
    },
    ADMIN: {
      id: 'u-admin-1',
      fullName: 'Super Admin',
      email: 'admin@demo.com',
      mobile: '9876543212',
      role: 'ADMIN',
      mustChangePassword: false,
    },
  };

  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
    const reqUrl = new URL(route.request().url());
    const pathname = reqUrl.pathname;

    if (pathname.endsWith('/auth/refresh')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'e2e-mock-token',
          expiresInSeconds: 900,
          user: userByRole[role],
        }),
      });
    }

    if (pathname.endsWith('/public/settings')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          demoTimingActive: false,
          centerLatitude: 13.0827,
          centerLongitude: 80.2707,
        }),
      });
    }

    if (pathname.endsWith('/notifications')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], unreadCount: 0 }),
      });
    }

    if (pathname.endsWith('/categories')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'cat-1',
            name: 'Drainage overflow',
            description: 'Blocked drain or storm water',
            defaultPriority: 'HIGH',
            slaHours: 24,
            active: true,
          },
        ]),
      });
    }

    if (pathname.endsWith('/geo/reverse')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          address: 'Anna Salai, Chennai',
          displayName: 'Anna Salai, Chennai',
          fallback: false,
        }),
      });
    }

    if (pathname.endsWith('/geo/search')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            {
              displayName: 'Gemini Circle, Anna Salai, Chennai',
              latitude: 13.0524,
              longitude: 80.2508,
            },
          ],
          fallback: false,
        }),
      });
    }

    if (pathname.endsWith('/complaints/nearby')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'near-1',
            ticketNo: 'CMP-2026-000042',
            title: 'Drainage overflow near Anna Salai',
            categoryName: 'Drainage overflow',
            status: 'IN_PROGRESS',
            distanceMeters: 22,
            affectedCount: 3,
          },
        ]),
      });
    }

    if (pathname.endsWith('/officer/complaints/c-officer-1')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'c-officer-1',
          ticketNo: 'CMP-2026-000101',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          merged: false,
          escalationLevel: 1,
          affectedCount: 1,
          categoryName: 'Drainage overflow',
          departmentName: 'Stormwater & Drainage',
          wardNumber: 10,
          wardName: 'Anna Salai Central',
          anonymous: false,
          citizenDisplayName: 'Maya Citizen',
          latitude: 13.0827,
          longitude: 80.2707,
          accuracyMeters: 15,
          address: 'Anna Salai, Chennai',
          addressSource: 'GEOCODED',
          description: 'Roadside storm drain overflowing.',
          photoLocationMatches: true,
          slaState: 'ON_TRACK',
          slaWindowSeconds: 86400,
          slaDueAt: new Date(Date.now() + 3600_000).toISOString(),
          createdAt: new Date(Date.now() - 3600_000).toISOString(),
          updatedAt: new Date().toISOString(),
          timeline: [],
          comments: [],
          attachments: [],
          allowedActions: [],
          blockedReasons: {},
        }),
      });
    }

    if (pathname.endsWith('/officer/reassignment-candidates')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }

    if (pathname.endsWith('/admin/users')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          content: [],
          totalElements: 0,
          totalPages: 0,
          number: 0,
          size: 20,
        }),
      });
    }

    if (pathname.endsWith('/admin/wards')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          content: [
            {
              id: 'w-10',
              wardNumber: 10,
              name: 'Ward 10 — Anna Salai',
              areaSqKm: 4.2,
              protected: false,
              boundary: {
                type: 'MultiPolygon',
                coordinates: [
                  [
                    [
                      [80.25, 13.06],
                      [80.28, 13.06],
                      [80.28, 13.09],
                      [80.25, 13.09],
                      [80.25, 13.06],
                    ],
                  ],
                ],
              },
            },
          ],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 50,
        }),
      });
    }

    if (pathname.endsWith('/admin/categories')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }

    if (pathname.endsWith('/admin/departments')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ content: [], totalElements: 0, totalPages: 0 }),
      });
    }

    if (pathname.endsWith('/admin/analytics/summary')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          slaCompliancePercent: 92,
          avgResolutionHours: 14,
          totalResolved: 120,
          departmentRanking: [
            { department: 'Road Maintenance', compliancePercent: 94, resolvedCount: 55 },
          ],
          categoryTrends: [{ category: 'Drainage overflow', total: 40, open: 5, resolved: 35 }],
        }),
      });
    }

    if (pathname.endsWith('/admin/analytics/hotspots')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            lat: 13.0827,
            lng: 80.2707,
            intensity: 0.9,
            count: 14,
            wardName: 'Ward 10',
            categoryName: 'Drainage overflow',
          },
          {
            lat: 13.0604,
            lng: 80.2496,
            intensity: 0.65,
            count: 7,
            wardName: 'Ward 14',
            categoryName: 'Road damage',
          },
        ]),
      });
    }

    if (pathname.endsWith('/public/sla-report')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          generatedAt: new Date().toISOString(),
          slaCompliancePercent: 91,
          avgResolutionHours: 16,
          totalOpen: 18,
          totalResolved: 210,
          byDepartment: [
            {
              department: 'Water Supply',
              slaCompliancePercent: 91,
              openCount: 4,
              resolvedCount: 95,
            },
          ],
          wardHotspots: [
            {
              lat: 13.0827,
              lng: 80.2707,
              intensity: 0.85,
              count: 12,
              wardName: 'Ward 10',
              categoryName: 'Drainage overflow',
            },
          ],
        }),
      });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
}

test.describe('Google Maps Migration Screens (Mocked Maps — Zero External API Calls)', () => {
  test('Citizen Report Issue: draggable pin, 44px locate control, nearby duplicate, and Nominatim attribution', async ({
    page,
  }) => {
    const externalGoogleCalls: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('maps.googleapis.com')) {
        externalGoogleCalls.push(req.url());
      }
    });

    await page.addInitScript(() => {
      (window as unknown as { __CIVIC_MOCK_MAPS__?: boolean }).__CIVIC_MOCK_MAPS__ = true;
    });
    await stubBackendForMapsE2E(page, 'CITIZEN');

    await page.goto('/citizen/report');
    await expect(page.getByRole('heading', { name: /Report an issue/i })).toBeVisible();

    await page.getByRole('button', { name: /Drainage overflow/i }).click();
    await page.getByRole('button', { name: 'Next' }).click();

    await expect(page.getByTestId('app-map-canvas')).toBeVisible();
    await expect(page.locator('.leaflet-container')).toHaveCount(0);

    const locateBtn = page.getByTestId('map-locate-btn');
    await expect(locateBtn).toBeVisible();
    const box = await locateBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);

    // Move pin via keyboard arrow drag and confirm coordinate state & duplicate detection trigger
    const pin = page.getByTestId('app-map-pin');
    await expect(pin).toHaveAttribute('data-draggable', 'true');
    const beforeLng = Number(await pin.getAttribute('data-lng'));
    await pin.focus();
    await pin.press('ArrowRight');
    await expect
      .poll(async () => Number(await pin.getAttribute('data-lng')))
      .toBeGreaterThan(beforeLng);

    await expect(page.getByTestId('nearby-duplicate-card')).toBeVisible();
    await expect(page.getByTestId('nominatim-attribution')).toContainText(
      'OpenStreetMap contributors'
    );
    expect(externalGoogleCalls).toHaveLength(0);
  });

  test('Failure fallback (AUTH_FAILURE) shows clear guidance without blocking manual address entry', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (
        window as unknown as {
          __CIVIC_MOCK_MAPS__?: boolean;
          __CIVIC_MOCK_MAP_FAILURE__?: string;
        }
      ).__CIVIC_MOCK_MAPS__ = false;
      (
        window as unknown as {
          __CIVIC_MOCK_MAP_FAILURE__?: string;
        }
      ).__CIVIC_MOCK_MAP_FAILURE__ = 'AUTH_FAILURE';
    });
    await stubBackendForMapsE2E(page, 'CITIZEN');

    await page.goto('/citizen/report');
    await page.getByRole('button', { name: /Drainage overflow/i }).click();
    await page.getByRole('button', { name: 'Next' }).click();

    await expect(page.getByTestId('map-fallback-panel')).toBeVisible();
    await page.fill('#report-address', 'Manual fallback landmark near Anna Salai');
    await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  test('Officer Workspace renders static non-draggable AppMap pin', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __CIVIC_MOCK_MAPS__?: boolean }).__CIVIC_MOCK_MAPS__ = true;
    });
    await stubBackendForMapsE2E(page, 'OFFICER');

    await page.goto('/officer/complaints/c-officer-1');
    await expect(page.getByTestId('app-map-canvas')).toBeVisible();
    await expect(page.getByTestId('app-map-pin')).toHaveAttribute('data-draggable', 'false');
    await expect(page.locator('.leaflet-container')).toHaveCount(0);
  });

  test('Admin Ward Boundary Preview renders GeoJSON polygon layer', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __CIVIC_MOCK_MAPS__?: boolean }).__CIVIC_MOCK_MAPS__ = true;
    });
    await stubBackendForMapsE2E(page, 'ADMIN');

    await page.goto('/admin');
    await page.getByTestId('admin-tab-wardsAndCategories').click();
    await expect(page.getByTestId('app-map-canvas')).toBeVisible();
    await expect(page.getByTestId('app-map-geojson')).toBeVisible();
    await expect(page.locator('.leaflet-container')).toHaveCount(0);
  });

  test('Admin Analytics & Public SLA Report render heat + clusters and Help discloses map privacy', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __CIVIC_MOCK_MAPS__?: boolean }).__CIVIC_MOCK_MAPS__ = true;
    });
    await stubBackendForMapsE2E(page, 'ADMIN');

    await page.goto('/admin/analytics');
    await expect(page.getByTestId('app-map-canvas')).toBeVisible();
    await expect(page.getByTestId('app-map-heat')).toBeVisible();
    await expect(page.getByTestId('app-map-clusters')).toBeVisible();

    await page.goto('/public/sla-report');
    await expect(page.getByTestId('app-map-canvas')).toBeVisible();
    await expect(page.getByTestId('app-map-heat')).toBeVisible();
    await expect(page.getByTestId('app-map-clusters')).toBeVisible();

    await page.goto('/help');
    await expect(
      page.getByRole('heading', { name: /Map display & address lookup privacy/i })
    ).toBeVisible();
  });
});
