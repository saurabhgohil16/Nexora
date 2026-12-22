import React from "react";
import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";
import "./anti-metal-button.css";

interface DoubleChevronProps {
  index: number;
  dotColor: string;
}

const DoubleChevron = ({ index, dotColor }: DoubleChevronProps) => {
  const base = index * 0.12;
  const dots = [
    { cx: 2, cy: 2, d: 0 },
    { cx: 5, cy: 5, d: 0.05 },
    { cx: 8, cy: 8, d: 0.1 },
    { cx: 5, cy: 11, d: 0.15 },
    { cx: 2, cy: 14, d: 0.2 },
    { cx: 6, cy: 2, d: 0.05 },
    { cx: 9, cy: 5, d: 0.1 },
    { cx: 12, cy: 8, d: 0.15 },
    { cx: 9, cy: 11, d: 0.2 },
    { cx: 6, cy: 14, d: 0.25 },
  ];

  return (
    <svg
      width="14"
      height="16"
      viewBox="0 0 14 16"
      aria-hidden="true"
      focusable="false"
      className="shrink-0 overflow-visible"
    >
      <g fill={dotColor}>
        {dots.map((p, i) => (
          <circle
            key={i}
            cx={p.cx}
            cy={p.cy}
            r="1"
            className="mc-anti-metal-button-dot"
            style={{ animationDelay: `${base + p.d}s` }}
          />
        ))}
      </g>
    </svg>
  );
};

export interface AntiMetalButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Text shown on the button; falls back to children, then "Get Started". */
  label?: React.ReactNode;
  /** Optional React Router path; renders a semantic Link instead of a button. */
  to?: string;
  /** Top colour of the sliding accent panel. */
  accentFrom?: string;
  /** Bottom colour of the sliding accent panel. */
  accentTo?: string;
  /** Colour of the animated chevron dots. */
  dotColor?: string;
}

/**
 * Anti Metal Button with animated double-chevron dot-wave panel that slides
 * across on hover. Used exclusively on the landing page navbar Get Started CTA.
 */
export const AntiMetalButton = React.forwardRef<
  HTMLButtonElement,
  AntiMetalButtonProps
>(
  (
    {
      className,
      children,
      label,
      to,
      accentFrom = "#34D399",
      accentTo = "#10B981",
      dotColor = "#032218",
      ...props
    },
    ref
  ) => {
    const content = label ?? children ?? "Get Started";
    const sharedClassName = cn(
      "group/btn relative inline-flex h-10 w-[130px] shrink-0 overflow-hidden rounded-xl border border-white/15 transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1216]",
      "bg-[linear-gradient(180deg,#162127_0%,#0b1216_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_14px_rgba(0,0,0,0.28)]",
      className
    );

    const inner = (
      <>
        <span className="absolute inset-y-0 right-3 flex items-center text-[13.5px] font-semibold tracking-tight text-white">
          {content}
        </span>

        <span
          aria-hidden="true"
          className="absolute bottom-1 left-1 top-1 z-10 flex w-8 items-center justify-start gap-2.5 overflow-hidden rounded-lg pl-2.5 pr-2 transition-[width,gap] duration-200 ease-[cubic-bezier(0.65,0,0.35,1)] group-hover/btn:w-[calc(100%-0.5rem)]"
          style={{
            background: `linear-gradient(180deg, ${accentFrom} 0%, ${accentTo} 100%)`,
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -2px 4px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.12)",
          }}
        >
          <DoubleChevron index={0} dotColor={dotColor} />
          <DoubleChevron index={1} dotColor={dotColor} />
          <DoubleChevron index={2} dotColor={dotColor} />
          <DoubleChevron index={3} dotColor={dotColor} />
          <DoubleChevron index={4} dotColor={dotColor} />
        </span>
      </>
    );

    if (to) {
      return (
        <Link to={to} className={sharedClassName}>
          {inner}
        </Link>
      );
    }

    return (
      <button ref={ref} type="button" className={sharedClassName} {...props}>
        {inner}
      </button>
    );
  }
);

AntiMetalButton.displayName = "AntiMetalButton";

export default AntiMetalButton;
