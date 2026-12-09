import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Inbox,
  Lock,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Wrench,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ComplaintStatus } from '@/types';

interface StatusMeta {
  icon: LucideIcon;
  classes: string;
}

const STATUS_META: Record<ComplaintStatus, StatusMeta> = {
  SUBMITTED: {
    icon: Inbox,
    classes: 'border-border-strong/40 bg-surface-muted text-ink',
  },
  WARD_ASSIGNED: {
    icon: ShieldCheck,
    classes: 'border-indigo-signal/30 bg-indigo-bg text-indigo-signal',
  },
  ASSIGNED: {
    icon: UserCheck,
    classes: 'border-indigo-signal/30 bg-indigo-bg text-indigo-signal',
  },
  IN_PROGRESS: {
    icon: Wrench,
    classes: 'border-brand/35 bg-brand-soft text-brand',
  },
  AWAITING_WARD_REVIEW: {
    icon: ClipboardCheck,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
  },
  AWAITING_REVIEW: {
    icon: ClipboardCheck,
    classes: 'border-brand/40 bg-brand-soft text-brand',
  },
  AWAITING_INFO: {
    icon: HelpCircle,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
  },
  ESCALATED: {
    icon: ArrowUpRight,
    classes: 'border-crimson/40 bg-crimson-bg text-crimson',
  },
  RESOLVED: {
    icon: CheckCircle2,
    classes: 'border-success/40 bg-success-bg text-success',
  },
  CLOSED: {
    icon: Lock,
    classes: 'border-border bg-surface-muted text-ink-muted',
  },
  REOPENED: {
    icon: RotateCcw,
    classes: 'border-urgent/40 bg-urgent-bg text-urgent',
  },
  REJECTED: {
    icon: XCircle,
    classes: 'border-crimson/40 bg-crimson-bg text-crimson',
  },
};

export interface StatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const { t } = useTranslation();
  const meta = STATUS_META[status] ?? STATUS_META.SUBMITTED;
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.classes} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{t(`status.${status}`, status)}</span>
    </span>
  );
};
