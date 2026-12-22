"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";

export interface GradientFaqItem {
  question: string;
  answer: string;
}

export interface GradientGlowFaqProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  items?: GradientFaqItem[];
  /** Index opened on first render, or null for all closed. */
  defaultOpen?: number | null;
  /** Optional help card under the header. Pass null to hide it. */
  contact?: { title: string; text: string; label: string; href: string } | null;
  className?: string;
}

const DEFAULT_ITEMS: GradientFaqItem[] = [
  {
    question: "What file formats does NEXORA support?",
    answer:
      "NEXORA supports CSV, XLSX, and XLS uploads with file size, magic-byte, and schema validation, plus paginated spreadsheet previews and immutable dataset versioning.",
  },
  {
    question: "How does the Data Quality Engine work?",
    answer:
      "Every dataset is evaluated across five reproducible dimensions—completeness, uniqueness, validity, consistency, and data type correctness—with column-level metrics and recommendations.",
  },
  {
    question: "How does the Visual Pipeline Builder execute workflows?",
    answer:
      "You can connect 8 validated node types (Dataset Input, Validation, Missing Value Handling, Duplicate Removal, Column Transformation, Row Filtering, Aggregation, and Output) in a DAG without writing unsafe arbitrary code.",
  },
  {
    question: "Does NEXORA include predictive machine learning capabilities?",
    answer:
      "Yes. NEXORA includes leak-free Scikit-learn regression (Linear, Decision Tree, Random Forest) and classification (Logistic Regression, Decision Tree, Random Forest) with evaluation metrics and prediction forms.",
  },
];

/**
 * FAQ section with gradient headline, glowing active-card border, smooth
 * AnimatePresence accordion expansion, keyboard navigation, and optional help card.
 */
export function GradientGlowFaq({
  eyebrow = "FAQ",
  title = "Questions, answered",
  description = "Everything teams ask before moving their analytics and data engineering workflows into NEXORA.",
  items = DEFAULT_ITEMS,
  defaultOpen = 0,
  contact = {
    title: "Still have questions?",
    text: "Explore step-by-step guides for ingestion, cleaning, quality scoring, pipelines, and ML.",
    label: "Read docs",
    href: "/docs",
  },
  className,
}: GradientGlowFaqProps) {
  const [open, setOpen] = useState<number | null>(defaultOpen);
  const reduce = useReducedMotion() ?? false;
  const base = useId();
  const btns = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let next: number | null = null;
    if (e.key === "ArrowDown") next = (i + 1) % items.length;
    else if (e.key === "ArrowUp") next = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    btns.current[next]?.focus();
  };

  return (
    <section
      className={cn(
        "relative mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8",
        className
      )}
    >
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <header className="lg:sticky lg:top-28 lg:self-start">
          {eyebrow && (
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
              {eyebrow}
            </p>
          )}
          <h2 className="mt-3 text-[clamp(2rem,4.5vw,3rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
            {title}
          </h2>
          {description && (
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400 text-pretty sm:text-base">
              {description}
            </p>
          )}

          {contact && (
            <div className="nexora-glass relative mt-8 hidden overflow-hidden rounded-2xl p-5 lg:block">
              <ContactCard contact={contact} />
            </div>
          )}
        </header>

        <div className="space-y-3">
          {items.map((item, i) => {
            const isOpen = open === i;
            const btn = `${base}-q${i}`;
            const panel = `${base}-a${i}`;
            return (
              <div key={item.question} className="relative rounded-2xl p-px">
                <motion.div
                  aria-hidden="true"
                  initial={false}
                  animate={{ opacity: isOpen ? 1 : 0 }}
                  transition={{ duration: reduce ? 0 : 0.3 }}
                  className="absolute inset-0 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-400/80"
                />
                <div
                  className={cn(
                    "relative rounded-[15px] border bg-[#0c1216]/75 backdrop-blur-md transition-[border-color,box-shadow,background-color] duration-300",
                    isOpen
                      ? "border-transparent bg-[#0c1216]/85 shadow-lg shadow-emerald-500/10"
                      : "border-white/10 hover:border-white/20 hover:bg-white/[0.06]"
                  )}
                >
                  <h3>
                    <button
                      ref={(el) => {
                        btns.current[i] = el;
                      }}
                      id={btn}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panel}
                      onClick={() => setOpen(isOpen ? null : i)}
                      onKeyDown={(e) => onKey(e, i)}
                      className="flex w-full items-center gap-4 rounded-[15px] px-4 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 sm:px-5 sm:py-5"
                    >
                      <span
                        className={cn(
                          "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-semibold tabular-nums transition-colors duration-300",
                          isOpen
                            ? "bg-gradient-to-br from-emerald-400 to-teal-500 text-[#032218]"
                            : "bg-white/[0.08] text-slate-400"
                        )}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={cn(
                          "flex-1 text-[15px] font-medium sm:text-base",
                          isOpen ? "text-white" : "text-slate-200"
                        )}
                      >
                        {item.question}
                      </span>
                      <motion.span
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{
                          duration: reduce ? 0 : 0.3,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className={cn(
                          isOpen ? "text-emerald-300" : "text-slate-400"
                        )}
                      >
                        <ChevronDown className="h-5 w-5" aria-hidden="true" />
                      </motion.span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panel}
                        role="region"
                        aria-labelledby={btn}
                        initial={
                          reduce ? { opacity: 0 } : { height: 0, opacity: 0 }
                        }
                        animate={
                          reduce
                            ? { opacity: 1 }
                            : { height: "auto", opacity: 1 }
                        }
                        exit={
                          reduce ? { opacity: 0 } : { height: 0, opacity: 0 }
                        }
                        transition={{
                          duration: 0.32,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pl-16 pr-5 text-[15px] leading-relaxed text-slate-300 sm:pl-[4.25rem] sm:pr-6">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}

          {contact && (
            <div className="nexora-glass relative mt-6 overflow-hidden rounded-2xl p-5 lg:hidden">
              <ContactCard contact={contact} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function ContactCard({
  contact,
}: {
  contact: NonNullable<GradientGlowFaqProps["contact"]>;
}) {
  const isInternal = contact.href.startsWith("/");
  const buttonClasses =
    "mt-4 inline-flex h-9 items-center rounded-full bg-[#10B981] px-4 text-sm font-semibold text-[#032218] outline-none transition hover:bg-[#34D399] focus-visible:ring-2 focus-visible:ring-emerald-400/60";

  return (
    <div className="relative flex items-start gap-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/20">
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-white">{contact.title}</p>
        <p className="mt-1 text-sm text-slate-400">{contact.text}</p>
        {isInternal ? (
          <Link to={contact.href} className={buttonClasses}>
            {contact.label}
          </Link>
        ) : (
          <a href={contact.href} className={buttonClasses}>
            {contact.label}
          </a>
        )}
      </div>
    </div>
  );
}

export default GradientGlowFaq;
