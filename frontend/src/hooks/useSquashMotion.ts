import { useReducedMotion, type Transition } from "motion/react";

export type SquashPreset = "button" | "iconButton" | "card" | "icon" | "control";

export interface SquashMotionConfig {
  whileHover: { scale: number; y?: number };
  whileTap: { scaleX: number; scaleY: number; y?: number };
  transition: Transition;
  reduced: boolean;
}

const SPRING_TRANSITION: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 24,
  mass: 0.7,
};

const PRESET_MAP: Record<
  SquashPreset,
  {
    hover: { scale: number; y?: number };
    tap: { scaleX: number; scaleY: number; y?: number };
  }
> = {
  button: {
    hover: { scale: 1.02 },
    tap: { scaleX: 1.04, scaleY: 0.92 },
  },
  iconButton: {
    hover: { scale: 1.06 },
    tap: { scaleX: 1.07, scaleY: 0.9 },
  },
  card: {
    hover: { scale: 1.01, y: -2 },
    tap: { scaleX: 1.015, scaleY: 0.985, y: 0 },
  },
  icon: {
    hover: { scale: 1.09 },
    tap: { scaleX: 0.92, scaleY: 0.92 },
  },
  control: {
    hover: { scale: 1.02 },
    tap: { scaleX: 1.05, scaleY: 0.93 },
  },
};

/**
 * Shared Squash & Stretch spring configuration for Motion components.
 * Automatically disables transforms when `prefers-reduced-motion: reduce` is active.
 */
export function useSquashMotion(
  preset: SquashPreset = "button",
  disabled = false
): SquashMotionConfig {
  const prefersReduced = useReducedMotion() ?? false;
  const reduced = prefersReduced || disabled;

  if (reduced) {
    return {
      whileHover: { scale: 1 },
      whileTap: { scaleX: 1, scaleY: 1 },
      transition: { duration: 0 },
      reduced: true,
    };
  }

  const target = PRESET_MAP[preset];
  return {
    whileHover: target.hover,
    whileTap: target.tap,
    transition: SPRING_TRANSITION,
    reduced: false,
  };
}
