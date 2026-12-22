import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/utils/cn";

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

export interface SquashSegmentedToggleProps<T extends string | number> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  ariaLabel?: string;
  tone?: "emerald" | "light";
  size?: "sm" | "md";
  className?: string;
}

/**
 * Reusable pill segmented toggle with a sliding `layoutId` indicator that
 * stretches horizontally mid-travel and squashes softly on press/settle.
 */
export function SquashSegmentedToggle<T extends string | number>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  tone = "emerald",
  size = "sm",
  className,
}: SquashSegmentedToggleProps<T>) {
  const autoId = useId();
  const groupLayoutId = layoutId ?? `nx-seg-${autoId}`;
  const reduce = useReducedMotion();
  const prevValueRef = useRef(value);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    if (prevValueRef.current !== value) {
      prevValueRef.current = value;
      setPulseKey((k) => k + 1);
    }
  }, [value]);

  const activePillClass =
    tone === "light"
      ? "bg-[#e8eef1] text-[#0f171c] shadow-[0_4px_14px_-4px_rgba(232,238,241,0.35)]"
      : "bg-[#10B981] text-[#032218] shadow-[0_4px_14px_-4px_rgba(16,185,129,0.55)]";

  const activeTextClass = tone === "light" ? "text-[#0f171c]" : "text-[#032218]";
  const padClass = size === "md" ? "px-4 py-1.5" : "px-3.5 py-1";

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.05] p-1",
        className
      )}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <motion.button
            key={String(opt.value)}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-motion-managed="true"
            data-no-ripple="true"
            onClick={() => onChange(opt.value)}
            whileHover={reduce ? undefined : { scale: 1.03 }}
            whileTap={reduce ? undefined : { scaleX: 1.08, scaleY: 0.88 }}
            transition={{ type: "spring", stiffness: 520, damping: 24, mass: 0.65 }}
            className={cn(
              "relative cursor-pointer select-none rounded-full text-xs leading-[1.4] font-semibold transition-colors",
              padClass,
              isActive ? activeTextClass : "text-slate-300 hover:text-white"
            )}
          >
            {isActive && (
              <motion.span
                key={`pill-${pulseKey}`}
                layoutId={reduce ? undefined : groupLayoutId}
                initial={reduce ? false : { scaleX: 1.16, scaleY: 0.84 }}
                animate={{ scaleX: 1, scaleY: 1 }}
                transition={{
                  layout: {
                    type: "spring",
                    stiffness: 420,
                    damping: 26,
                    mass: 0.72,
                  },
                  scaleX: {
                    type: "spring",
                    stiffness: 460,
                    damping: 19,
                    mass: 0.6,
                  },
                  scaleY: {
                    type: "spring",
                    stiffness: 460,
                    damping: 19,
                    mass: 0.6,
                  },
                }}
                style={{ transformOrigin: "center center" }}
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-full",
                  activePillClass
                )}
              />
            )}
            <span className="relative z-10 whitespace-nowrap">{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

export default SquashSegmentedToggle;
