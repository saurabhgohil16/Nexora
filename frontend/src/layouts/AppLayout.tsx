import { Activity } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { BrandLogo } from "@/components/ui/BrandLogo";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="nexora-wallpaper min-h-screen text-slate-100">
      <AuroraBackground opacity={0.28} />
      <MagneticDotGrid />
      <header className="nexora-glass-thick sticky top-0 z-20 border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-6">
          <BrandLogo to="/" size="md" />

          <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 md:flex">
            <span className="rounded-full bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#042F1E]">
              Platform Status
            </span>
            <Link
              to="/app"
              className="rounded-full px-4 py-1.5 text-xs font-medium text-slate-300 hover:text-emerald-400"
            >
              Workspace
            </Link>
            <Link
              to="/docs"
              className="rounded-full px-4 py-1.5 text-xs font-medium text-slate-300 hover:text-emerald-400"
            >
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Activity className="h-4 w-4 text-emerald-400" />
            <span>System Telemetry</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-6 py-8">{children}</main>
    </div>
  );
}
