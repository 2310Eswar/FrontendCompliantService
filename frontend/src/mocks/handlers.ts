import { http, HttpResponse, type HttpHandler } from 'msw';
import { isMockGroupEnabled } from '@/api/mockConfig';
import {
  mockAnalyticsHotspots,
  mockAnalyticsSummary,
  mockComplaintOverrides,
  mockFeedbackState,
  mockNotificationsState,
  mockPublicSlaReport,
  mockPublicTrackMap,
} from './mockStore';

export function buildMockHandlers(): HttpHandler[] {
  const handlers: HttpHandler[] = [];

  if (isMockGroupEnabled('notifications')) {
    handlers.push(
      http.get('/api/notifications', () => {
        const unreadCount = mockNotificationsState.filter((n) => !n.read).length;
        return HttpResponse.json({
          items: mockNotificationsState,
          unreadCount,
        });
      }),
      http.post('/api/notifications/:id/read', ({ params }) => {
        const id = String(params.id);
        const item = mockNotificationsState.find((n) => n.id === id);
        if (item) {
          item.read = true;
        }
        return HttpResponse.json({ id, read: true });
      }),
      http.post('/api/notifications/read-all', () => {
        let updatedCount = 0;
        for (const item of mockNotificationsState) {
          if (!item.read) {
            item.read = true;
            updatedCount += 1;
          }
        }
        return HttpResponse.json({ updatedCount });
      })
    );
  }

  if (isMockGroupEnabled('feedback')) {
    handlers.push(
      http.post('/api/complaints/:id/feedback', async ({ params, request }) => {
        const complaintId = String(params.id);
        const body = (await request.json()) as { rating: number; comment?: string };
        const record = {
          complaintId,
          rating: Number(body.rating ?? 5),
          comment: String(body.comment ?? '').trim(),
          submittedAt: new Date().toISOString(),
        };
        mockFeedbackState.set(complaintId, record);
        return HttpResponse.json(record, { status: 201 });
      }),
      http.post('/api/complaints/:id/close', ({ params }) => {
        const complaintId = String(params.id);
        const updatedAt = new Date().toISOString();
        mockComplaintOverrides.set(complaintId, { status: 'CLOSED', updatedAt });
        return HttpResponse.json({
          complaintId,
          status: 'CLOSED',
          closedAt: updatedAt,
        });
      }),
      http.post('/api/complaints/:id/reopen', async ({ params, request }) => {
        const complaintId = String(params.id);
        const body = (await request.json()) as { reason?: string };
        const updatedAt = new Date().toISOString();
        const reason = String(body?.reason ?? '').trim();
        mockComplaintOverrides.set(complaintId, {
          status: 'REOPENED',
          reason,
          updatedAt,
        });
        return HttpResponse.json({
          complaintId,
          status: 'REOPENED',
          reason,
          reopenedAt: updatedAt,
        });
      })
    );
  }

  if (isMockGroupEnabled('analytics')) {
    handlers.push(
      http.get('/api/admin/analytics/summary', () => {
        return HttpResponse.json(mockAnalyticsSummary);
      }),
      http.get('/api/admin/analytics/hotspots', () => {
        return HttpResponse.json(mockAnalyticsHotspots);
      }),
      http.get('/api/admin/analytics/export.csv', () => {
        const lines = [
          'department,compliance_percent,resolved_count',
          ...mockAnalyticsSummary.departmentRanking.map(
            (r) => `"${r.department}",${r.compliancePercent},${r.resolvedCount}`
          ),
        ];
        return new HttpResponse(lines.join('\n'), {
          status: 200,
          headers: {
            'Content-Type': 'text/csv;charset=utf-8',
            'Content-Disposition': 'attachment; filename="analytics-summary.csv"',
          },
        });
      })
    );
  }

  if (isMockGroupEnabled('public-tracking')) {
    handlers.push(
      http.get('/api/public/track/:token', ({ params }) => {
        const token = String(params.token);
        const record = mockPublicTrackMap[token];
        if (!record) {
          return HttpResponse.json({ message: 'Not found' }, { status: 404 });
        }
        return HttpResponse.json(record);
      }),
      http.get('/api/public/sla-report', () => {
        return HttpResponse.json(mockPublicSlaReport);
      })
    );
  }

  return handlers;
}
