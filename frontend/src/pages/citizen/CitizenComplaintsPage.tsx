import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FolderOpen,
  Link2,
  MapPin,
  Search,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { typedApi } from '@/api/typedApi';
import { useLiveQueue } from '@/hooks/useLiveQueries';
import { syncServerClock } from '@/hooks/useServerClock';
import { useAuth } from '@/context/AuthContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import type { ComplaintStatus } from '@/types';

const STATUS_OPTIONS: Array<{ value: '' | ComplaintStatus; labelKey: string }> = [
  { value: '', labelKey: 'citizen.allStatuses' },
  { value: 'SUBMITTED', labelKey: 'status.SUBMITTED' },
  { value: 'ASSIGNED', labelKey: 'status.ASSIGNED' },
  { value: 'IN_PROGRESS', labelKey: 'status.IN_PROGRESS' },
  { value: 'AWAITING_INFO', labelKey: 'status.AWAITING_INFO' },
  { value: 'ESCALATED', labelKey: 'status.ESCALATED' },
  { value: 'RESOLVED', labelKey: 'status.RESOLVED' },
  { value: 'CLOSED', labelKey: 'status.CLOSED' },
  { value: 'REOPENED', labelKey: 'status.REOPENED' },
  { value: 'REJECTED', labelKey: 'status.REJECTED' },
];

export const CitizenComplaintsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [status, setStatus] = useState<'' | ComplaintStatus>('');
  const [ticketInput, setTicketInput] = useState('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'slaDueAt' | 'updatedAt'>('createdAt');
  const [direction, setDirection] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch } = useLiveQueue(
    ['citizen-complaints', user?.id ?? null, { status, ticketSearch, sortBy, direction, page }],
    async () => {
      const res = await typedApi.getWithMeta('/api/complaints', {
        query: {
          status: status || undefined,
          ticketNo: ticketSearch || undefined,
          page,
          size: 10,
          sortBy,
          direction,
        },
      });
      syncServerClock(res.serverDateHeader);
      return res.data;
    }
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setTicketSearch(ticketInput.trim());
  };

  const items = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {t('citizen.myComplaintsTitle', 'My complaints')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t('portal.welcome', { name: user?.fullName ?? '' })}
          </p>
        </div>

        <Link to="/citizen/report">
          <Button variant="primary" data-testid="report-issue-cta">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            {t('citizen.reportIssueCta', 'Report an issue')}
          </Button>
        </Link>
      </div>

      <section
        aria-label={t('citizen.filterComplaints', 'Filter complaints')}
        className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-12"
      >
        <form onSubmit={handleSearchSubmit} className="flex gap-2 sm:col-span-5">
          <div className="flex-1">
            <Input
              id="ticket-search"
              label={t('citizen.searchTicketLabel', 'Ticket')}
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              placeholder={t('citizen.searchTicketPlaceholder', 'Search ticket (e.g. CMP-2026-)')}
            />
          </div>
          <Button type="submit" variant="secondary" aria-label={t('common.search', 'Search')}>
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="sm:col-span-3">
          <select
            aria-label={t('citizen.filterStatusLabel', 'Status')}
            value={status}
            onChange={(e) => {
              setPage(0);
              setStatus(e.target.value as '' | ComplaintStatus);
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.value ? t(opt.labelKey) : t(opt.labelKey, 'All statuses')}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <select
            aria-label={t('citizen.sortByLabel', 'Sort by')}
            value={sortBy}
            onChange={(e) => {
              setPage(0);
              setSortBy(e.target.value as 'createdAt' | 'slaDueAt' | 'updatedAt');
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="createdAt">{t('citizen.sortNewest', 'Date filed')}</option>
            <option value="slaDueAt">{t('citizen.sortSlaDue', 'SLA deadline')}</option>
            <option value="updatedAt">{t('citizen.sortUpdated', 'Last updated')}</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <select
            aria-label={t('citizen.sortDirectionLabel', 'Order')}
            value={direction}
            onChange={(e) => {
              setPage(0);
              setDirection(e.target.value as 'desc' | 'asc');
            }}
            className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="desc">{t('citizen.dirDesc', 'Descending')}</option>
            <option value="asc">{t('citizen.dirAsc', 'Ascending')}</option>
          </select>
        </div>
      </section>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((idx) => (
            <Skeleton key={idx} className="h-28 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-crimson/40 bg-crimson-bg p-6 text-center">
          <p className="text-sm font-medium text-crimson">
            {t('errors.generic', 'Something went wrong. Try again.')}
          </p>
          <Button type="button" variant="secondary" className="mt-3" onClick={() => void refetch()}>
            {t('common.retry', 'Retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface/95 p-10 text-center shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-ink">
            {t('citizen.emptyTitle', 'No complaints yet')}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
            {t(
              'citizen.emptySubtitle',
              'Report a streetlight outage, pothole, or sanitation issue in your ward to track its resolution.'
            )}
          </p>
          <div className="mt-5">
            <Link to="/citizen/report">
              <Button variant="primary">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                {t('citizen.emptyCta', 'File your first report')}
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/citizen/complaints/${item.id}`}
              className="civic-card block p-4 transition-all duration-150 hover:border-brand/55 hover:shadow-floating"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-ticket text-sm font-bold text-ink">
                      {item.ticketNo}
                    </span>
                    {item.status && <StatusBadge status={item.status} />}
                    {item.merged && item.parentTicketNo && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                        <Link2 className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {t('citizen.mergedInto', 'Linked to {{ticket}}', {
                            ticket: item.parentTicketNo,
                          })}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="text-sm font-semibold text-ink">
                    {item.categoryName}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                    {item.wardName && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{item.wardName}</span>
                      </span>
                    )}
                    {item.departmentName && <span>{item.departmentName}</span>}
                    {item.updatedAt && (
                      <time dateTime={item.updatedAt}>
                        {t('citizen.updatedPrefix', 'Updated')}{' '}
                        {new Date(item.updatedAt).toLocaleString()}
                      </time>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {item.slaState && (
                    <SLARing
                      slaState={item.slaState}
                      slaDueAt={item.slaDueAt}
                      slaWindowSeconds={item.slaWindowSeconds}
                      slaFraction={item.slaFraction}
                      size="sm"
                    />
                  )}
                  <ArrowRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                </div>
              </div>
            </Link>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={data?.first}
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
                disabled={data?.last}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('common.next', 'Next')}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default CitizenComplaintsPage;
