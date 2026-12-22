import { ArrowRight, Check, CircleHelp, Minus, Star } from "lucide-react";
import { useId, useState } from "react";

import { SlitRiseText } from "@/components/ui/SlitRiseText";
import { cn } from "@/utils/cn";

export interface GlidePlanFeature {
  label: string;
  hint?: string;
  included?: boolean;
}

export interface GlidePlan {
  id: string;
  name: string;
  description: string;
  monthly: number;
  /** Total billed per year. */
  yearly: number;
  features: GlidePlanFeature[];
  highlighted?: boolean;
  cta: string;
  ctaTo?: string;
}

export type BillingPeriod = "monthly" | "yearly";

export interface GlideTogglePricingProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  notice?: string;
  plans: GlidePlan[];
  currency?: string;
  defaultBilling?: BillingPeriod;
  onSelect?: (plan: GlidePlan, billing: BillingPeriod) => void;
  className?: string;
}

function Hint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label="More info"
        aria-describedby={open ? id : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="grid h-5 w-5 place-items-center rounded-full text-slate-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
      >
        <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="nexora-popover absolute bottom-full left-1/2 z-30 mb-2 w-52 -translate-x-1/2 rounded-xl border border-white/15 px-3 py-2 text-xs leading-snug text-slate-100 shadow-xl"
        >
          {text}
        </span>
      )}
    </span>
  );
}

/**
 * Glide Toggle Pricing adapted for NEXORA's dark obsidian + emerald Corbel theme.
 * Zero extra animation packages required (CSS transitions + keyframes with reduced-motion support).
 */
export function GlideTogglePricing({
  title = "Simple, predictable plans for data teams",
  subtitle = "Start in a personal workspace or deploy NEXORA across collaborative analytics and engineering teams.",
  notice,
  plans,
  currency = "$",
  defaultBilling = "monthly",
  onSelect,
  className,
}: GlideTogglePricingProps) {
  const [billing, setBilling] = useState<BillingPeriod>(defaultBilling);

  const bestSaving = plans.reduce((best, p) => {
    if (!p.monthly) return best;
    return Math.max(best, Math.round((1 - p.yearly / (p.monthly * 12)) * 100));
  }, 0);

  return (
    <section
      className={cn("mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8", className)}
    >
      <div className="mx-auto max-w-2xl text-center">
        <SlitRiseText
          as="h1"
          text={title}
          splitBy="words"
          staggerDuration={0.05}
          trigger="mount"
          className="nx-h1 text-4xl font-bold tracking-tight text-white sm:text-5xl"
        />
        <SlitRiseText
          as="p"
          text={subtitle}
          splitBy="words"
          staggerDuration={0.02}
          delay={0.15}
          trigger="mount"
          className="mt-3 text-sm leading-[1.45] text-slate-300 sm:text-base"
        />
        {notice && (
          <p className="mx-auto mt-5 max-w-xl text-xs leading-[1.45] text-slate-400">
            {notice}
          </p>
        )}
      </div>

      {/* Gliding pill billing toggle */}
      <div className="mt-7 flex flex-col items-center gap-2.5">
        <div
          role="radiogroup"
          aria-label="Billing period"
          className="relative inline-grid grid-cols-2 rounded-full border border-white/15 bg-white/[0.05] p-1"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#e8eef1] shadow-sm transition-transform duration-300 ease-[var(--ease-enter)]"
            style={{
              transform:
                billing === "yearly" ? "translateX(100%)" : "translateX(0%)",
            }}
          />
          {(["monthly", "yearly"] as const).map((opt) => {
            const on = billing === opt;
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setBilling(opt)}
                onKeyDown={(e) => {
                  if (
                    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                      e.key
                    )
                  ) {
                    e.preventDefault();
                    setBilling((b) =>
                      b === "monthly" ? "yearly" : "monthly"
                    );
                  }
                }}
                tabIndex={on ? 0 : -1}
                className={cn(
                  "relative z-10 h-9 rounded-full px-6 text-sm font-semibold capitalize transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50",
                  on
                    ? "text-[#0f171c]"
                    : "text-slate-300 hover:text-white"
                )}
              >
                {opt}
              </button>
            );
          })}
        </div>

        <p className="h-5 text-xs font-medium text-emerald-300">
          {bestSaving > 0 &&
            (billing === "yearly"
              ? `Saving up to ${bestSaving}% with yearly billing`
              : `Save up to ${bestSaving}% with yearly billing`)}
        </p>
      </div>

      {/* Plan cards */}
      <div className="mt-8 grid gap-5 lg:grid-cols-3 lg:items-stretch">
        {plans.map((plan) => {
          const perMonth =
            billing === "monthly" ? plan.monthly : Math.round(plan.yearly / 12);

          return (
            <article
              key={plan.id}
              className={cn(
                "relative flex flex-col rounded-3xl p-px transition-transform duration-200 hover:-translate-y-1",
                plan.highlighted
                  ? "bg-gradient-to-b from-emerald-400 via-teal-500/50 to-white/10"
                  : "bg-white/10"
              )}
            >
              <div className="flex h-full flex-col rounded-[calc(1.5rem-1px)] bg-[#0f171d]/95 p-6 text-white backdrop-blur-md sm:p-7">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-white">
                    {plan.name}
                  </h2>
                  {plan.highlighted && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200">
                      <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                      Recommended
                    </span>
                  )}
                </div>

                <p className="mt-2 min-h-10 text-sm leading-[1.45] text-slate-300">
                  {plan.description}
                </p>

                <p className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-5xl leading-none font-semibold tracking-tight text-white tabular-nums">
                    {currency}
                    <span key={`${plan.id}-${perMonth}`} className="nexora-price-roll">
                      {perMonth}
                    </span>
                  </span>
                  <span className="text-sm text-slate-400">/ month</span>
                </p>

                <p className="mt-2 h-5 text-xs text-slate-400 tabular-nums">
                  {plan.monthly === 0
                    ? "Free forever"
                    : billing === "yearly"
                      ? `${currency}${plan.yearly.toLocaleString("en-US")} billed yearly`
                      : "Billed monthly, cancel anytime"}
                </p>

                <button
                  type="button"
                  onClick={() => onSelect?.(plan, billing)}
                  className={cn(
                    "group mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50",
                    plan.highlighted
                      ? "bg-[#10B981] text-[#032218] hover:bg-[#34D399]"
                      : "border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
                  )}
                >
                  {plan.cta}
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>

                <ul className="mt-7 space-y-3 border-t border-white/10 pt-6 text-sm">
                  {plan.features.map((f) => (
                    <li
                      key={f.label}
                      className={cn(
                        "flex items-center gap-2.5",
                        f.included === false ? "text-slate-500" : "text-slate-200"
                      )}
                    >
                      {f.included === false ? (
                        <Minus
                          className="h-4 w-4 shrink-0 opacity-60"
                          aria-hidden="true"
                        />
                      ) : (
                        <Check
                          className="h-4 w-4 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          f.included === false &&
                            "line-through decoration-slate-600"
                        )}
                      >
                        {f.label}
                        {f.included === false && (
                          <span className="sr-only"> (not included)</span>
                        )}
                      </span>
                      {f.hint && <Hint text={f.hint} />}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default GlideTogglePricing;
