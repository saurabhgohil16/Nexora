import type { CSSProperties, HTMLAttributes } from "react";

import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/utils/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "hero";
  reveal?: boolean;
  revealDelay?: number;
  interactive?: boolean;
}

export function Card({
  variant = "default",
  reveal = true,
  revealDelay = 0,
  interactive = false,
  className,
  style,
  children,
  ...props
}: CardProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLDivElement>({
    disabled: !reveal,
  });

  const mergedStyle: CSSProperties | undefined = reveal
    ? ({
        ...style,
        "--reveal-delay": `${revealDelay}ms`,
        "--reveal-duration": "420ms",
        "--reveal-distance": "10px",
        "--reveal-blur": "4px",
      } as CSSProperties)
    : style;

  return (
    <div
      ref={ref}
      style={mergedStyle}
      className={cn(
        "overflow-hidden rounded-[22px] p-5 transition-[background-color,border-color,color] duration-150",
        interactive && "sq-card-interactive",
        reveal && "nexora-reveal",
        reveal && isRevealed && "is-revealed",
        variant === "hero"
          ? "nexora-glass-hero text-white"
          : "nexora-glass text-slate-100",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
