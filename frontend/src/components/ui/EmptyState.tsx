import type { ReactNode } from "react";

import { cn } from "@/utils/cn";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Three-part empty state enforcing charles-design-tips #19:
 * plain title, one-line explanation, and a clear next-step action.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[22px] border border-white/10 bg-white/[0.025] px-6 py-12 text-center",
        className
      )}
    >
      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300">
          {icon}
        </div>
      )}
      <h3 className="text-base leading-[1.28] font-semibold text-white">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm leading-[1.45] font-normal text-slate-400">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
