import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";

import { useSquashMotion } from "@/hooks/useSquashMotion";
import { cn } from "@/utils/cn";

export interface AnimatedIconProps extends HTMLMotionProps<"span"> {
  disableMotion?: boolean;
}

/**
 * Subtle Squash & Stretch wrapper for Lucide or custom SVG icons.
 */
export const AnimatedIcon = forwardRef<HTMLSpanElement, AnimatedIconProps>(
  function AnimatedIcon({ disableMotion = false, className, ...props }, ref) {
    const squash = useSquashMotion("icon", disableMotion);

    return (
      <motion.span
        ref={ref}
        whileHover={squash.reduced ? undefined : squash.whileHover}
        whileTap={squash.reduced ? undefined : squash.whileTap}
        transition={squash.transition}
        className={cn("inline-flex shrink-0 items-center justify-center", className)}
        {...props}
      />
    );
  }
);
