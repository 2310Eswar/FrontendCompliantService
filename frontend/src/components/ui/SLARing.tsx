import React, { useId } from 'react';
import { m } from 'motion/react';
import { PauseCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useServerClock } from '@/hooks/useServerClock';
import { MOTION_DURATIONS, MOTION_EASE_OUT } from '@/tokens/motion';
import {
  clampFraction,
  computeElapsedFraction,
  formatRemainingDuration,
} from '@/utils/slaMath';

export type SlaStateType = 'ON_TRACK' | 'WARNING_75' | 'URGENT_90' | 'BREACHED' | 'PAUSED';

export interface SLARingProps {
  slaState: SlaStateType;
  slaDueAt?: string | null;
  slaWindowSeconds?: number | null;
  slaPausedAt?: string | null;
  slaFraction?: number;
  size?: 'sm' | 'md' | 'lg';
  showTimer?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 44, stroke: 4, text: 'text-[10px]' },
  md: { box: 64, stroke: 5, text: 'text-xs' },
  lg: { box: 84, stroke: 6, text: 'text-sm' },
} as const;

const STATE_STYLES: Record<SlaStateType, { stroke: string; text: string }> = {
  ON_TRACK: { stroke: 'var(--color-brand)', text: 'text-brand' },
  WARNING_75: { stroke: 'var(--color-amber)', text: 'text-amber-text' },
  URGENT_90: { stroke: 'var(--color-urgent)', text: 'text-urgent' },
  BREACHED: { stroke: 'var(--color-crimson)', text: 'text-crimson' },
  PAUSED: { stroke: 'var(--color-border-strong)', text: 'text-ink-muted' },
};

export const SLARing: React.FC<SLARingProps> = ({
  slaState,
  slaDueAt,
  slaWindowSeconds,
  slaPausedAt,
  slaFraction = 0,
  size = 'md',
  showTimer = true,
  className = '',
}) => {
  const { t } = useTranslation();
  const patternId = useId();
  const nowMs = useServerClock(1000);

  const isPaused = slaState === 'PAUSED' || Boolean(slaPausedAt);
  const effectiveState: SlaStateType = isPaused ? 'PAUSED' : slaState;
  const fraction = isPaused
    ? clampFraction(
        slaFraction > 0
          ? slaFraction
          : computeElapsedFraction(slaDueAt, slaWindowSeconds, nowMs, slaPausedAt, slaFraction)
      )
    : computeElapsedFraction(slaDueAt, slaWindowSeconds, nowMs, null, slaFraction);

  const dims = SIZE_MAP[size];
  const radius = (dims.box - dims.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - fraction);
  const styles = STATE_STYLES[effectiveState];
  const pct = Math.round(fraction * 100);
  const stateLabel = t(`sla.state.${effectiveState}`, effectiveState);

  return (
    <div
      className={`inline-flex items-center gap-3 ${className}`}
      role="img"
      aria-label={`${stateLabel}: ${pct}%`}
    >
      <div className="relative shrink-0" style={{ width: dims.box, height: dims.box }}>
        <svg
          width={dims.box}
          height={dims.box}
          viewBox={`0 0 ${dims.box} ${dims.box}`}
          className="-rotate-90"
        >
          {isPaused && (
            <defs>
              <pattern
                id={patternId}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="var(--color-border-strong)"
                  strokeWidth="2"
                />
              </pattern>
            </defs>
          )}

          <circle
            cx={dims.box / 2}
            cy={dims.box / 2}
            r={radius}
            fill="none"
            stroke="var(--color-surface-muted)"
            strokeWidth={dims.stroke}
          />

          {isPaused ? (
            <circle
              cx={dims.box / 2}
              cy={dims.box / 2}
              r={radius}
              fill="none"
              stroke={`url(#${patternId})`}
              strokeWidth={dims.stroke}
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          ) : (
            <m.circle
              cx={dims.box / 2}
              cy={dims.box / 2}
              r={radius}
              fill="none"
              stroke={styles.stroke}
              strokeWidth={dims.stroke}
              strokeDasharray={circumference}
              initial={false}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: MOTION_DURATIONS.slow, ease: MOTION_EASE_OUT }}
              strokeLinecap="round"
            />
          )}
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          {isPaused ? (
            <PauseCircle className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          ) : (
            <span className={`font-ticket font-semibold ${dims.text} ${styles.text}`}>
              {pct}%
            </span>
          )}
        </div>
      </div>

      {showTimer && (
        <div className="flex flex-col leading-tight">
          <span className={`text-xs font-semibold ${styles.text}`}>{stateLabel}</span>
          {!isPaused && (
            <span className="font-ticket text-xs text-ink-muted">
              {formatRemainingDuration(slaDueAt, nowMs)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
