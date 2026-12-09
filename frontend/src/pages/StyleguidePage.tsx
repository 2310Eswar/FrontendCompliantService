import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SLARing } from '@/components/ui/SLARing';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { Timeline } from '@/components/ui/Timeline';
import { MockBadge } from '@/components/ui/MockBadge';
import { toast } from '@/components/ui/Toast';
import type { ComplaintStatus } from '@/types';

const ALL_STATUSES: ComplaintStatus[] = [
  'SUBMITTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'AWAITING_INFO',
  'ESCALATED',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
  'REJECTED',
];

export const StyleguidePage: React.FC = () => {
  const { t } = useTranslation();
  const [selectValue, setSelectValue] = useState('water');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [escLevel, setEscLevel] = useState(1);

  const now = useMemo(() => Date.now(), []);
  const isoIn = (sec: number) => new Date(now + sec * 1000).toISOString();

  return (
    <div className="mx-auto max-w-6xl space-y-10 py-8">
      <section className="space-y-2 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {t('styleguide.title')}
          </h1>
          <MockBadge group="notifications" />
        </div>
        <p className="max-w-[72ch] text-sm text-ink-muted">{t('styleguide.subtitle')}</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">Signature SLA Ring &amp; Escalation Ladder</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-border bg-surface p-4">
            <SLARing slaState="ON_TRACK" slaDueAt={isoIn(10800)} slaWindowSeconds={14400} />
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <SLARing slaState="WARNING_75" slaDueAt={isoIn(2800)} slaWindowSeconds={14400} />
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <SLARing slaState="URGENT_90" slaDueAt={isoIn(900)} slaWindowSeconds={14400} />
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <SLARing slaState="BREACHED" slaDueAt={isoIn(-600)} slaWindowSeconds={14400} />
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <SLARing
              slaState="PAUSED"
              slaDueAt={isoIn(5400)}
              slaWindowSeconds={14400}
              slaPausedAt={isoIn(-120)}
              slaFraction={0.62}
            />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <EscalationLadder currentLevel={escLevel} finalBreached={escLevel === 3} />
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setEscLevel((v) => Math.max(0, v - 1))}>
                Step down
              </Button>
              <Button size="sm" variant="primary" onClick={() => setEscLevel((v) => Math.min(3, v + 1))}>
                Advance level
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">Semantic Status Badges</h2>
        <div className="flex flex-wrap gap-2.5 rounded-lg border border-border bg-surface p-4">
          {ALL_STATUSES.map((st) => (
            <StatusBadge key={st} status={st} />
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-ink">Controls, Inputs &amp; Dialog</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => toast.success('Complaint saved')}>
              Submit complaint
            </Button>
            <Button variant="secondary" onClick={() => setDialogOpen(true)}>
              Open dialog
            </Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="danger">Reject complaint</Button>
          </div>
          <Input
            label="Ticket reference"
            placeholder="CMP-2026-000142"
            hint="Monospace tabular numerals are applied via .font-ticket"
            className="font-ticket"
          />
          <Select
            label="Department"
            value={selectValue}
            onValueChange={setSelectValue}
            options={[
              { value: 'water', label: 'Water Supply & Sewerage' },
              { value: 'roads', label: 'Roads & Stormwater Drains' },
              { value: 'waste', label: 'Solid Waste Management' },
            ]}
          />
          <div className="space-y-2 pt-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-ink">Privacy-Safe Timeline</h2>
          <Timeline
            items={[
              {
                id: '1',
                toStatus: 'SUBMITTED',
                actorRoleLabel: 'Citizen',
                remarks: 'Water main leakage reported near bus stand.',
                createdAt: isoIn(-14400),
              },
              {
                id: '2',
                fromStatus: 'SUBMITTED',
                toStatus: 'ASSIGNED',
                actorRoleLabel: 'System',
                remarks: 'Routed to least-loaded Field Officer in Ward 20.',
                createdAt: isoIn(-14350),
              },
              {
                id: '3',
                fromStatus: 'ASSIGNED',
                toStatus: 'ESCALATED',
                actorRoleLabel: 'System',
                remarks: 'SLA threshold crossed; escalated to Section Supervisor.',
                createdAt: isoIn(-300),
              },
            ]}
          />
        </div>
      </section>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Confirm action"
        description="Dialog primitive built on Radix UI with full keyboard trap and Escape close."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setDialogOpen(false);
                toast.info('Confirmed');
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">
          Press Tab to cycle focus inside this dialog, or Escape to close.
        </p>
      </Dialog>
    </div>
  );
};
