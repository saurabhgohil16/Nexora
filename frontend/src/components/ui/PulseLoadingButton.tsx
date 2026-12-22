import { forwardRef, type ButtonHTMLAttributes } from "react";

import { cn } from "@/utils/cn";

export type PulseButtonVariant =
  | "default"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "glow"
  | "link";

export type PulseButtonSize = "sm" | "default" | "lg" | "icon";

export interface PulseLoadingButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PulseButtonVariant;
  size?: PulseButtonSize;
  /** Shows a spinner, blocks clicks, and sets aria-busy. Width stays the same. */
  loading?: boolean;
  /** Text read by screen readers and shown next to the spinner while loading. */
  loadingText?: string;
  /** Turn off the pulse ripple that spreads from the click point. */
  disableRipple?: boolean;
}

const VARIANT_CLASSES: Record<PulseButtonVariant, string> = {
  default:
    "bg-[#10B981] text-[#032218] font-semibold shadow-sm hover:bg-[#34D399]",
  secondary:
    "bg-white/[0.08] text-slate-100 hover:bg-white/[0.14] border border-white/10",
  outline:
    "border border-white/15 bg-white/[0.04] text-slate-100 hover:bg-white/[0.09] hover:text-white",
  ghost: "text-slate-300 hover:bg-white/[0.08] hover:text-white",
  destructive:
    "bg-rose-500/20 text-rose-200 border border-rose-400/30 hover:bg-rose-500/30",
  glow: [
    "bg-gradient-to-b from-emerald-400 to-teal-600 text-[#032218] font-semibold",
    "shadow-[0_8px_24px_-8px_rgba(16,185,129,0.7),inset_0_1px_0_rgba(255,255,255,0.3)]",
    "hover:shadow-[0_12px_32px_-8px_rgba(16,185,129,0.9),inset_0_1px_0_rgba(255,255,255,0.35)]",
  ].join(" "),
  link: "h-auto px-0 text-emerald-300 underline-offset-4 hover:underline",
};

const SIZE_CLASSES: Record<PulseButtonSize, string> = {
  sm: "h-8 rounded-full px-3 text-xs [&_svg]:size-3.5",
  default: "h-10 rounded-full px-4 text-sm",
  lg: "h-12 rounded-full px-6 text-base",
  icon: "h-10 w-10 rounded-full p-0",
};

function Spinner() {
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

/**
 * Reusable Pulse Loading Button with width-preserving spinner, tactile press
 * scale, and click-point ripple (powered by NEXORA's global pure-CSS ripple
 * delegate — zero external motion/radix/cva dependencies).
 */
export const PulseLoadingButton = forwardRef<
  HTMLButtonElement,
  PulseLoadingButtonProps
>(function PulseLoadingButton(
  {
    className,
    variant = "default",
    size = "default",
    loading = false,
    loadingText,
    disableRipple = false,
    disabled,
    type = "button",
    children = "Continue",
    onClick,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      data-no-ripple={disableRipple || variant === "link" ? "true" : undefined}
      onClick={(e) => {
        if (loading) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      className={cn(
        "relative isolate inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap font-medium select-none",
        "transition-[background-color,color,box-shadow,transform,opacity] duration-200 outline-none",
        "focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1216]",
        "active:scale-[0.97] motion-reduce:active:scale-100",
        "disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress",
        "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "inline-flex items-center gap-2 transition-[opacity,transform] duration-200",
          loading && !loadingText && "-translate-y-1 opacity-0",
          loading && loadingText && "hidden"
        )}
      >
        {children}
      </span>

      {loading && loadingText && (
        <span className="inline-flex items-center gap-2">
          <Spinner />
          <span>{loadingText}</span>
        </span>
      )}

      {loading && !loadingText && (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner />
          <span className="sr-only">Loading</span>
        </span>
      )}
    </button>
  );
});

export default PulseLoadingButton;
