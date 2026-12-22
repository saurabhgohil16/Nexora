import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";

import { useOnboarding } from "@/context/OnboardingContext";

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function ProductTourOverlay() {
  const {
    activeTour,
    activeStepIndex,
    nextStep,
    prevStep,
    skipTour,
    finishTour,
  } = useOnboarding();
  const navigate = useNavigate();
  const location = useLocation();
  const [rect, setRect] = useState<TargetRect | null>(null);

  const step = activeTour?.steps[activeStepIndex] ?? null;

  // Navigate if the step specifies a route we are not currently on
  useEffect(() => {
    if (step?.route && location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [step?.route, location.pathname, navigate]);

  // Measure target element & keep it aligned on scroll/resize
  useEffect(() => {
    if (!step) {
      setRect(null);
      return;
    }

    let rafId = 0;
    const measure = () => {
      const el = document.querySelector<HTMLElement>(
        `[data-tour="${step.target}"]`
      );
      if (!el) {
        setRect(null);
        return;
      }
      const box = el.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) {
        setRect(null);
        return;
      }
      setRect({
        top: box.top - 6,
        left: box.left - 6,
        width: box.width + 12,
        height: box.height + 12,
      });
    };

    const el = document.querySelector<HTMLElement>(
      `[data-tour="${step.target}"]`
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    const timeout = window.setTimeout(measure, 120);
    const handleSync = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    };

    window.addEventListener("resize", handleSync);
    window.addEventListener("scroll", handleSync, true);

    return () => {
      window.clearTimeout(timeout);
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleSync);
      window.removeEventListener("scroll", handleSync, true);
    };
  }, [step, location.pathname]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeTour) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        skipTour();
      } else if (e.key === "ArrowRight") {
        nextStep();
      } else if (e.key === "ArrowLeft") {
        prevStep();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTour, nextStep, prevStep, skipTour]);

  if (!activeTour || !step) return null;

  const isFirst = activeStepIndex === 0;
  const isLast = activeStepIndex + 1 >= activeTour.steps.length;

  // Position popover safely inside viewport
  const popoverStyle: React.CSSProperties = (() => {
    if (!rect || typeof window === "undefined") {
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(360, vw - 24);
    const spaceBelow = vh - (rect.top + rect.height);
    const top =
      spaceBelow >= 220
        ? Math.min(vh - 210, rect.top + rect.height + 12)
        : Math.max(16, rect.top - 210);
    const left = Math.min(
      Math.max(12, rect.left),
      Math.max(12, vw - cardW - 12)
    );
    return { top: `${top}px`, left: `${left}px`, width: `${cardW}px` };
  })();

  const progressPct = ((activeStepIndex + 1) / activeTour.steps.length) * 100;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${activeTour.title} — ${step.title}`}
      className="fixed inset-0 z-[9999]"
    >
      {/* Dimmed backdrop with optional spotlight */}
      {rect ? (
        <>
          <div
            className="fixed inset-0 bg-[#050b0e]/45 transition-opacity"
            onClick={skipTour}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-2xl border-2 border-[#10B981] shadow-[0_0_0_9999px_rgba(3,9,12,0.68),0_0_24px_rgba(16,185,129,0.4)] transition-[top,left,width,height] duration-200 ease-[var(--ease-enter)]"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-[#050b0e]/55 backdrop-blur-sm"
          onClick={skipTour}
        />
      )}

      {/* Frosted Emerald Glass Popover Card */}
      <div
        style={{
          ...popoverStyle,
          backdropFilter: "blur(28px) saturate(170%)",
          WebkitBackdropFilter: "blur(28px) saturate(170%)",
        }}
        className="nexora-modal-panel fixed z-10 w-[min(368px,calc(100vw-24px))] rounded-[22px] border border-emerald-300/25 bg-[radial-gradient(120%_90%_at_0%_0%,rgba(16,185,129,0.2),transparent_58%),rgba(10,19,24,0.96)] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_24px_60px_-14px_rgba(0,0,0,0.8)]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-300 tabular-nums">
            {activeTour.title} · {activeStepIndex + 1}/{activeTour.steps.length}
          </span>
          <button
            type="button"
            aria-label="Close tour"
            onClick={skipTour}
            className="sq-icon-btn rounded-full p-1.5 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-2.5 text-base font-semibold tracking-tight text-white">
          {step.title}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
          {step.description}
        </p>

        {/* Subtle progress track */}
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#10B981] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={skipTour}
            className="rounded-full px-2.5 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={prevStep}
                className="sq-btn inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </button>
            )}
            <button
              type="button"
              onClick={isLast ? finishTour : nextStep}
              className="sq-btn inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#032218] shadow-[0_6px_18px_-6px_rgba(16,185,129,0.55)] transition-colors hover:bg-[#34D399]"
            >
              {isLast ? (
                <>
                  Finish
                  <Check className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
