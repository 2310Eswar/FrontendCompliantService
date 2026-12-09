import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { m } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Paperclip,
  Search,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { useAuth } from '@/context/AuthContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { useLiveQueue } from '@/hooks/useLiveQueries';
import { syncServerClock } from '@/hooks/useServerClock';
import { parseApiError } from '@/utils/apiError';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { OfficerSlaPanel } from '@/components/officer/OfficerSlaPanel';
import { MOTION_SPRING } from '@/tokens/motion';
import type { ComplaintStatus } from '@/types';

type PriorityType = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export const OfficerQueuePage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: publicSettings } = usePublicSettings();
  const queryClient = useQueryClient();

  const [ticketInput, setTicketInput] = useState('');
  const [ticketNo, setTicketNo] = useState('');
  const [status, setStatus] = useState<'' | ComplaintStatus>('');
  const [priority, setPriority] = useState<'' | PriorityType>('');
  const [wardId, setWardId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [escalationLevel, setEscalationLevel] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine' | 'unassigned'>('all');
  const [page, setPage] = useState(0);

  const [quickDialog, setQuickDialog] = useState<{
    action: 'REQUEST_INFO' | 'RESOLVE' | 'FORWARD_TO_HEAD';
    item: Schemas['OfficerQueueItemDto'];
  } | null>(null);
  const [dialogText, setDialogText] = useState('');

  const officerLevel = user?.level ?? 0;

  const { data: wards } = useQuery({
    queryKey: ['wards-lookup'],
    queryFn: () => typedApi.get('/api/wards'),
    staleTime: 5 * 60_000,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories-active'],
    queryFn: () => typedApi.get('/api/categories'),
    staleTime: 5 * 60_000,
  });

  const { data: summary } = useLiveQueue(
    ['officer-dashboard-summary', user?.id ?? null],
    async () => {
      const res = await typedApi.getWithMeta('/api/officer/dashboard-summary');
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      return res.data;
    },
    { intervalMs: 25_000 }
  );

  const {
    data: queuePage,
    isLoading,
    isError,
    refetch,
  } = useLiveQueue(
    [
      'officer-queue',
      user?.id ?? null,
      { ticketNo, status, priority, wardId, categoryId, escalationLevel, scopeFilter, page },
    ],
    async () => {
      const res = await typedApi.getWithMeta('/api/officer/complaints', {
        query: {
          ticketNo: ticketNo || undefined,
          status: status || undefined,
          priority: priority || undefined,
          wardId: wardId || undefined,
          categoryId: categoryId || undefined,
          escalationLevel: escalationLevel !== '' ? Number(escalationLevel) : undefined,
          assignedToMe: scopeFilter === 'mine' ? true : undefined,
          unassignedQueue: scopeFilter === 'unassigned' ? true : undefined,
          page,
          size: 15,
          sortBy: 'slaDueAt',
          direction: 'asc',
        },
      });
      syncServerClock(res.serverDateHeader);
      return res.data;
    },
    { intervalMs: 20_000 }
  );

  const acceptMutation = useMutation({
    mutationFn: async (id: string) => {
      return typedApi.post('/api/officer/complaints/{id}/accept', {
        pathParams: { id },
        body: {},
      });
    },
    onSuccess: () => {
      toast.success(t('officer.acceptedSuccess', 'Complaint accepted'));
      void queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-dashboard-summary'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const dialogMutation = useMutation({
    mutationFn: async ({
      action,
      id,
      text,
    }: {
      action: 'REQUEST_INFO' | 'RESOLVE' | 'FORWARD_TO_HEAD';
      id: string;
      text: string;
    }) => {
      if (action === 'REQUEST_INFO') {
        return typedApi.post('/api/officer/complaints/{id}/send-info-request', {
          pathParams: { id },
          body: { message: text },
        });
      }
      if (action === 'FORWARD_TO_HEAD') {
        return typedApi.post('/api/officer/complaints/{id}/forward-to-head', {
          pathParams: { id },
          body: { remarks: text },
        });
      }
      return typedApi.post('/api/officer/complaints/{id}/approve-resolution', {
        pathParams: { id },
        body: { remarks: text },
      });
    },
    onSuccess: () => {
      setQuickDialog(null);
      setDialogText('');
      toast.success(t('officer.actionApplied', 'Status updated'));
      void queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['officer-dashboard-summary'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetch();
      toast.error(parsed.message);
    },
  });

  const items = queuePage?.content ?? [];
  const totalPages = queuePage?.totalPages ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {t('officer.queueTitle', 'Officer queue')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t('portal.levelBadge', { level: officerLevel })}
          </p>
        </div>

        {/* Workload badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="rounded-md border border-border bg-surface px-3 py-2">
            <span className="text-ink-muted">{t('officer.totalOpen', 'Open')}: </span>
            <span className="font-ticket font-bold text-ink">{summary?.totalOpen ?? 0}</span>
          </div>
          <div className="rounded-md border border-border bg-surface px-3 py-2">
            <span className="text-ink-muted">{t('officer.assignedToMe', 'Assigned to me')}: </span>
            <span className="font-ticket font-bold text-brand">{summary?.assignedToMe ?? 0}</span>
          </div>
          <div className="rounded-md border border-border bg-surface px-3 py-2">
            <span className="text-ink-muted">{t('officer.unassigned', 'Unassigned')}: </span>
            <span className="font-ticket font-bold text-amber-text">
              {summary?.unassignedQueue ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* Dev-only SLA time-scale helper */}
      {import.meta.env.DEV && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-muted/60 px-4 py-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>
              {t(
                'officer.devSlaHelper',
                'Dev helper: adjust sla_time_scale in Admin Settings to observe live SLA ring & escalation transitions.'
              )}
            </span>
            {publicSettings?.demoTimingActive && (
              <span className="rounded bg-amber-bg px-2 py-0.5 font-semibold text-amber-text">
                {t('app.demoTiming', 'Demo timing')}
              </span>
            )}
          </span>
          {user?.role === 'ADMIN' && (
            <Link to="/admin" className="font-semibold text-brand hover:underline">
              {t('nav.adminPortal', 'Admin portal')}
            </Link>
          )}
        </div>
      )}

      {/* Role-scoped SLA summary for Level 1+ */}
      <OfficerSlaPanel officerLevel={officerLevel} />

      {/* Filters */}
      <section className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setTicketNo(ticketInput.trim());
          }}
          className="flex items-end gap-2 sm:col-span-4"
        >
          <div className="flex-1">
            <Input
              id="officer-ticket-search"
              label={t('officer.ticketLabel', 'Ticket')}
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              placeholder="CMP-2026-"
            />
          </div>
          <Button type="submit" variant="secondary" aria-label={t('common.search', 'Search')}>
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="sm:col-span-2">
          <label htmlFor="officer-scope-select" className="mb-1 block text-xs font-medium text-ink-muted">
            {t('officer.scopeFilter', 'Queue')}
          </label>
          <select
            id="officer-scope-select"
            value={scopeFilter}
            onChange={(e) => {
              setPage(0);
              setScopeFilter(e.target.value as 'all' | 'mine' | 'unassigned');
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="all">{t('officer.scopeAll', 'All in scope')}</option>
            <option value="mine">{t('officer.assignedToMe', 'Assigned to me')}</option>
            <option value="unassigned">{t('officer.unassigned', 'Unassigned')}</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="officer-status-select" className="mb-1 block text-xs font-medium text-ink-muted">
            {t('citizen.filterStatusLabel', 'Status')}
          </label>
          <select
            id="officer-status-select"
            value={status}
            onChange={(e) => {
              setPage(0);
              setStatus(e.target.value as '' | ComplaintStatus);
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="">{t('citizen.allStatuses', 'All statuses')}</option>
            {(
              [
                'SUBMITTED',
                'WARD_ASSIGNED',
                'ASSIGNED',
                'IN_PROGRESS',
                'AWAITING_WARD_REVIEW',
                'AWAITING_REVIEW',
                'AWAITING_INFO',
                'ESCALATED',
                'RESOLVED',
                'REOPENED',
              ] as const
            ).map((st) => (
                <option key={st} value={st}>
                  {t(`status.${st}`, st)}
                </option>
              )
            )}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="officer-priority-select" className="mb-1 block text-xs font-medium text-ink-muted">
            {t('citizen.priority', 'Priority')}
          </label>
          <select
            id="officer-priority-select"
            value={priority}
            onChange={(e) => {
              setPage(0);
              setPriority(e.target.value as '' | PriorityType);
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="">{t('officer.allPriorities', 'All priorities')}</option>
            {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="officer-ward-select" className="mb-1 block text-xs font-medium text-ink-muted">
            {t('officer.wardLabel', 'Ward')}
          </label>
          <select
            id="officer-ward-select"
            value={wardId}
            onChange={(e) => {
              setPage(0);
              setWardId(e.target.value);
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="">{t('officer.allWards', 'All wards')}</option>
            {(wards ?? []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.wardNumber} - {w.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="officer-category-select" className="mb-1 block text-xs font-medium text-ink-muted">
            {t('citizen.category', 'Category')}
          </label>
          <select
            id="officer-category-select"
            value={categoryId}
            onChange={(e) => {
              setPage(0);
              setCategoryId(e.target.value);
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="">{t('officer.allCategories', 'All categories')}</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="officer-escalation-select" className="mb-1 block text-xs font-medium text-ink-muted">
            {t('officer.escalationLabel', 'Escalation')}
          </label>
          <select
            id="officer-escalation-select"
            value={escalationLevel}
            onChange={(e) => {
              setPage(0);
              setEscalationLevel(e.target.value);
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="">{t('officer.allLevels', 'All levels')}</option>
            {[0, 1, 2, 3].map((lvl) => (
              <option key={lvl} value={String(lvl)}>
                L{lvl}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Queue list */}
      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-crimson/40 bg-crimson-bg p-6 text-center">
          <p className="text-sm font-medium text-crimson">{t('errors.generic')}</p>
          <Button type="button" variant="secondary" className="mt-3" onClick={() => void refetch()}>
            {t('common.retry', 'Retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-10 text-center text-sm text-ink-muted">
          {t('officer.emptyQueue', 'No complaints match your current queue filters.')}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const allowed = new Set(item.allowedActions ?? []);
            const blocked = item.blockedReasons ?? {};
            const canAccept = allowed.has('ACCEPT');
            const canForward = allowed.has('FORWARD_TO_HEAD');
            const canRequestInfo = allowed.has('SEND_INFO_REQUEST') || allowed.has('REQUEST_INFO');
            const canResolve =
              allowed.has('APPROVE_RESOLUTION') ||
              allowed.has('RESOLVE') ||
              Boolean(blocked.APPROVE_RESOLUTION) ||
              Boolean(blocked.RESOLVE);

            return (
              <m.article
                key={item.id}
                layout
                transition={MOTION_SPRING}
                className="rounded-lg border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        to={`/officer/complaints/${item.id}`}
                        className="font-ticket text-sm font-bold text-brand hover:underline"
                      >
                        {item.ticketNo}
                      </Link>
                      {item.status && <StatusBadge status={item.status} />}
                      {item.priority && (
                        <span className="rounded border border-border px-2 py-0.5 font-ticket text-[11px] font-semibold text-ink">
                          {item.priority}
                        </span>
                      )}
                      {item.slaPaused && (
                        <span className="rounded bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                          {t('sla.clockPaused', 'Clock paused')}
                        </span>
                      )}
                    </div>

                    <div className="text-sm font-semibold text-ink">{item.categoryName}</div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                      {item.wardName && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{item.wardName}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {t('officer.affected', '{{count}} affected', {
                            count: item.affectedCount ?? 1,
                          })}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="font-ticket">{item.attachmentCount ?? 0}</span>
                      </span>
                      {item.wardHeadName && (
                        <span>
                          {t('officer.wardHeadLabel', 'Ward Head')}: {item.wardHeadName}
                        </span>
                      )}
                      {item.assignedOfficerName && (
                        <span>
                          {t('officer.fieldOfficerLabel', 'Field Officer')}: {item.assignedOfficerName}
                        </span>
                      )}
                    </div>

                    <EscalationLadder currentLevel={item.escalationLevel ?? 0} />
                  </div>

                  <div className="flex flex-col items-end gap-3">
                    {item.slaState && (
                      <SLARing
                        slaState={item.slaState}
                        slaDueAt={item.slaDueAt}
                        slaWindowSeconds={item.slaWindowSeconds}
                        slaPausedAt={item.slaPausedAt}
                        slaFraction={item.slaFraction}
                        size="sm"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {canAccept && item.id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          loading={acceptMutation.isPending}
                          onClick={() => acceptMutation.mutate(item.id!)}
                        >
                          {t('officer.actions.accept', 'Accept')}
                        </Button>
                      )}

                      {canRequestInfo && item.id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setDialogText('');
                            setQuickDialog({ action: 'REQUEST_INFO', item });
                          }}
                        >
                          {t('officer.actions.requestInfo', 'Request info')}
                        </Button>
                      )}

                      {canForward && item.id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setDialogText('');
                            setQuickDialog({ action: 'FORWARD_TO_HEAD', item });
                          }}
                        >
                          {t('officer.actions.forwardToHead', 'Update Department Head')}
                        </Button>
                      )}

                      {canResolve && item.id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={!allowed.has('APPROVE_RESOLUTION') && !allowed.has('RESOLVE')}
                          title={blocked.APPROVE_RESOLUTION ?? blocked.RESOLVE}
                          onClick={() => {
                            setDialogText('');
                            setQuickDialog({ action: 'RESOLVE', item });
                          }}
                        >
                          {t('officer.actions.approveResolution', 'Approve & resolve')}
                        </Button>
                      )}

                      <Link to={`/officer/complaints/${item.id}`}>
                        <Button size="sm" variant="ghost">
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('officer.openWorkspace', 'Workspace')}
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </m.article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={queuePage?.first}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                {t('common.previous', 'Previous')}
              </Button>
              <span className="font-ticket text-xs text-ink-muted">
                {t('common.pageOf', 'Page {{page}} of {{total}}', {
                  page: page + 1,
                  total: totalPages,
                })}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={queuePage?.last}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('common.next', 'Next')}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Quick Action Dialog */}
      <Dialog
        open={Boolean(quickDialog)}
        onOpenChange={(open) => {
          if (!open) setQuickDialog(null);
        }}
        title={
          quickDialog?.action === 'REQUEST_INFO'
            ? t('officer.actions.requestInfo', 'Request info')
            : quickDialog?.action === 'FORWARD_TO_HEAD'
              ? t('officer.actions.forwardToHead', 'Update Department Head')
              : t('officer.actions.approveResolution', 'Approve & resolve')
        }
        description={quickDialog?.item.ticketNo}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickDialog?.item.id || dialogText.trim().length < 3) return;
            dialogMutation.mutate({
              action: quickDialog.action,
              id: quickDialog.item.id,
              text: dialogText.trim(),
            });
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            required
            minLength={3}
            maxLength={1000}
            value={dialogText}
            onChange={(e) => setDialogText(e.target.value)}
            placeholder={
              quickDialog?.action === 'REQUEST_INFO'
                ? t('officer.requestInfoPlaceholder', 'What information is needed from the citizen?')
                : quickDialog?.action === 'FORWARD_TO_HEAD'
                  ? t(
                      'officer.forwardRemarksPlaceholder',
                      'Summarize verified field inspection findings for Department Head...'
                    )
                  : t('officer.resolvePlaceholder', 'Enter resolution remarks...')
            }
            className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setQuickDialog(null)}>
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={dialogText.trim().length < 3}
              loading={dialogMutation.isPending}
            >
              {t('common.confirm', 'Confirm')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
export default OfficerQueuePage;
