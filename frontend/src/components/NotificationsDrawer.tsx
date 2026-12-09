import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { MockBadge } from '@/components/ui/MockBadge';
import { useAuth } from '@/context/AuthContext';
import type { MockNotificationItem } from '@/mocks/mockStore';

interface NotificationsResponse {
  items: MockNotificationItem[];
  unreadCount: number;
}

export const NotificationsDrawer: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const enabled = isMockGroupEnabled('notifications');

  const { data } = useQuery({
    queryKey: ['notifications', user?.id ?? null],
    enabled,
    queryFn: async () => {
      const res = await api.get<NotificationsResponse>('/notifications');
      return res.data;
    },
    staleTime: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/notifications/${encodeURIComponent(id)}/read`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notifications/read-all');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  if (!enabled) return null;

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="notifications-trigger"
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border px-2.5 text-ink hover:bg-surface-muted"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">
          {t('notifications.openLabel', 'Notifications ({{count}} unread)', {
            count: unread,
          })}
        </span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-crimson px-1 font-ticket text-[10px] font-bold text-white"
          >
            {unread}
          </span>
        )}
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t('notifications.title', 'Notifications')}
        description={t('notifications.subtitle', 'Updates on your reports and requests')}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <MockBadge group="notifications" />
            {unread > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t('notifications.markAllRead', 'Mark all read')}
              </Button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">
              {t('notifications.empty', 'No notifications yet.')}
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-md border p-3 text-sm ${
                    item.read
                      ? 'border-border bg-surface text-ink-muted'
                      : 'border-brand/40 bg-brand-soft/40 text-ink'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold">{item.title}</div>
                    <span className="font-ticket text-[11px] text-ink-muted">
                      {item.ticketNo}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">{item.message}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <time className="text-[11px] text-ink-muted">
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(item.id)}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        {t('notifications.markRead', 'Mark read')}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Dialog>
    </>
  );
};
