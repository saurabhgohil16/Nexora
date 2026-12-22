import type { ButtonHTMLAttributes } from "react";

import { useDelayedPending } from "@/hooks/useDelayedPending";
import { cn } from "@/utils/cn";

type ButtonVariant = "primary" | "accent" | "outline" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  disablePressScale?: boolean;
  disableRipple?: boolean;
  loading?: boolean;
  loadingLabel?: string;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#10B981] text-[#032218] font-semibold hover:bg-[#34D399] active:bg-[#059669] border border-transparent shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_2px_4px_rgba(0,0,0,0.14)]",
  accent:
    "bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border border-emerald-400/30",
  outline:
    "nexora-well text-slate-100 hover:text-white",
  ghost:
    "bg-transparent text-slate-300 border border-transparent hover:bg-white/[0.08] hover:text-white",
  danger:
    "bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 border border-rose-400/30",
};

function PulseSpinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Button({
  variant = "primary",
  disablePressScale = false,
  disableRipple = false,
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const showSpinner = useDelayedPending(loading);

  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      data-no-ripple={disableRipple ? "true" : undefined}
      data-no-press-scale={disablePressScale ? "true" : undefined}
      data-motion-managed="true"
      className={cn(
        "relative isolate inline-flex items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-2.5 text-sm leading-[1.4] font-semibold select-none focus:outline-none focus:ring-2 focus:ring-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress",
        !disablePressScale && "sq-btn",
        disablePressScale &&
          "transition-[background-color,border-color,color,box-shadow] duration-[150ms] ease-[var(--ease-enter)]",
        variantClasses[variant],
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "inline-flex items-center gap-2 transition-[opacity,transform] duration-200",
          showSpinner && !loadingLabel && "-translate-y-1 opacity-0",
          showSpinner && loadingLabel && "hidden"
        )}
      >
        {children}
      </span>

      {showSpinner && loadingLabel && (
        <span className="inline-flex items-center gap-2">
          <PulseSpinner />
          <span>{loadingLabel}</span>
        </span>
      )}

      {showSpinner && !loadingLabel && (
        <span className="absolute inset-0 grid place-items-center">
          <PulseSpinner />
          <span className="sr-only">Loading</span>
        </span>
      )}
    </button>
  );
}
