import React from 'react';
import { m } from 'motion/react';
import { StatusBadge } from './StatusBadge';
import { MOTION_DURATIONS, MOTION_EASE_OUT } from '@/tokens/motion';
import type { ComplaintStatus } from '@/types';

export interface TimelineItem {
  id: string;
  fromStatus?: ComplaintStatus | null;
  toStatus: ComplaintStatus;
  actorRoleLabel: string;
  remarks?: string | null;
  createdAt: string;
}

export interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const Timeline: React.FC<TimelineProps> = ({ items, className = '' }) => {
  if (items.length === 0) {
    return null;
  }

  return (
    <ol className={`relative space-y-4 border-l-2 border-border pl-5 ${className}`}>
      {items.map((item, idx) => (
        <m.li
          key={item.id}
          layout
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: MOTION_DURATIONS.normal,
            ease: MOTION_EASE_OUT,
            delay: Math.min(idx * 0.04, 0.24),
          }}
          className="relative"
        >
          <span
            aria-hidden="true"
            className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-brand bg-surface"
          />
          <div className="rounded-lg border border-border bg-surface p-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={item.toStatus} />
                <span className="text-xs font-medium text-ink-muted">
                  {item.actorRoleLabel}
                </span>
              </div>
              <time
                dateTime={item.createdAt}
                className="font-ticket text-xs text-ink-muted"
              >
                {formatTimestamp(item.createdAt)}
              </time>
            </div>
            {item.remarks && (
              <p className="max-w-[72ch] text-sm text-ink">{item.remarks}</p>
            )}
          </div>
        </m.li>
      ))}
    </ol>
  );
};
