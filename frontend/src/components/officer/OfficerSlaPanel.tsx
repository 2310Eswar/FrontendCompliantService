import React from 'react';
import { AlertTriangle, Clock, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { typedApi } from '@/api/typedApi';
import { useLiveQueue } from '@/hooks/useLiveQueries';
import { syncServerClock } from '@/hooks/useServerClock';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/Skeleton';

export interface OfficerSlaPanelProps {
  officerLevel: number;
}

export const OfficerSlaPanel: React.FC<OfficerSlaPanelProps> = ({ officerLevel }) => {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data, isLoading } = useLiveQueue(
    ['officer-sla-summary', user?.id ?? null, officerLevel],
    async () => {
      const res = await typedApi.getWithMeta('/api/officer/sla-summary');
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      return res.data;
    },
    { enabled: officerLevel >= 1, intervalMs: 30_000 }
  );

  if (officerLevel < 1) return null;

  const scopeTitle =
    officerLevel >= 3
      ? t('officer.slaScopeL3', 'System-wide SLA summary')
      : officerLevel === 2
        ? t('officer.slaScopeL2', 'Department SLA summary')
        : t('officer.slaScopeL1', 'Department & ward SLA summary');

  if (isLoading) {
    return <Skeleton className="h-32 w-full" />;
  }

  if (!data) return null;

  const byState = data.bySlaState ?? {};
  const byLevel = data.byEscalationLevel ?? {};

  return (
    <section
      aria-label={scopeTitle}
      className="rounded-lg border border-border bg-surface p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{scopeTitle}</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-crimson">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t('officer.breachedCount', 'Breached: {{count}}', {
                count: data.breachedCount ?? 0,
              })}
            </span>
          </span>
          {(data.finalBreachCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-crimson">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {t('officer.finalBreachCount', 'Final breach: {{count}}', {
                  count: data.finalBreachCount ?? 0,
                })}
              </span>
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-amber-text font-semibold">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t('officer.staleAwaitingCount', 'Stale awaiting info: {{count}}', {
                count: data.staleAwaitingInfoCount ?? 0,
              })}
            </span>
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-surface-muted/40 p-3">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            {t('officer.bySlaState', 'By SLA state')}
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            {(['ON_TRACK', 'WARNING_75', 'URGENT_90', 'BREACHED', 'PAUSED'] as const).map(
              (st) => (
                <div key={st} className="rounded border border-border bg-surface px-2.5 py-1">
                  <span className="text-ink-muted">{t(`sla.state.${st}`, st)}: </span>
                  <span className="font-ticket font-bold text-ink">{byState[st] ?? 0}</span>
                </div>
              )
            )}
          </div>
        </div>

        <div className="rounded-md border border-border bg-surface-muted/40 p-3">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            {t('officer.byEscalation', 'By escalation level')}
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            {[0, 1, 2, 3].map((lvl) => (
              <div key={lvl} className="rounded border border-border bg-surface px-2.5 py-1">
                <span className="font-ticket text-ink-muted">L{lvl}: </span>
                <span className="font-ticket font-bold text-ink">
                  {byLevel[String(lvl)] ?? byLevel[`L${lvl}`] ?? 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
