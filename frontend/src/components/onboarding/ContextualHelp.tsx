import { ArrowRight, HelpCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

interface ContextualHelpProps {
  title: string;
  purpose: string;
  whenToUse: string;
  example?: string;
  academySlug?: string;
}

export function ContextualHelp({
  title,
  purpose,
  whenToUse,
  example,
  academySlug,
}: ContextualHelpProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={`Explain ${title}`}
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
        className="nexora-hit-area inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/[0.055] text-slate-400 transition-colors hover:border-emerald-400/40 hover:text-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${title} help`}
          className="nexora-popover origin-top-right absolute right-0 top-8 z-40 w-80 max-w-[calc(100vw-32px)] rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-left shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-semibold text-white">{title}</h4>
            <button
              type="button"
              aria-label="Close help"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
            <p>
              <span className="font-semibold text-emerald-400">Purpose: </span>
              {purpose}
            </p>
            <p>
              <span className="font-semibold text-slate-200">When to use: </span>
              {whenToUse}
            </p>
            {example && (
              <p className="rounded-lg border border-white/10 bg-white/[0.055] p-2 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">Example: </span>
                {example}
              </p>
            )}
          </div>

          {academySlug && (
            <div className="mt-3 border-t border-white/10 pt-2.5">
              <Link
                to={`/app/academy/${academySlug}`}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:underline"
              >
                Open Academy Guide
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
