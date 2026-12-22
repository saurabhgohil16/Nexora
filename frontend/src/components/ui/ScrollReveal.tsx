import type { CSSProperties, ReactNode } from "react";

import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/utils/cn";

type RevealVariant = "default" | "heading" | "card" | "section";
type RevealElement = "div" | "section" | "article" | "header" | "aside";

interface ScrollRevealProps {
  children: ReactNode;
  as?: RevealElement;
  variant?: RevealVariant;
  delay?: number;
  duration?: number;
  distance?: number;
  blur?: number;
  disabled?: boolean;
  className?: string;
}

const VARIANT_DEFAULTS: Record<
  RevealVariant,
  { duration: number; distance: number; blur: number }
> = {
  default: { duration: 720, distance: 18, blur: 8 },
  heading: { duration: 680, distance: 14, blur: 6 },
  card: { duration: 740, distance: 18, blur: 8 },
  section: { duration: 800, distance: 20, blur: 8 },
};

export function ScrollReveal({
  children,
  as: Component = "div",
  variant = "default",
  delay = 0,
  duration,
  distance,
  blur,
  disabled = false,
  className,
}: ScrollRevealProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLDivElement>({ disabled });
  const defaults = VARIANT_DEFAULTS[variant];

  const style = disabled
    ? undefined
    : ({
        "--reveal-delay": `${delay}ms`,
        "--reveal-duration": `${duration ?? defaults.duration}ms`,
        "--reveal-distance": `${distance ?? defaults.distance}px`,
        "--reveal-blur": `${blur ?? defaults.blur}px`,
      } as CSSProperties);

  return (
    <Component
      ref={ref}
      style={style}
      className={cn(
        !disabled && "nexora-reveal",
        (disabled || isRevealed) && "is-revealed",
        className
      )}
    >
      {children}
    </Component>
  );
}
