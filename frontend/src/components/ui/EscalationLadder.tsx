import React from 'react';
import { m } from 'motion/react';
import { Check, ShieldAlert, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MOTION_SPRING } from '@/tokens/motion';

export interface EscalationLadderProps {
  currentLevel: number;
  finalBreached?: boolean;
  className?: string;
}

const STEPS = [
  { level: 0, key: 'L0', fallback: 'Field Officer' },
  { level: 1, key: 'L1', fallback: 'Section Supervisor' },
  { level: 2, key: 'L2', fallback: 'Department Head' },
  { level: 3, key: 'L3', fallback: 'Commissioner' },
] as const;

export const EscalationLadder: React.FC<EscalationLadderProps> = ({
  currentLevel,
  finalBreached = false,
  className = '',
}) => {
  const { t } = useTranslation();
  const clampedLevel = Math.max(0, Math.min(3, currentLevel));

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
      aria-label={t('sla.escalationLadderAria', 'Escalation level {{level}} of 3', {
        level: clampedLevel,
      })}
    >
      {STEPS.map((step, idx) => {
        const isCurrent = step.level === clampedLevel;
        const isPassed = step.level < clampedLevel;
        const label = t(`sla.levels.${step.key}`, step.fallback);

        return (
          <React.Fragment key={step.key}>
            <m.div
              layout
              transition={MOTION_SPRING}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${
                isCurrent
                  ? finalBreached || clampedLevel > 0
                    ? 'border-crimson/50 bg-crimson-bg text-crimson font-semibold'
                    : 'border-brand/50 bg-brand-soft text-brand font-semibold'
                  : isPassed
                    ? 'border-border-strong/50 bg-surface-muted text-ink-muted'
                    : 'border-border bg-surface text-ink-muted'
              }`}
            >
              {isCurrent && finalBreached ? (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : isPassed ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="font-ticket">{step.key}</span>
              <span className="hidden sm:inline">{label}</span>
            </m.div>
            {idx < STEPS.length - 1 && (
              <span className="text-xs text-ink-muted" aria-hidden="true">
                /
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
