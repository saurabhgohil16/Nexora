import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "@/utils/cn";

export type MenuEntry =
  | {
      type: "item";
      id: string;
      label: string;
      icon?: LucideIcon;
      shortcut?: string;
      destructive?: boolean;
      disabled?: boolean;
    }
  | { type: "checkbox"; id: string; label: string; checked: boolean }
  | {
      type: "radio";
      id: string;
      label: string;
      group: string;
      checked: boolean;
    }
  | { type: "label"; label: string }
  | { type: "separator" };

export interface CommandActionMenuProps {
  /** Text or node shown in the trigger button. */
  trigger?: ReactNode;
  entries?: MenuEntry[];
  /** Fired when an action item is chosen. */
  onAction?: (id: string) => void;
  /** Fired when a checkbox or radio item changes. */
  onEntriesChange?: (entries: MenuEntry[]) => void;
  align?: "start" | "end";
  /** Start with the menu open (without moving focus), e.g. for previews. */
  defaultOpen?: boolean;
  className?: string;
  triggerClassName?: string;
}

const DEFAULT_ENTRIES: MenuEntry[] = [
  { type: "label", label: "My account" },
  { type: "item", id: "profile", label: "Profile", shortcut: "⇧⌘P" },
  { type: "item", id: "billing", label: "Billing", shortcut: "⌘B" },
  { type: "item", id: "settings", label: "Settings", shortcut: "⌘," },
  { type: "separator" },
  { type: "checkbox", id: "status-bar", label: "Show status bar", checked: true },
  { type: "checkbox", id: "activity", label: "Show activity", checked: false },
  { type: "separator" },
  {
    type: "item",
    id: "logout",
    label: "Log out",
    shortcut: "⇧⌘Q",
    destructive: true,
  },
];

type Focusable = Exclude<MenuEntry, { type: "label" } | { type: "separator" }>;
const isFocusable = (e: MenuEntry): e is Focusable =>
  e.type === "item" ? !e.disabled : e.type === "checkbox" || e.type === "radio";

/**
 * Dropdown action menu with labels, separators, shortcuts, checkbox, and radio
 * items. Full keyboard navigation (arrows, Home/End, type-ahead, Enter/Space,
 * Escape) and crisp 140ms ease-out scale+fade animation via pure CSS.
 */
