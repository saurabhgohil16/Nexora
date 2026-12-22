import type { HTMLAttributes } from "react";

import { cn } from "@/utils/cn";

type BadgeVariant = "success" | "danger" | "warning" | "info" | "neutral";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  success:
    "border border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  danger:
    "border border-rose-400/30 bg-rose-500/15 text-rose-200",
  warning:
    "border border-amber-400/30 bg-amber-500/15 text-amber-200",
  info:
    "border border-sky-400/30 bg-sky-500/15 text-sky-200",
  neutral:
    "border border-white/12 bg-white/[0.07] text-slate-200",
};

export function Badge({
  variant = "neutral",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-[1.3] font-medium tabular-nums",
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
