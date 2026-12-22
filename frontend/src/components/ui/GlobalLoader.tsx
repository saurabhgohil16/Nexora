/*
From Uiverse.io by aryamitra06 - https://uiverse.io/aryamitra06/silent-lion-21
MIT License, Copyright (c) aryamitra06 (Aryamitra Chaudhuri)
*/
import type { CSSProperties } from "react";

import "@/components/ui/GlobalLoader.css";
import { cn } from "@/utils/cn";

export type GlobalLoaderMode = "inline" | "section" | "fullscreen";
export type GlobalLoaderSize = "sm" | "md" | "lg";

interface GlobalLoaderProps {
  mode?: GlobalLoaderMode;
  size?: GlobalLoaderSize;
  tone?: "default" | "inverse";
  color?: string;
  message?: string;
  label?: string;
  className?: string;
}

export function GlobalLoader({
  mode = "inline",
  size,
  tone = "default",
  color,
  message,
  label = "Loading",
  className,
}: GlobalLoaderProps) {
  const resolvedSize: GlobalLoaderSize =
    size ?? (mode === "inline" ? "sm" : mode === "fullscreen" ? "lg" : "md");

  const styleVars = color
    ? ({
        "--nexora-loader-peak": color,
        "--nexora-loader-rest": color,
      } as CSSProperties)
    : undefined;

  const bars = (
    <span
      role="status"
      aria-live="polite"
      aria-label={message || label}
      style={styleVars}
      className={cn(
        "nexora-loader",
        `nexora-loader--${resolvedSize}`,
        tone === "inverse" && "nexora-loader--inverse",
        mode === "inline" && className
      )}
    >
      <span className="nexora-loader__bar" />
      <span className="nexora-loader__bar" />
      <span className="nexora-loader__bar" />
    </span>
  );

  if (mode === "inline") {
    return (
      <span className={cn("inline-flex items-center gap-2", className)}>
        {bars}
        {message && <span className="text-xs font-medium">{message}</span>}
      </span>
    );
  }

  if (mode === "fullscreen") {
    return (
      <div
        className={cn(
          "fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#070B14]/90 backdrop-blur-sm",
          className
        )}
      >
        {bars}
        {message && (
          <p className="text-sm font-medium text-slate-300">{message}</p>
        )}
      </div>
    );
  }

  // section mode
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-10 text-center",
        className
      )}
    >
      {bars}
      {message && (
        <p className="text-xs font-medium text-slate-400">{message}</p>
      )}
    </div>
  );
}
