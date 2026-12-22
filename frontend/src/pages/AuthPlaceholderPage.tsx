import { ArrowLeft, Layers, Lock } from "lucide-react";
import { Link } from "react-router-dom";

interface AuthPlaceholderPageProps {
  mode: "login" | "register";
}

export function AuthPlaceholderPage({ mode }: AuthPlaceholderPageProps) {
  const isLogin = mode === "login";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white/[0.055] px-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white">
            <Layers className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">NEXORA</span>
        </div>

        <div className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Lock className="h-3.5 w-3.5" />
          <span>{isLogin ? "Sign In" : "Get Started"}</span>
        </div>

        <h1 className="mt-2 text-2xl font-bold text-white">
          {isLogin
            ? "Sign in to your NEXORA Workspace"
            : "Create your NEXORA Workspace"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          Authentication and workspace onboarding will be enabled in the next
          phase. You can inspect live platform readiness or return to the public
          landing page.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          <Link
            to="/status"
            className="inline-flex items-center justify-center rounded-lg bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0d645e]"
          >
            View System Health Status
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.08]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Landing Page
          </Link>
        </div>
      </div>
    </div>
  );
}
