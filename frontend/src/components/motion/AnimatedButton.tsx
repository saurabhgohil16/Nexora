import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";

import { useSquashMotion } from "@/hooks/useSquashMotion";
import { cn } from "@/utils/cn";

export interface AnimatedButtonProps extends HTMLMotionProps<"button"> {
  /** Compact circular/square icon button uses tighter pivot scales. */
  iconOnly?: boolean;
  /** Disable hover/press squash & stretch while keeping button accessible. */
  disableMotion?: boolean;
}

/**
 * Reusable Squash & Stretch button built on `motion/react`.
 * Marks `data-motion-managed="true"` so the scoped CSS fallback does not
 * stack a second transform on top of Motion's spring physics.
 */
export const AnimatedButton = forwardRef<
  HTMLButtonElement,
  AnimatedButtonProps
>(function AnimatedButton(
  { iconOnly = false, disableMotion = false, disabled, className, ...props },
  ref
) {
  const isBusy =
    props["aria-busy"] === true || props["aria-busy"] === "true";
  const squash = useSquashMotion(
    iconOnly ? "iconButton" : "button",
    Boolean(disabled || isBusy || disableMotion)
  );

  return (
    <motion.button
      ref={ref}
      disabled={disabled}
      data-motion-managed="true"
      whileHover={squash.reduced ? undefined : squash.whileHover}
      whileTap={squash.reduced ? undefined : squash.whileTap}
      transition={squash.transition}
      className={cn(
        "cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
