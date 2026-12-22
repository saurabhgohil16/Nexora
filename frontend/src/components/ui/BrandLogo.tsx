import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";

export interface BrandLogoProps {
  /** Destination route when clicking the logo. Pass null to render non-clickable. */
  to?: string | null;
  /** Optional click handler (e.g. closing a mobile drawer). */
  onClick?: () => void;
  /** Optional badge rendered after the wordmark (e.g. "Cloud"). */
  badge?: string;
  /** Size preset: "sm" (footer/drawer), "md" (navbar), "lg" (auth cards). */
  size?: "sm" | "md" | "lg";
  /** Hide wordmark text and show only the N monogram mark (e.g. collapsed sidebar). */
  hideWordmark?: boolean;
  /** Accessible title / tooltip. */
  title?: string;
  className?: string;
}

const MARK_HEIGHT_CLASSES = {
  sm: "h-6",
  md: "h-7 sm:h-8",
  lg: "h-9",
};

const WORDMARK_HEIGHT_CLASSES = {
  sm: "h-[11px]",
  md: "h-[12px] sm:h-[13.5px]",
  lg: "h-[15px]",
};

/**
 * Official NEXORA brand logo pairing the trimmed transparent emerald N
 * monogram PNG with the official transparent geometric wordmark PNG.
 */
export function BrandLogo({
  to = "/",
  onClick,
  badge,
  size = "md",
  hideWordmark = false,
  title = "NEXORA",
  className,
}: BrandLogoProps) {
  const effectiveSize = badge ? "sm" : size;

  const inner = (
    <>
      <img
        src="/media/nexora-logo.png"
        alt="NEXORA logo"
        className={cn(
          "block w-auto shrink-0 object-contain transition-opacity duration-200 group-hover/brand:opacity-90",
          MARK_HEIGHT_CLASSES[effectiveSize]
        )}
      />
      {!hideWordmark && (
        <img
          src="/media/nexora-wordmark.png"
          alt="NEXORA"
          className={cn(
            "block w-auto shrink-0 object-contain transition-opacity duration-200 group-hover/brand:opacity-90",
            WORDMARK_HEIGHT_CLASSES[effectiveSize]
          )}
        />
      )}
      {!hideWordmark && badge && (
        <span className="shrink-0 rounded-md border border-emerald-400/25 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
          {badge}
        </span>
      )}
    </>
  );

  const sharedClasses = cn(
    "group/brand inline-flex min-w-0 shrink-0 items-center self-center leading-none whitespace-nowrap rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50",
    effectiveSize === "sm" ? "gap-2" : "gap-2.5",
    className
  );

  if (to === null) {
    return (
      <div className={sharedClasses} title={title}>
        {inner}
      </div>
    );
  }

  return (
    <Link to={to} onClick={onClick} title={title} className={sharedClasses}>
      {inner}
    </Link>
  );
}

export default BrandLogo;
