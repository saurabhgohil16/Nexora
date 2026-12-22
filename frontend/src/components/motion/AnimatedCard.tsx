import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";

import { useSquashMotion } from "@/hooks/useSquashMotion";
import { cn } from "@/utils/cn";

export interface AnimatedCardProps extends HTMLMotionProps<"div"> {
  /** Enable interactive squash-and-stretch lift/press (off for static info cards). */
  interactive?: boolean;
  disableMotion?: boolean;
}

/**
 * Reusable Card container with optional Squash & Stretch spring interaction.
 * Keep `interactive={false}` (default) for static informational panels so they
 * never falsely signal clickability.
 */
export const AnimatedCard = forwardRef<HTMLDivElement, AnimatedCardProps>(
  function AnimatedCard(
    { interactive = false, disableMotion = false, className, ...props },
    ref
  ) {
    const squash = useSquashMotion(
      "card",
      Boolean(!interactive || disableMotion)
    );

    return (
      <motion.div
        ref={ref}
        data-motion-managed={interactive ? "true" : undefined}
        whileHover={squash.reduced ? undefined : squash.whileHover}
        whileTap={squash.reduced ? undefined : squash.whileTap}
        transition={squash.transition}
        className={cn(
          interactive && "cursor-pointer",
          className
        )}
        {...props}
      />
    );
  }
);