export function CommandActionMenu({
  trigger = "Options",
  entries: entriesProp = DEFAULT_ENTRIES,
  onAction,
  onEntriesChange,
  align = "start",
  defaultOpen = false,
  className,
  triggerClassName,
}: CommandActionMenuProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [rendered, setRendered] = useState(defaultOpen);
  const [grabFocus, setGrabFocus] = useState(false);
  const [entries, setEntries] = useState(entriesProp);
  const [active, setActive] = useState(-1);
  const [last, setLast] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const typed = useRef({ text: "", at: 0 });
  const closeTimer = useRef<number | null>(null);
  const menuId = useId();
  const triggerId = useId();

  useEffect(() => {
    setEntries(entriesProp);
  }, [entriesProp]);

  useEffect(() => {
    if (open) {
      if (closeTimer.current) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      setRendered(true);
      return;
    }
    if (!rendered) return;
    closeTimer.current = window.setTimeout(() => {
      setRendered(false);
      closeTimer.current = null;
    }, 140);
    return () => {
      if (closeTimer.current) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    };
  }, [open, rendered]);

  const focusables = entries
    .map((e, i) => (isFocusable(e) ? i : -1))
    .filter((i) => i >= 0);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setActive(-1);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const openAt = (where: "first" | "last") => {
    setOpen(true);
    setRendered(true);
    setGrabFocus(true);
    setActive(
      where === "first" ? focusables[0] : focusables[focusables.length - 1]
    );
  };

  useEffect(() => {
    if (!open || !grabFocus) return;
    if (active >= 0) itemRefs.current[active]?.focus();
    else menuRef.current?.focus();
  }, [open, active, grabFocus]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) {
        close(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  const choose = (index: number) => {
    const e = entries[index];
    if (!e || !isFocusable(e)) return;
    if (e.type === "item") {
      setLast(e.label);
      onAction?.(e.id);
      close();
      return;
    }
    const next = entries.map((x) => {
      if (e.type === "checkbox" && x.type === "checkbox" && x.id === e.id) {
        return { ...x, checked: !x.checked };
      }
      if (e.type === "radio" && x.type === "radio" && x.group === e.group) {
        return { ...x, checked: x.id === e.id };
      }
      return x;
    });
    setEntries(next);
    onEntriesChange?.(next);
  };

  const move = (dir: 1 | -1) => {
    if (focusables.length === 0) return;
    const pos = focusables.indexOf(active);
    const next =
      pos < 0
        ? dir === 1
          ? 0
          : focusables.length - 1
        : (pos + dir + focusables.length) % focusables.length;
    setActive(focusables[next]);
  };

  const onMenuKey = (e: KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Home":
        e.preventDefault();
        setActive(focusables[0]);
        break;
      case "End":
        e.preventDefault();
        setActive(focusables[focusables.length - 1]);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (active >= 0) choose(active);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const now = e.timeStamp;
          const t = typed.current;
          t.text =
            now - t.at > 600
              ? e.key.toLowerCase()
              : t.text + e.key.toLowerCase();
          t.at = now;
          const hit = focusables.find((i) =>
            (entries[i] as Focusable).label.toLowerCase().startsWith(t.text)
          );
          if (hit !== undefined) setActive(hit);
        }
    }
  };

  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openAt("first");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openAt("last");
    }
  };

  return (
    <div className={cn("relative inline-block text-left", className)}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close() : openAt("first"))}
        onKeyDown={onTriggerKey}
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-slate-100 outline-none transition-colors duration-150 hover:bg-white/[0.1] hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c1216]",
          triggerClassName
        )}
      >
        {trigger}
        <ChevronDown
          className={cn(
            "h-4 w-4 text-slate-400 transition-transform duration-150 ease-out",
            open && "rotate-180 text-emerald-300"
          )}
          aria-hidden="true"
        />
      </button>

      {rendered && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          data-state={open ? "open" : "closed"}
          aria-labelledby={triggerId}
          tabIndex={-1}
          onKeyDown={onMenuKey}
          className={cn(
            "nexora-command-menu absolute top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-[18px] p-1.5 text-slate-100 outline-none",
            align === "end"
              ? "right-0 origin-top-right"
              : "left-0 origin-top-left"
          )}
        >
          {entries.map((e, i) => {
            if (e.type === "separator") {
              return (
                <div
                  key={`sep-${i}`}
                  role="separator"
                  className="-mx-1 my-1 h-px bg-white/10"
                />
              );
            }
            if (e.type === "label") {
              return (
                <div
                  key={`label-${i}`}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-400"
                >
                  {e.label}
                </div>
              );
            }
            const disabled = e.type === "item" && e.disabled;
            const Icon = e.type === "item" ? e.icon : undefined;
            const role =
              e.type === "item"
                ? "menuitem"
                : e.type === "checkbox"
                  ? "menuitemcheckbox"
                  : "menuitemradio";

            return (
              <div
                key={e.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role={role}
                tabIndex={active === i ? 0 : -1}
                aria-disabled={disabled || undefined}
                aria-checked={e.type === "item" ? undefined : e.checked}
                onClick={() => !disabled && choose(i)}
                onPointerMove={() => {
                  if (disabled || active === i) return;
                  setGrabFocus(true);
                  setActive(i);
                }}
                className={cn(
                  "relative flex cursor-default select-none items-center gap-2 rounded-[12px] px-2.5 py-2 text-sm outline-none transition-colors duration-100",
                  e.type !== "item" && "pl-8",
                  active === i && "bg-white/[0.09] text-white",
                  e.type === "item" && e.destructive && "text-rose-300",
                  e.type === "item" &&
                    e.destructive &&
                    active === i &&
                    "bg-rose-500/15 text-rose-200",
                  disabled && "pointer-events-none opacity-45"
                )}
              >
                {e.type !== "item" && (
                  <span
                    className="absolute left-2.5 flex h-4 w-4 items-center justify-center text-emerald-300"
                    aria-hidden="true"
                  >
                    {e.checked &&
                      (e.type === "checkbox" ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-current" />
                      ))}
                  </span>
                )}
                {Icon && (
                  <Icon
                    className="h-4 w-4 shrink-0 opacity-75"
                    aria-hidden="true"
                  />
                )}
                <span className="flex-1 truncate">{e.label}</span>
                {e.type === "item" && e.shortcut && (
                  <kbd className="ml-auto font-sans text-xs tracking-widest text-slate-400">
                    {e.shortcut}
                  </kbd>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {last ? `${last} selected` : ""}
      </p>
    </div>
  );
}

export default CommandActionMenu;
