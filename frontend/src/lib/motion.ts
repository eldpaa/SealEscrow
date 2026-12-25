/**
 * Motion physics tokens aligned with DESIGN.md, Emil Kowalski's animation philosophy,
 * and Apple WWDC Fluid Interfaces.
 */
export const SPRING_FLUID_BOUNCY = {
  type: 'spring' as const,
  duration: 0.44,
  bounce: 0.22,
};

export const EASE_OUT_STRONG = [0.23, 1, 0.32, 1] as const;

export const TRANSITION_PANEL = {
  duration: 0.2,
  ease: EASE_OUT_STRONG,
};

export const TRANSITION_DECRYPT_REVEAL = {
  duration: 0.26,
  ease: EASE_OUT_STRONG,
};

/** Critically damped settle spring (Apple damping 1.0, response 0.36s) for non-momentum UI. */
export const SPRING_SETTLE = {
  type: 'spring' as const,
  duration: 0.36,
  bounce: 0,
};
