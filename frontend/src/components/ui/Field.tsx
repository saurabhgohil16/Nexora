import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/utils/cn";

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Form field wrapper enforcing charles-design-tips #11:
 * visible label above every control, explicitly tied via htmlFor.
 */
export function Field({
  id,
  label,
  error,
  hint,
  action,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs leading-[1.4] font-medium text-slate-200"
        >
          {label}
        </label>
        {action}
      </div>
      {children}
      {hint && !error && (
        <p className="text-xs leading-[1.45] font-normal text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs leading-[1.45] font-normal text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Standardized text input matching charles-design-tips #2 and #13
 * (line-height 1.4, height = 2 × line-height, side padding 2× vertical padding).
 */
export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "sq-input h-10 w-full rounded-[10px] border border-white/15 bg-white/[0.055] px-4 py-2 text-sm leading-[1.4] font-normal text-white placeholder:text-slate-400 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
