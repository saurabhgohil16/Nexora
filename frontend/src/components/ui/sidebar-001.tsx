"use client";

import * as React from "react";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";

const MotionChevron = motion.create(ChevronRight);

const EFFECTS_KEY = "sidebar-001-effects";

const EffectsContext = createContext<{ enabled: boolean; toggle: () => void }>({
  enabled: true,
  toggle: () => {},
});

const CollapseContext = createContext<boolean>(false);

function EffectsProvider({
  children,
  defaultEnabled = true,
}: {
  children: React.ReactNode;
  defaultEnabled?: boolean;
}) {
  const [enabled, setEnabled] = useState(() => {
    if (typeof window === "undefined") return defaultEnabled;
    const stored = localStorage.getItem(EFFECTS_KEY);
    return stored !== null ? stored === "true" : defaultEnabled;
  });

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(EFFECTS_KEY, String(next));
      return next;
    });
  }, []);

  const value = useMemo(() => ({ enabled, toggle }), [enabled, toggle]);
  return (
    <EffectsContext.Provider value={value}>{children}</EffectsContext.Provider>
  );
}

export function useSidebar001Effects() {
  return useContext(EffectsContext);
}

// ─── Hover context ────────────────────────────────────────────────────────────

interface HoverRect {
  top: number;
  height: number;
  left: number;
}

const HoverContext = createContext<{
  hovered: string | null;
  hoverRect: HoverRect | null;
  containerRef: React.RefObject<HTMLDivElement>;
  setHovered: (id: string | null, rect?: HoverRect | null) => void;
}>({
  hovered: null,
  hoverRect: null,
  containerRef: { current: null },
  setHovered: () => {},
});

function HoverProvider({
  children,
  containerRef,
}: {
  children: React.ReactNode;
  containerRef: React.RefObject<HTMLDivElement>;
}) {
  const [hovered, setHoveredId] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<HoverRect | null>(null);

  const setHovered = useCallback(
    (id: string | null, rect?: HoverRect | null) => {
      setHoveredId(id);
      setHoverRect(rect ?? null);
    },
    []
  );

  const value = useMemo(
    () => ({ hovered, hoverRect, containerRef, setHovered }),
    [hovered, hoverRect, containerRef, setHovered]
  );

  return (
    <HoverContext.Provider value={value}>{children}</HoverContext.Provider>
  );
}

// ─── Scroll to active ─────────────────────────────────────────────────────────

function useScrollToActive(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);

  useEffect(() => {
    if (!active || scrolled.current || !ref.current) return;
    scrolled.current = true;
    const el = ref.current;
    const schedule =
      typeof requestIdleCallback !== "undefined"
        ? (cb: () => void) => requestIdleCallback(cb)
        : (cb: () => void) => window.setTimeout(cb, 100);
    const cancel =
      typeof cancelIdleCallback !== "undefined"
        ? cancelIdleCallback
        : window.clearTimeout;
    const id = schedule(() => {
      const viewport = el.closest("[data-scroll-viewport]");
      if (!(viewport instanceof HTMLElement)) return;
      const vpRect = viewport.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const offset =
        elRect.top - vpRect.top - vpRect.height / 2 + elRect.height / 2;
      if (Math.abs(offset) > 40) {
        viewport.scrollBy({ top: offset, behavior: "smooth" });
      }
    });
    return () => cancel(id as number);
  }, [active]);

  useEffect(() => {
    if (!active) scrolled.current = false;
  }, [active]);

  return ref;
}

// ─── HoverHighlight ───────────────────────────────────────────────────────────

function HoverHighlight() {
  const { hoverRect, hovered } = useContext(HoverContext);
  const { enabled } = useContext(EffectsContext);
  const prevTopRef = useRef<number | null>(null);
  const [stretch, setStretch] = useState(false);

  useEffect(() => {
    if (!hoverRect || !hovered) {
      prevTopRef.current = null;
      setStretch(false);
      return;
    }
    if (prevTopRef.current !== null && Math.abs(hoverRect.top - prevTopRef.current) > 4) {
      setStretch(true);
      const t = window.setTimeout(() => setStretch(false), 160);
      prevTopRef.current = hoverRect.top;
      return () => window.clearTimeout(t);
    }
    prevTopRef.current = hoverRect.top;
  }, [hoverRect, hovered]);

  return (
    <AnimatePresence>
      {enabled && hovered && hoverRect && (
        <motion.div
          key="sb001-hover-bg"
          className="pointer-events-none absolute z-0 rounded-xl bg-white/[0.07]"
          style={{ right: 4, transformOrigin: "center center" }}
          initial={false}
          animate={{
            top: hoverRect.top + 1,
            height: hoverRect.height - 2,
            left: hoverRect.left,
            opacity: 1,
            scaleY: stretch ? 1.1 : 1,
            scaleX: stretch ? 0.96 : 1,
          }}
          exit={{ opacity: 0, scaleY: 0.92 }}
          transition={{
            top: { type: "spring", stiffness: 360, damping: 28, mass: 0.8 },
            height: { type: "spring", stiffness: 360, damping: 28 },
            left: { type: "spring", stiffness: 360, damping: 28 },
            scaleY: { type: "spring", stiffness: 520, damping: 22 },
            scaleX: { type: "spring", stiffness: 520, damping: 22 },
            opacity: { duration: 0.14 },
          }}
        />
      )}
    </AnimatePresence>
  );
}

