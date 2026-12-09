/**
 * Single motion tokens file for the CivicCare design system.
 * Rules: animate only `transform` and `opacity`; respect `prefers-reduced-motion`.
 */
export const MOTION_DURATIONS = {
  fast: 0.12,   // 120 ms — micro-feedback, button press, focus
  normal: 0.2,  // 200 ms — page cross-fade, card slide-in
  slow: 0.32,   // 320 ms — timeline draw, SLA ring sweep
} as const;

export const MOTION_EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const MOTION_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 30,
};

export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATIONS.normal, ease: MOTION_EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: MOTION_DURATIONS.fast, ease: MOTION_EASE_OUT },
  },
};
