import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router-dom";

import { ScrollReveal } from "@/components/ui/ScrollReveal";

import { useAuth } from "@/context/AuthContext";

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="nexora-wallpaper flex min-h-screen items-center justify-center px-4 text-slate-100">
      <ScrollReveal variant="card" className="w-full max-w-md">
      <div className="nexora-glass-thick w-full rounded-[24px] p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
          <Compass className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-emerald-400">
          404 · Page not found
        </p>
        <h1 className="nx-h1 mt-2 text-2xl font-semibold text-white">
          We couldn&apos;t find that route
        </h1>
        <p className="mt-2 text-sm leading-[1.45] font-normal text-slate-400">
          The page you requested does not exist or may have been moved.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={isAuthenticated ? "/app" : "/"}
            className="inline-flex items-center gap-2 rounded-[10px] bg-[#10B981] px-5 py-2.5 text-sm leading-[1.4] font-semibold text-[#032218] transition-colors hover:bg-[#34D399]"
          >
            <ArrowLeft className="h-4 w-4" />
            {isAuthenticated ? "Back to dashboard" : "Back to home"}
          </Link>
          <Link
            to="/docs"
            className="rounded-[10px] border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm leading-[1.4] font-medium text-slate-200 transition-colors hover:border-emerald-400/40 hover:bg-white/[0.1]"
          >
            Documentation
          </Link>
        </div>
      </div>
      </ScrollReveal>
    </div>
  );
}