// ─── Sidebar001Item ───────────────────────────────────────────────────────────

export interface Sidebar001ItemProps {
  href: string;
  label: React.ReactNode;
  isActive: boolean;
  isNew?: boolean;
  icon?: React.ReactNode;
  tourId?: string;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}

export const Sidebar001Item = memo(function Sidebar001Item({
  href,
  label,
  isActive,
  isNew,
  icon,
  tourId,
  className,
  onClick,
}: Sidebar001ItemProps) {
  const { hovered, setHovered, containerRef } = useContext(HoverContext);
  const collapsed = useContext(CollapseContext);
  const isHovered = hovered === href;
  const itemRef = useScrollToActive(isActive);

  const opacity = isActive
    ? 1
    : hovered !== null
      ? isHovered
        ? 1
        : 0.42
      : 0.72;
  const x = collapsed ? 0 : isActive ? 6 : isHovered ? 5 : 0;

  return (
    <div className="relative">
      {isActive && !collapsed && (
        <motion.span
          layoutId="sb001-active-bar"
          className="pointer-events-none absolute left-[2px] top-1/2 z-10 h-[2px] -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
          animate={{ width: 16 }}
          transition={{ type: "spring", stiffness: 520, damping: 24, mass: 0.7 }}
        />
      )}

      {/* Animated ruler ticks */}
      {!collapsed && (
        <>
          <motion.span
            className="pointer-events-none absolute left-0 top-1/2 h-px -translate-y-1/2 bg-white/35"
            animate={{ width: isActive ? 0 : isHovered ? 18 : 11 }}
            transition={{ type: "spring", stiffness: 600, damping: 30 }}
          />
          <span className="pointer-events-none absolute left-0 top-1/4 h-px w-[7px] bg-white/15" />
          <span className="pointer-events-none absolute left-0 top-3/4 h-px w-[7px] bg-white/15" />
        </>
      )}

      <motion.div
        ref={itemRef}
        animate={{ opacity, x }}
        whileTap={{ scaleX: 0.95, scaleY: 1.05 }}
        transition={{ type: "spring", stiffness: 580, damping: 24, mass: 0.75 }}
        style={{ transformOrigin: collapsed ? "center center" : "left center" }}
      >
        <Link
          to={href}
          data-tour={tourId}
          title={collapsed && typeof label === "string" ? label : undefined}
          onClick={onClick}
          onMouseEnter={() => {
            const el = itemRef.current;
            const container = containerRef.current;
            if (el && container) {
              const elRect = el.getBoundingClientRect();
              const containerRect = container.getBoundingClientRect();
              setHovered(href, {
                top: elRect.top - containerRect.top,
                height: elRect.height,
                left: collapsed ? 0 : 20,
              });
            } else {
              setHovered(href);
            }
          }}
          onMouseLeave={() => setHovered(null)}
          className={cn(
            "relative flex select-none items-center rounded-xl py-2 text-[13px] font-medium transition-colors duration-150",
            collapsed
              ? "mx-auto justify-center px-2"
              : "ml-4 gap-2.5 px-2.5",
            isActive
              ? cn(
                  "text-emerald-300 font-semibold",
                  collapsed && "bg-emerald-500/15 ring-1 ring-emerald-400/25"
                )
              : "text-slate-200",
            className
          )}
        >
          {icon && (
            <span
              className={cn(
                "shrink-0 transition-colors",
                isActive ? "text-emerald-400" : "text-slate-400"
              )}
            >
              {icon}
            </span>
          )}
          {!collapsed && <span className="relative z-10 truncate">{label}</span>}
          {!collapsed && isNew && (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
          )}
        </Link>
      </motion.div>
    </div>
  );
});

// ─── Sidebar001Separator ──────────────────────────────────────────────────────

export function Sidebar001Separator({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500",
        className
      )}
    >
      {children}
    </div>
  );
}

// ─── Sidebar001Group ──────────────────────────────────────────────────────────

export interface Sidebar001GroupProps {
  label: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  icon?: React.ReactNode;
  className?: string;
}

