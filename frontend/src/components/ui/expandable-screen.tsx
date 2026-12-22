"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/utils/cn";

export interface OriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ExpandableScreenContextValue {
  isExpanded: boolean;
  expand: () => void;
  collapse: () => void;
  layoutId: string;
  triggerRadius: string;
  contentRadius: string;
  animationDuration: number;
}

const ExpandableScreenContext =
  createContext<ExpandableScreenContextValue | null>(null);

export function useExpandableScreen() {
  const ctx = useContext(ExpandableScreenContext);
  if (!ctx) {
    throw new Error(
      "useExpandableScreen must be used within an ExpandableScreen"
    );
  }
  return ctx;
}

export interface ExpandableScreenProps {
  children: ReactNode;
  defaultExpanded?: boolean;
  /** Controlled open state. */
  expanded?: boolean;
  onExpandChange?: (expanded: boolean) => void;
  layoutId?: string;
  triggerRadius?: string;
  contentRadius?: string;
  animationDuration?: number;
  lockScroll?: boolean;
  /** Kept for backwards compatibility with callers passing originRect. */
  originRect?: OriginRect | null;
}

export function ExpandableScreen({
  children,
  defaultExpanded = false,
  expanded,
  onExpandChange,
  layoutId = "expandable-card",
  triggerRadius = "100px",
  contentRadius = "24px",
  animationDuration = 0.32,
  lockScroll = true,
}: ExpandableScreenProps) {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isControlled = expanded !== undefined;
  const isExpanded = isControlled ? expanded : internalExpanded;

  const expand = useCallback(() => {
    if (!isControlled) setInternalExpanded(true);
    onExpandChange?.(true);
  }, [isControlled, onExpandChange]);

  const collapse = useCallback(() => {
    if (!isControlled) setInternalExpanded(false);
    onExpandChange?.(false);
  }, [isControlled, onExpandChange]);

  useEffect(() => {
    if (!lockScroll || !isExpanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [lockScroll, isExpanded]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") collapse();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpanded, collapse]);

  const value = useMemo(
    () => ({
      isExpanded,
      expand,
      collapse,
      layoutId,
      triggerRadius,
      contentRadius,
      animationDuration,
    }),
    [
      isExpanded,
      expand,
      collapse,
      layoutId,
      triggerRadius,
      contentRadius,
      animationDuration,
    ]
  );

  return (
    <ExpandableScreenContext.Provider value={value}>
      {children}
    </ExpandableScreenContext.Provider>
  );
}

export interface ExpandableScreenTriggerProps {
  children: ReactNode;
  className?: string;
}

/**
 * Trigger element that shares `layoutId` with ExpandableScreenContent.
 * Automatically hides when expanded and smoothly morphs back when collapsed.
 */
export function ExpandableScreenTrigger({
  children,
  className,
}: ExpandableScreenTriggerProps) {
  const { isExpanded, expand, layoutId, triggerRadius, animationDuration } =
    useExpandableScreen();
  const reduce = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {!isExpanded && (
        <motion.div
          layoutId={reduce ? undefined : layoutId}
          layout
          style={{ borderRadius: triggerRadius }}
          transition={{
            duration: reduce ? 0 : animationDuration,
            ease: [0.32, 0.72, 0, 1],
          }}
          onClick={expand}
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              expand();
            }
          }}
          className={cn(
            "inline-flex cursor-pointer transform-gpu will-change-transform",
            className
          )}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface ExpandableScreenContentProps {
  children: ReactNode;
  className?: string;
  showCloseButton?: boolean;
  closeButtonClassName?: string;
  closeOnBackdropClick?: boolean;
}

/**
 * Full-screen overlay that morphs directly from ExpandableScreenTrigger via
 * Framer Motion's shared `layoutId`, styled with NEXORA's dark frosted glass.
 */
export function ExpandableScreenContent({
  children,
  className,
  showCloseButton = true,
  closeButtonClassName,
  closeOnBackdropClick = true,
}: ExpandableScreenContentProps) {
  const { isExpanded, collapse, layoutId, contentRadius, animationDuration } =
    useExpandableScreen();
  const reduce = useReducedMotion();

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence initial={false}>
      {isExpanded && (
        <motion.div
          key={`${layoutId}-backdrop`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.22 }}
          onMouseDown={(e) => {
            if (closeOnBackdropClick && e.target === e.currentTarget) {
              collapse();
            }
          }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 p-3 backdrop-blur-md sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            key={`${layoutId}-content`}
            layoutId={reduce ? undefined : layoutId}
            layout
            style={{
              borderRadius: contentRadius,
              backdropFilter: "blur(36px) saturate(175%)",
              WebkitBackdropFilter: "blur(36px) saturate(175%)",
            }}
            transition={{
              duration: reduce ? 0 : animationDuration,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn(
              "no-scrollbar relative flex max-h-[calc(100vh-1.5rem)] w-full max-w-[1100px] flex-col overflow-y-auto transform-gpu will-change-transform border border-emerald-300/25 bg-[radial-gradient(120%_85%_at_0%_0%,rgba(16,185,129,0.34),transparent_58%),radial-gradient(90%_70%_at_100%_100%,rgba(5,150,105,0.22),transparent_62%),linear-gradient(155deg,rgba(6,78,59,0.92)_0%,rgba(4,47,30,0.95)_55%,rgba(3,24,18,0.96)_100%)] text-slate-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_28px_80px_-16px_rgba(0,0,0,0.85)] sm:max-h-[calc(100vh-3rem)]",
              className
            )}
          >
            {showCloseButton && (
              <motion.button
                type="button"
                aria-label="Close"
                onClick={collapse}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{
                  duration: reduce ? 0 : 0.2,
                  delay: reduce ? 0 : animationDuration * 0.45,
                }}
                className={cn(
                  "sq-icon-btn absolute right-4 top-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.15] hover:text-white",
                  closeButtonClassName
                )}
              >
                <X className="h-5 w-5" />
              </motion.button>
            )}

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reduce ? 0 : 0.22,
                delay: reduce ? 0 : animationDuration * 0.4,
              }}
              className="w-full"
            >
              {children}
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export interface ExpandableScreenBackgroundProps {
  trigger?: ReactNode;
  content?: ReactNode;
  className?: string;
}

export function ExpandableScreenBackground({
  trigger,
  content,
  className,
}: ExpandableScreenBackgroundProps) {
  const { isExpanded } = useExpandableScreen();

  return (
    <div className={cn("pointer-events-none absolute inset-0", className)}>
      {isExpanded ? content : trigger}
    </div>
  );
}
