import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { SlitRiseText } from "@/components/ui/SlitRiseText";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/utils/cn";

export interface StatItem {
  /** The number to show. */
  value: number;
  label: string;
  prefix?: string;
  suffix?: string;
  /** Decimal places to show. */
  decimals?: number;
  /** Change in percent, e.g. 12.4 or -3.1. */
  trend?: number;
  /** Short context shown next to the trend, e.g. "vs last month". */
  trendLabel?: string;
  /** Optional small series drawn as a sparkline. */
  series?: number[];
  /** When true, a negative trend is good (e.g. churn, latency). */
  invertTrend?: boolean;
}

export interface PulseMetricStatsProps {
  title?: string;
  subtitle?: string;
  stats?: StatItem[];
  className?: string;
}

const DEFAULT_STATS: StatItem[] = [
  {
    value: 12,
    label: "Cleaning operations",
    trendLabel: "immutable versions",
    series: [3, 4, 5, 6, 8, 9, 11, 12],
  },
  {
    value: 8,
    label: "Pipeline node types",
    trendLabel: "visual DAG builder",
    series: [2, 3, 4, 4, 5, 6, 7, 8],
  },
  {
    value: 6,
    label: "ML algorithms",
    trendLabel: "leak-free Scikit-learn",
    series: [2, 2, 3, 4, 4, 5, 5, 6],
  },
  {
    value: 5,
    label: "Quality dimensions",
    trendLabel: "automated scoring",
    series: [2, 2, 3, 3, 4, 4, 5, 5],
  },
];

function formatNumber(n: number, decimals: number) {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function easeOutExpo(t: number) {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export function CountUp({
  value,
  decimals = 0,
  run = true,
  className,
}: {
  value: number;
  decimals?: number;
  run?: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return value;
    }
    return 0;
  });

  useEffect(() => {
    if (!run) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShown(value);
      return;
    }

    const durationMs = 1100;
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      setShown(value * easeOutExpo(progress));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [run, value]);

  return (
    <span className={cn("tabular-nums", className)}>
      {formatNumber(run ? shown : 0, decimals)}
    </span>
  );
}

export function Sparkline({
  series,
  positive = true,
  className,
}: {
  series: number[];
  positive?: boolean;
  className?: string;
}) {
  const id = useId();
  const w = 120;
  const h = 36;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const pts = series.map(
    (v, i) =>
      [
        (i / (series.length - 1)) * w,
        h - 4 - ((v - min) / span) * (h - 8),
      ] as const
  );
  const line = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn(
        "h-9 w-full",
        positive ? "text-emerald-400" : "text-rose-400",
        className
      )}
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * Pulse Metric Stats — animated count-up KPI cards with optional trend badges
 * and SVG sparklines. Styled in NEXORA's dark frosted glass theme and powered
 * by the shared IntersectionObserver pool (zero external motion dependencies).
 */
export function PulseMetricStats({
  title,
  subtitle,
  stats = DEFAULT_STATS,
  className,
}: PulseMetricStatsProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLElement>({
    threshold: 0.2,
  });
  const headingId = useId();

  return (
    <section
      ref={ref}
      aria-labelledby={title ? headingId : undefined}
      className={cn("mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8", className)}
    >
      {(title || subtitle) && (
        <div className="mb-8 text-center">
          {title && (
            <div id={headingId}>
              <SlitRiseText
                as="h2"
                text={title}
                splitBy="words"
                staggerDuration={0.04}
                className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
              />
            </div>
          )}
          {subtitle && (
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              {subtitle}
            </p>
          )}
        </div>
      )}

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => {
          const trend = s.trend ?? null;
          const good =
            trend === null || trend === 0
              ? true
              : s.invertTrend
                ? trend < 0
                : trend > 0;
          const Icon =
            trend === null || trend === 0
              ? Minus
              : trend > 0
                ? ArrowUpRight
                : ArrowDownRight;

          return (
            <div
              key={s.label}
              tabIndex={0}
              style={{
                transitionDelay: `${i * 75}ms`,
              }}
              className={cn(
                "nexora-glass group relative flex flex-col overflow-hidden rounded-[22px] p-5 text-slate-100 outline-none",
                "transition-[opacity,transform,border-color,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                "hover:border-white/20 hover:bg-white/[0.06]",
                "focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1216]",
                isRevealed
                  ? "translate-y-0 opacity-100"
                  : "translate-y-3 opacity-0"
              )}
            >
              <dt className="text-sm font-medium text-slate-400">{s.label}</dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight text-white tabular-nums">
                {s.prefix}
                <CountUp
                  value={s.value}
                  decimals={s.decimals ?? 0}
                  run={isRevealed}
                />
                {s.suffix}
              </dd>

              {(trend !== null || s.trendLabel) && (
                <dd className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  {trend !== null && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-medium tabular-nums",
                        trend === 0
                          ? "bg-white/[0.08] text-slate-300"
                          : good
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-rose-500/15 text-rose-300"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sr-only">
                        {trend === 0 ? "No change" : trend > 0 ? "Up" : "Down"}
                      </span>
                      {trend > 0 ? "+" : ""}
                      {trend}%
                    </span>
                  )}
                  {s.trendLabel && (
                    <span className="text-slate-400">{s.trendLabel}</span>
                  )}
                </dd>
              )}

              {s.series && s.series.length > 1 && (
                <dd className="mt-4 -mx-1">
                  <Sparkline series={s.series} positive={good} />
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export default PulseMetricStats;