export function Sidebar001Group({
  label,
  children,
  defaultOpen = false,
  icon,
  className,
}: Sidebar001GroupProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const id = useId();
  const { setHovered, containerRef } = useContext(HoverContext);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleMouseEnter = useCallback(() => {
    const el = buttonRef.current;
    const container = containerRef.current;
    if (el && container) {
      const elRect = el.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      setHovered(id, {
        top: elRect.top - containerRect.top,
        height: elRect.height,
        left: 0,
      });
    } else {
      setHovered(id);
    }
  }, [id, setHovered, containerRef]);

  const handleMouseLeave = useCallback(() => {
    setHovered(null);
  }, [setHovered]);

  return (
    <div className={cn("flex flex-col", className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="group relative z-10 flex w-full select-none items-center gap-1.5 py-1.5 pr-2 text-left"
      >
        {icon ? (
          <>
            <span className="shrink-0 text-slate-400 [&_svg]:h-3.5 [&_svg]:w-3.5">
              {icon}
            </span>
            <span className="flex-1 text-sm text-slate-400 transition-colors duration-150 group-hover:text-slate-200">
              {label}
            </span>
            <MotionChevron
              size={14}
              strokeWidth={2.5}
              className="mr-1 shrink-0 text-slate-500"
              animate={{ rotate: isOpen ? 90 : 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          </>
        ) : (
          <>
            <MotionChevron
              size={11}
              strokeWidth={2.5}
              className="shrink-0 text-slate-500"
              animate={{ rotate: isOpen ? 90 : 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
            <span className="text-sm text-slate-400 transition-colors duration-150 group-hover:text-slate-200">
              {label}
            </span>
          </>
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            style={{ overflow: "hidden" }}
          >
            <div className="flex flex-col pl-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Sidebar001Section ────────────────────────────────────────────────────────

export function Sidebar001Section({
  label,
  children,
  className,
}: {
  label?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const collapsed = useContext(CollapseContext);
  return (
    <div className={cn("flex flex-col", collapsed && "gap-1", className)}>
      {label && !collapsed && <Sidebar001Separator>{label}</Sidebar001Separator>}
      {children}
    </div>
  );
}

// ─── Sidebar001Content ────────────────────────────────────────────────────────

export function Sidebar001Content({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const containerRef = useContext(HoverContext).containerRef;

  return (
    <div
      className={cn("no-scrollbar flex-1 overflow-y-auto px-2 py-3", className)}
      data-scroll-viewport
    >
      <div ref={containerRef} className="relative px-1">
        <HoverHighlight />
        {children}
      </div>
    </div>
  );
}

// ─── Sidebar001 (with resize) ─────────────────────────────────────────────────

export interface Sidebar001Props {
  children: React.ReactNode;
  className?: string;
  defaultEffectsEnabled?: boolean;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  collapsed?: boolean;
  collapsedWidth?: number;
}

export function Sidebar001({
  children,
  className,
  defaultEffectsEnabled = true,
  defaultWidth = 244,
  minWidth = 210,
  maxWidth = 340,
  collapsed = false,
  collapsedWidth = 72,
}: Sidebar001Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(defaultWidth);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startW = useRef(0);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (collapsed) return;
      e.preventDefault();
      dragging.current = true;
      startX.current = e.clientX;
      startW.current = width;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [width, collapsed]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current || collapsed) return;
      const next = Math.min(
        maxWidth,
        Math.max(minWidth, startW.current + e.clientX - startX.current)
      );
      setWidth(next);
    },
    [minWidth, maxWidth, collapsed]
  );

  const onPointerUp = useCallback(() => {
    dragging.current = false;
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <EffectsProvider defaultEnabled={defaultEffectsEnabled}>
        <CollapseContext.Provider value={collapsed}>
          <HoverProvider containerRef={containerRef}>
            <aside
              data-collapsed={collapsed ? "true" : "false"}
              className={cn(
                "relative flex h-full shrink-0 flex-col transition-[width] duration-[240ms] ease-[var(--sq-ease-smooth)]",
                className
              )}
              style={{ width: collapsed ? collapsedWidth : width }}
            >
              {children}

              {/* Resize handle (disabled while collapsed) */}
              {!collapsed && (
                <div
                  className="group/handle absolute right-0 top-0 z-20 h-full w-1.5 cursor-col-resize"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                >
                  <div className="absolute right-0 top-0 h-full w-px bg-transparent transition-colors duration-150 group-hover/handle:bg-emerald-400/50" />
                </div>
              )}
            </aside>
          </HoverProvider>
        </CollapseContext.Provider>
      </EffectsProvider>
    </MotionConfig>
  );
}

// ─── Sidebar001Header ─────────────────────────────────────────────────────────

export function Sidebar001Header({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("shrink-0 border-b border-white/10 px-4", className)}>
      {children}
    </div>
  );
}

// ─── Sidebar001Footer ─────────────────────────────────────────────────────────

export function Sidebar001Footer({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("shrink-0 border-t border-white/10 px-3 py-2", className)}>
      {children}
    </div>
  );
}
