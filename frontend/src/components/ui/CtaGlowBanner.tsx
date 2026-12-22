import { useRef, type PointerEvent } from "react";
import { ArrowRight } from "lucide-react";

import { cn } from "@/utils/cn";

export interface CtaGlowBannerProps {
  title?: string;
  description?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
  onSecondary?: () => void;
  className?: string;
}

/**
 * Reusable CTA Glow Banner with cursor-tracking radial spotlight and subtle
 * masked grid overlay, styled in NEXORA's obsidian/emerald/cyan palette.
 */
export function CtaGlowBanner({
  title = "Ready to transform raw data into intelligence?",
  description = "Start free, invite your team, and build your first analytics pipeline this afternoon.",
  primaryLabel = "Get started",
  secondaryLabel = "Explore docs",
  onPrimary,
  onSecondary,
  className,
}: CtaGlowBannerProps) {
  const ref = useRef<HTMLDivElement>(null);

  function onMove(e: PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  }

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      className={cn(
        "group relative isolate mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-[#0b1216] px-6 py-14 text-center text-white sm:px-12",
        className
      )}
      style={{ ["--x" as string]: "50%", ["--y" as string]: "0%" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-60 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(420px circle at var(--x) var(--y), rgba(16,185,129,0.40), transparent 60%), radial-gradient(600px circle at 50% 120%, rgba(34,211,238,0.22), transparent 60%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />
      <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      <p className="mx-auto mt-4 max-w-lg text-pretty text-slate-300">
        {description}
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onPrimary}
          className="group/btn inline-flex h-11 items-center gap-2 rounded-full bg-[#10B981] px-6 text-sm font-semibold text-[#032218] transition-[background-color,transform] hover:scale-[1.03] hover:bg-[#34D399] active:scale-[0.98]"
        >
          {primaryLabel}
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5"
            aria-hidden="true"
          />
        </button>
        {secondaryLabel && (
          <button
            type="button"
            onClick={onSecondary}
            className="inline-flex h-11 items-center rounded-full border border-white/20 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export default CtaGlowBanner;
