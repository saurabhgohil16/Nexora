import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { GlideTogglePricing } from "@/components/ui/GlideTogglePricing";
import { SlitRiseText } from "@/components/ui/SlitRiseText";
import {
  GLIDE_PRICING_PLANS,
  PLAN_COMPARISON,
  PRICING_FAQS,
} from "@/data/pricingConfig";
import { LandingLayout } from "@/layouts/LandingLayout";

export function PricingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const navigate = useNavigate();

  return (
    <LandingLayout>
      {/* Glide Toggle Pricing */}
      <GlideTogglePricing
        title="Simple, predictable plans"
        subtitle="Start free or scale across collaborative analytics and engineering teams."
        plans={GLIDE_PRICING_PLANS}
        onSelect={(plan) => navigate(plan.ctaTo || "/register")}
      />

      {/* Plan Feature Comparison */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <h2 className="nx-h2 text-center text-2xl font-bold text-white sm:text-3xl">
            Plan feature and limit comparison
          </h2>

          <div className="nexora-glass mt-8 overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 bg-white/[0.04] text-slate-300">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Capability</th>
                  <th className="px-4 py-3.5 font-semibold">Starter</th>
                  <th className="px-4 py-3.5 font-semibold text-emerald-300">
                    Pro
                  </th>
                  <th className="px-4 py-3.5 font-semibold">Enterprise</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {PLAN_COMPARISON.map((row) => (
                  <tr key={row.capability} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5 font-medium text-white">
                      {row.capability}
                    </td>
                    <td className="px-4 py-3.5 font-normal text-slate-300">
                      {row.starter}
                    </td>
                    <td className="px-4 py-3.5 font-normal text-emerald-200">{row.pro}</td>
                    <td className="px-4 py-3.5 font-normal text-slate-300">
                      {row.enterprise}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing FAQs */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <SlitRiseText
            as="h2"
            text="Pricing questions"
            splitBy="words"
            staggerDuration={0.05}
            className="nx-h2 text-center text-2xl font-bold text-white sm:text-3xl"
          />
          <div className="mt-8 space-y-3">
            {PRICING_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-xl border transition-colors ${
                    isOpen
                      ? "border-emerald-400/40 bg-emerald-500/[0.08]"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm leading-[1.4] font-semibold text-white"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <X className="h-4 w-4 shrink-0 text-emerald-300" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs leading-[1.45] font-normal text-slate-300 sm:text-sm">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 text-center">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="nx-h2 text-2xl font-bold text-white sm:text-3xl">
            Ready to start working with your data?
          </h2>
          <p className="mt-3 text-sm leading-[1.45] font-normal text-slate-400">
            Create a workspace in seconds or sign in to an existing team.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ArrowFillButton btnText="Get started" to="/register" />
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-[10px] border border-white/15 bg-white/[0.06] px-6 py-3 text-sm leading-[1.4] font-medium text-slate-100 transition-colors hover:bg-white/[0.12] sm:w-auto"
            >
              Existing user sign in
            </Link>
          </div>
        </div>
      </section>
    </LandingLayout>
  );
}
