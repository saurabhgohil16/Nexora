"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from "motion/react";
import { Bell, CheckCheck } from "lucide-react";

import { cn } from "@/utils/cn";

export interface AnimatedBellContentProps {
  unreadCount: number;
  /** Optional boolean/counter that triggers a soft swing when incremented or opened. */
  ringKey?: number | boolean;
  className?: string;
}

/**
 * Animated bell icon + spring pop-in unread badge with rolling counter.
 * Designed to drop directly inside NEXORA's authenticated topbar bell button.
 */
export function AnimatedBellContent({
  unreadCount,
  ringKey,
  className,
}: AnimatedBellContentProps) {
  const controls = useAnimationControls();
  const reduce = useReducedMotion();
  const prevCountRef = useRef(unreadCount);

  useEffect(() => {
    if (reduce) {
      prevCountRef.current = unreadCount;
      return;
    }
    if (unreadCount > prevCountRef.current) {
      void controls.start({
        rotate: [0, -22, 18, -12, 8, -4, 0],
        transition: { duration: 0.8, ease: "easeInOut" },
      });
    }
    prevCountRef.current = unreadCount;
  }, [unreadCount, controls, reduce]);

  useEffect(() => {
    if (reduce || !ringKey) return;
    void controls.start({
      rotate: [0, -18, 14, -9, 5, -2, 0],
      transition: { duration: 0.7, ease: "easeInOut" },
    });
  }, [ringKey, controls, reduce]);

  return (
    <>
      <motion.span
        animate={controls}
        style={{ originY: 0.1 }}
        className={cn("grid place-items-center", className)}
      >
        <Bell className="h-4 w-4" />
      </motion.span>

      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.span
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            exit={reduce ? { opacity: 0 } : { scale: 0 }}
            transition={{ type: "spring", stiffness: 600, damping: 18 }}
            className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center overflow-hidden rounded-full bg-[#10B981] px-1 text-[10px] font-bold text-[#032218] ring-2 ring-[#0c1216]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={unreadCount}
                initial={reduce ? false : { y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduce ? { opacity: 0 } : { y: -10, opacity: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className="tabular-nums leading-none"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}

const SAMPLE = [
  { who: "Dataset", what: "sales_q4.csv finished profiling" },
  { who: "Pipeline", what: "ETL job #1042 completed" },
  { who: "Quality", what: "Score improved from 74% to 98%" },
  { who: "ML", what: "RandomForest model training complete" },
  { who: "Report", what: "Executive PDF export ready" },
];

export interface BellBadgeProps {
  initial?: number;
  className?: string;
}

/**
 * Standalone interactive Bell Badge demo component themed for NEXORA.
 */
export function BellBadge({ initial = 2, className }: BellBadgeProps) {
  const [items, setItems] = useState(() =>
    SAMPLE.slice(0, initial).map((s, i) => ({ ...s, id: i, unread: true }))
  );
  const [open, setOpen] = useState(false);
  const [ringCount, setRingCount] = useState(0);
  const unread = items.filter((i) => i.unread).length;

  const simulate = () => {
    setItems((list) => {
      const s = SAMPLE[list.length % SAMPLE.length];
      return [{ ...s, id: Date.now(), unread: true }, ...list].slice(0, 6);
    });
    setRingCount((n) => n + 1);
  };

  return (
    <div className={cn("flex flex-col items-center gap-6", className)}>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`Notifications, ${unread} unread`}
          aria-expanded={open}
          className="relative grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-[#0c1216] text-slate-200 shadow-sm transition-colors outline-none hover:border-emerald-400/40 hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-400/60"
        >
          <AnimatedBellContent
            unreadCount={unread}
            ringKey={ringCount || open}
            className="[&_svg]:h-6 [&_svg]:w-6"
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              style={{ originX: 0.5, originY: 0 }}
              className="nexora-glass-thick absolute left-1/2 top-16 z-20 w-80 -translate-x-1/2 rounded-2xl border border-white/10 p-2 shadow-xl"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-sm font-semibold text-white">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setItems((l) => l.map((i) => ({ ...i, unread: false })))
                  }
                  disabled={!unread}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 transition-colors hover:text-white disabled:opacity-40"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              </div>
              <ul className="max-h-72 overflow-auto">
                <AnimatePresence initial={false}>
                  {items.map((n) => (
                    <motion.li
                      key={n.id}
                      layout
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setItems((l) =>
                            l.map((i) =>
                              i.id === n.id ? { ...i, unread: false } : i
                            )
                          )
                        }
                        className="flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left text-sm transition-colors hover:bg-white/[0.06]"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-300">
                          {n.who[0]}
                        </span>
                        <span className="flex-1 text-slate-200">
                          <span className="font-medium text-white">
                            {n.who}
                          </span>{" "}
                          <span className="text-slate-400">{n.what}</span>
                        </span>
                        <motion.span
                          animate={{ scale: n.unread ? 1 : 0 }}
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                          aria-label={n.unread ? "unread" : undefined}
                        />
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
                {items.length === 0 && (
                  <li className="px-2 py-6 text-center text-sm text-slate-400">
                    You are all caught up.
                  </li>
                )}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={simulate}
        className="rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-white/[0.12]"
      >
        Send a test notification
      </button>
    </div>
  );
}

export default BellBadge;
