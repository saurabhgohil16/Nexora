// Adapted from Hyperiux Vault (https://vault.hyperiux.com) for NEXORA's React Router + Tailwind v4 stack

import { ArrowRight } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";

const ANIMATION_DURATION_MS = 450;

export interface ArrowFillButtonProps {
  btnText: string;
  to?: string;
  href?: string;
  className?: string;
  bgColor?: string;
  textColor?: string;
  fillBgColor?: string;
  fillTextColor?: string;
  arrowColor?: string;
  hoverArrowColor?: string;
  onClick?: () => void;
}

export function ArrowFillButton({
  btnText,
  to,
  href = "#",
  className = "",
  bgColor = "#10B981",
  textColor = "#032218",
  fillBgColor = "#032218",
  fillTextColor = "#34D399",
  arrowColor,
  hoverArrowColor,
  onClick,
}: ArrowFillButtonProps) {
  const [isReady, setIsReady] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const releaseTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    return () => {
      if (releaseTimeoutRef.current) {
        window.clearTimeout(releaseTimeoutRef.current);
      }
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse") return;
    if (releaseTimeoutRef.current) {
      window.clearTimeout(releaseTimeoutRef.current);
      releaseTimeoutRef.current = null;
    }
    setIsPressed(true);
  };

  const handlePointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse") return;
    if (releaseTimeoutRef.current) {
      window.clearTimeout(releaseTimeoutRef.current);
    }
    releaseTimeoutRef.current = window.setTimeout(() => {
      setIsPressed(false);
      releaseTimeoutRef.current = null;
    }, ANIMATION_DURATION_MS);
  };

  const sharedClassName = cn(
    "group relative inline-flex h-11 w-fit min-w-fit cursor-pointer items-center justify-center overflow-hidden rounded-full border border-(--btn-bg) bg-(--btn-bg) pl-5 pr-[48px] text-sm font-semibold leading-none whitespace-nowrap text-(--btn-text) [--icon-circle:34px] [--icon-right:4px] [--circle-inset-y:calc((100%-var(--icon-circle))/2)] focus:outline-none focus:ring-2 focus:ring-emerald-400/50",
    className
  );

  const sharedStyle = {
    "--btn-bg": bgColor,
    "--btn-text": textColor,
    "--btn-fill-bg": fillBgColor,
    "--btn-fill-text": fillTextColor,
    "--btn-arrow": arrowColor || fillTextColor,
    "--btn-arrow-hover": hoverArrowColor || fillTextColor,
    visibility: isReady ? "visible" : "hidden",
  } as CSSProperties & Record<string, string | number>;

  const content = (
    <>
      <span className="relative z-10 pb-px">{btnText}</span>

      {/* Expanding circle background fill */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute z-20 rounded-full bg-(--btn-fill-bg) inset-[var(--circle-inset-y)_var(--icon-right)_var(--circle-inset-y)_calc(100%-var(--icon-right)-var(--icon-circle))]",
          isReady &&
            "transition-all duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:inset-0 group-data-[pressed=true]:inset-0"
        )}
      />

      {/* Clipped inverted text layer revealed as fill expands */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-20 flex items-center pl-5 pr-[48px] text-(--btn-fill-text) [clip-path:inset(var(--circle-inset-y)_var(--icon-right)_var(--circle-inset-y)_calc(100%-var(--icon-right)-var(--icon-circle)))]",
          isReady &&
            "transition-all duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:[clip-path:inset(0_0_0_0)] group-data-[pressed=true]:[clip-path:inset(0_0_0_0)]"
        )}
      >
        <span className="relative z-10 pb-px whitespace-nowrap">{btnText}</span>
      </div>

      {/* Circular icon badge with dual sliding arrows */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[var(--icon-right)] top-1/2 z-30 inline-flex h-[var(--icon-circle)] w-[var(--icon-circle)] shrink-0 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-(--btn-fill-bg) text-(--btn-arrow) group-hover:text-(--btn-arrow-hover) group-data-[pressed=true]:text-(--btn-arrow-hover)"
      >
        <ArrowRight
          className={cn(
            "absolute left-1/2 top-1/2 h-4 w-4 -translate-y-1/2 translate-x-[-170%] origin-center scale-0 text-current",
            isReady &&
              "transition-transform duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:-translate-x-1/2 group-hover:scale-100 group-data-[pressed=true]:-translate-x-1/2 group-data-[pressed=true]:scale-100"
          )}
          strokeWidth={2}
        />
        <ArrowRight
          className={cn(
            "absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 origin-center text-current",
            isReady &&
              "transition-transform duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:translate-x-[70%] group-hover:scale-0 group-data-[pressed=true]:translate-x-[70%] group-data-[pressed=true]:scale-0"
          )}
          strokeWidth={2}
        />
      </span>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        onClick={onClick}
        data-pressed={isPressed ? "true" : "false"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={sharedClassName}
        style={sharedStyle}
      >
        {content}
      </Link>
    );
  }

  return (
    <a
      href={href}
      onClick={onClick}
      data-pressed={isPressed ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className={sharedClassName}
      style={sharedStyle}
    >
      {content}
    </a>
  );
}

export default ArrowFillButton;
