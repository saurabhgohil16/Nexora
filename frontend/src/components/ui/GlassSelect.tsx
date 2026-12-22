import { Check, ChevronDown } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/utils/cn";

export interface GlassSelectOption {
  value: string;
  label: string;
}

interface GlassSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: GlassSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  openUp: boolean;
}

/**
 * Rounded frosted-glass dropdown rendered via Portal so parent cards with
 * `overflow-hidden` or scrolling containers can never clip the menu.
 * Automatically flips upward when near the bottom of the viewport.
 */
export function GlassSelect({
  value,
  onChange,
  options,
  placeholder = "Select an option...",
  ariaLabel,
  id,
  disabled = false,
  className,
  triggerClassName,
}: GlassSelectProps) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const [pos, setPos] = useState<MenuPosition | null>(null);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((opt) => opt.value === value)
    )
  );

  useEffect(() => {
    if (open) {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setRendered(true);
      return;
    }
    if (!rendered) return;
    closeTimerRef.current = window.setTimeout(() => {
      setRendered(false);
      closeTimerRef.current = null;
    }, 140);
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open, rendered]);

  const selected = options.find((opt) => opt.value === value);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(options.length * 38 + 16, 256);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

    setPos(
      openUp
        ? {
            bottom: window.innerHeight - rect.top + 8,
            left: rect.left,
            width: rect.width,
            openUp,
          }
        : {
            top: rect.bottom + 8,
            left: rect.left,
            width: rect.width,
            openUp,
          }
    );
  }, [options.length]);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    }
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onScrollOrResize = () => updatePosition();

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open, options, value, updatePosition]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const target = options[activeIndex];
      if (target) handleSelect(target.value);
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    }
  };

  return (
    <div className={cn("relative w-full", className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((p) => !p)}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-[12px] border border-white/15 bg-white/[0.05] px-3.5 text-left text-sm leading-[1.4] text-white transition-[border-color,background-color,box-shadow] duration-150 hover:border-white/25 hover:bg-white/[0.08] focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-50",
          open && "border-emerald-400/60 bg-white/[0.08] ring-2 ring-emerald-400/20",
          triggerClassName
        )}
      >
        <span className={cn("truncate", !selected && "text-slate-400")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ease-[var(--ease-enter)]",
            open && "rotate-180 text-emerald-300"
          )}
        />
      </button>

      {rendered &&
        pos &&
        createPortal(
          <ul
            ref={menuRef}
            id={listboxId}
            role="listbox"
            data-state={open ? "open" : "closed"}
            data-open-up={pos.openUp ? "true" : "false"}
            style={{
              position: "fixed",
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              transformOrigin: pos.openUp ? "bottom center" : "top center",
              zIndex: 9999,
            }}
            className="nexora-select-menu no-scrollbar max-h-64 overflow-y-auto rounded-[18px] p-1.5"
          >
            {options.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-400">No options</li>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    style={{ animationDelay: `${Math.min(idx, 10) * 20}ms` }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(opt.value);
                    }}
                    className={cn(
                      "nexora-select-item flex cursor-pointer items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-sm leading-[1.35] transition-colors duration-150",
                      isSelected
                        ? "bg-[#10B981]/20 font-semibold text-emerald-200"
                        : isActive
                          ? "bg-white/[0.09] text-white"
                          : "text-slate-200 hover:bg-white/[0.08] hover:text-white"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                      />
                    )}
                  </li>
                );
              })
            )}
          </ul>,
          document.body
        )}
    </div>
  );
}
