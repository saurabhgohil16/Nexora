"use client";

import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Trash2 } from "lucide-react";
import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/utils/cn";

export interface ButtonHoldAndReleaseProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  /** Hold duration in milliseconds before firing `onHoldComplete`. */
  holdDuration?: number;
  /** Idle label shown before holding. */
  label?: string;
  /** Active label shown while holding down. */
  holdingLabel?: string;
  /** Label shown while `loading` is true. */
  loadingLabel?: string;
  /** Optional custom icon rendered before the label. */
  icon?: ReactNode;
  /** Callback fired once the hold bar reaches 100%. */
  onHoldComplete?: () => void | Promise<void>;
  /** Optional loading state while action is in flight. */
  loading?: boolean;
}

/**
 * Hold-to-Confirm safety button powered by `motion/react`.
 * Fills a rose progress bar left-to-right while held; releasing early cancels
 * safely and resets the bar to 0%.
 */
export function ButtonHoldAndRelease({
  className,
  holdDuration = 1600,
  label = "Hold to delete",
  holdingLabel = "Keep holding...",
  loadingLabel = "Deleting...",
  icon,
  onHoldComplete,
  disabled = false,
  loading = false,
  type = "button",
  ...props
}: ButtonHoldAndReleaseProps) {
  const [isHolding, setIsHolding] = useState(false);
  const completedRef = useRef(false);
  const holdingRef = useRef(false);
  const controls = useAnimationControls();
  const reduce = useReducedMotion();

  const isDisabled = disabled || loading;

  const cancelHold = () => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    setIsHolding(false);
    controls.stop();
    controls.start({
      width: "0%",
      transition: { duration: reduce ? 0 : 0.14, ease: "easeOut" },
    });
  };

  const startHold = async () => {
    if (isDisabled || holdingRef.current) return;
    completedRef.current = false;
    holdingRef.current = true;
    setIsHolding(true);
    controls.set({ width: "0%" });

    try {
      await controls.start({
        width: "100%",
        transition: {
          duration: reduce ? 0.15 : holdDuration / 1000,
          ease: "linear",
        },
      });
      if (holdingRef.current) {
        completedRef.current = true;
        holdingRef.current = false;
        setIsHolding(false);
        controls.set({ width: "0%" });
        await onHoldComplete?.();
      }
    } catch {
      // animation interrupted by early release
    }
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      data-no-ripple="true"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        void startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          void startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      className={cn(
        "relative inline-flex h-10 min-w-[164px] shrink-0 cursor-pointer touch-none select-none items-center justify-center overflow-hidden rounded-full border border-rose-500/35 bg-rose-500/15 px-4 text-sm font-semibold text-rose-200 transition-colors duration-150 hover:border-rose-400/50 hover:bg-rose-500/20 focus:outline-none focus:ring-2 focus:ring-rose-400/40 disabled:cursor-not-allowed disabled:opacity-45",
        isHolding && "border-rose-400/70 text-white",
        className
      )}
      {...props}
    >
      <motion.div
        aria-hidden="true"
        initial={{ width: "0%" }}
        animate={controls}
        className="pointer-events-none absolute left-0 top-0 h-full bg-rose-600/70"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
        {icon ?? <Trash2 className="h-4 w-4 shrink-0" />}
        <span>
          {loading ? loadingLabel : isHolding ? holdingLabel : label}
        </span>
      </span>
    </button>
  );
}

export default ButtonHoldAndRelease;
