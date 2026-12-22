import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";

import { authService } from "@/services/authService";
import { cn } from "@/utils/cn";

export type AuthMode = "sign-in" | "sign-up";
type CardView = AuthMode | "forgot";

export interface AuthValues {
  name?: string;
  email: string;
  password: string;
}

export interface AuthCardProps {
  brand?: ReactNode;
  defaultMode?: AuthMode;
  /** Return a string to display it as an error message. */
  onSubmit?: (
    mode: AuthMode,
    values: AuthValues
  ) => Promise<string | void> | string | void;
  /** Only renders Passkey / Magic link buttons when provided. */
  onProvider?: (provider: "passkey" | "email-link") => void;
  /** Kept for API compatibility; Forgot Password now runs inline inside the card. */
  forgotPasswordTo?: string;
  /** Optional callback fired when the user toggles between sign-in and sign-up. */
  onModeChange?: (mode: AuthMode) => void;
  className?: string;
}

const RESET_COOLDOWN_SECONDS = 60;

/**
 * Animated Sign In / Sign Up / Forgot Password card rendered inside
 * NEXORA's Expandable Screen overlay on the landing page.
 */
export function AuthCard({
  brand = "NEXORA",
  defaultMode = "sign-in",
  onSubmit,
  onProvider,
  onModeChange,
  className,
}: AuthCardProps) {
  const [view, setView] = useState<CardView>(defaultMode);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const id = useId();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const mode: AuthMode = view === "sign-up" ? "sign-up" : "sign-in";
      const res = await onSubmit?.(mode, {
        name: ((f.get("name") as string) || "").trim() || undefined,
        email: ((f.get("email") as string) || "").trim(),
        password: (f.get("password") as string) || "",
      });
      if (typeof res === "string") setError(res);
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await authService.forgotPassword(resetEmail.trim());
      setResetMessage(res.message);
      setCooldown(RESET_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      const response = (
        err as { response?: { status?: number; data?: { detail?: string } } }
      )?.response;
      if (!response) {
        setError("Network error. Please check your connection and try again.");
      } else if (response.status === 429) {
        setError("Too many requests. Please wait a few minutes and try again.");
      } else {
        setError(
          response.data?.detail ||
            "Unable to process your password reset request right now."
        );
      }
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: CardView) {
    setView(next);
    setError(null);
    if (next !== "forgot") {
      onModeChange?.(next);
    }
  }

  const field =
    "h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-sm text-white placeholder:text-slate-400 outline-none transition-[border-color,background-color,box-shadow] focus:border-emerald-400/60 focus:bg-white/[0.08] focus:ring-4 focus:ring-emerald-400/15 disabled:opacity-40";

  return (
    <div
      className={cn(
        "nexora-glass-thick w-full max-w-sm rounded-3xl p-7 text-slate-100 shadow-2xl",
        className
      )}
    >
      <div className="text-center">
        <div className="flex items-center justify-center">{brand}</div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
          {view === "forgot"
            ? "Reset your password"
            : view === "sign-in"
              ? "Welcome back"
              : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {view === "forgot"
            ? "Enter your email and we'll send a single-use reset link."
            : view === "sign-in"
              ? "Sign in to continue to your workspace."
              : "Start with a personal NEXORA workspace in seconds."}
        </p>
      </div>

      {view === "forgot" ? (
        <div className="mt-6 space-y-4">
          {error && (
            <p
              key={error}
              role="alert"
              className="nexora-error-shake rounded-xl border border-rose-500/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200"
            >
              {error}
            </p>
          )}

          {resetMessage ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-3.5 text-xs text-emerald-200">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold text-emerald-100">
                      Check your inbox
                    </p>
                    <p className="mt-1 leading-relaxed text-emerald-200/85">
                      {resetMessage}
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={() => setResetMessage(null)}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] text-xs font-medium text-slate-200 transition hover:bg-white/[0.1] disabled:opacity-50"
              >
                <Mail className="h-3.5 w-3.5" />
                {cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : "Send another reset link"}
              </button>
            </div>
          ) : (
            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <div>
                <label className="sr-only" htmlFor={`${id}-reset-email`}>
                  Registered email
                </label>
                <input
                  id={`${id}-reset-email`}
                  type="email"
                  autoComplete="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@company.com"
                  className={field}
                />
              </div>

              <button
                type="submit"
                disabled={busy || cooldown > 0}
                className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] text-sm font-semibold text-[#032218] transition-[background-color,opacity,transform] hover:bg-[#34D399] disabled:opacity-70"
              >
                {busy && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {cooldown > 0 ? `Please wait ${cooldown}s` : "Send reset link"}
                {!busy && cooldown <= 0 && (
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                )}
              </button>
            </form>
          )}

          <p className="pt-1 text-center text-sm text-slate-400">
            <button
              type="button"
              onClick={() => switchMode("sign-in")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </button>
          </p>
        </div>
      ) : (
        <>
          {onProvider && (
            <>
              <div className="mt-6 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onProvider("passkey")}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Passkey
                </button>
                <button
                  type="button"
                  onClick={() => onProvider("email-link")}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Magic link
                </button>
              </div>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-white/10" />
                or with email
                <span className="h-px flex-1 bg-white/10" />
              </div>
            </>
          )}

          <form
            onSubmit={handleSubmit}
            className={cn("space-y-3", !onProvider && "mt-6")}
          >
            {/* Smooth CSS grid-row expansion for Full Name on Sign Up */}
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                view === "sign-up"
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="overflow-hidden">
                <label className="sr-only" htmlFor={`${id}-name`}>
                  Full name
                </label>
                <input
                  id={`${id}-name`}
                  name="name"
                  autoComplete="name"
                  placeholder="Full name"
                  required={view === "sign-up"}
                  disabled={view !== "sign-up"}
                  className={cn(field, view === "sign-up" && "mb-0")}
                />
              </div>
            </div>

            <div>
              <label className="sr-only" htmlFor={`${id}-email`}>
                Email
              </label>
              <input
                id={`${id}-email`}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                required
                className={field}
              />
            </div>

            <div>
              <label className="sr-only" htmlFor={`${id}-password`}>
                Password
              </label>
              <div className="relative">
                <input
                  id={`${id}-password`}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    view === "sign-in" ? "current-password" : "new-password"
                  }
                  placeholder={
                    view === "sign-in"
                      ? "Password"
                      : "Password (8+ characters)"
                  }
                  minLength={view === "sign-up" ? 8 : 1}
                  required
                  className={cn(field, "pr-11")}
                />
                <motion.button
                  type="button"
                  data-motion-managed="true"
                  data-no-ripple="true"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  title={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scaleX: 1.1, scaleY: 0.86 }}
                  transition={{ type: "spring", stiffness: 520, damping: 22 }}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-emerald-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {showPassword ? (
                      <motion.span
                        key="eye-off"
                        initial={{ opacity: 0, scale: 0.65, rotate: -20 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, scale: 0.65, rotate: 20 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="inline-flex"
                      >
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="eye"
                        initial={{ opacity: 0, scale: 0.65, rotate: 20 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, scale: 0.65, rotate: -20 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="inline-flex"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>
              {view === "sign-in" && (
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-medium text-emerald-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>

            {error && (
              <p
                key={error}
                role="alert"
                className="nexora-error-shake rounded-xl border border-rose-500/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="group mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] text-sm font-semibold text-[#032218] transition-[background-color,opacity,transform] hover:bg-[#34D399] disabled:opacity-70"
            >
              {busy && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {view === "sign-in" ? "Sign in" : "Create account"}
              {!busy && (
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-400">
            {view === "sign-in" ? "New here?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => switchMode(view === "sign-in" ? "sign-up" : "sign-in")}
              className="font-medium text-emerald-400 underline-offset-4 hover:underline"
            >
              {view === "sign-in" ? "Create an account" : "Sign in"}
            </button>
          </p>
          {view === "sign-up" && (
            <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">
              By creating an account, you agree to our{" "}
              <a href="/terms" className="text-slate-300 underline hover:text-emerald-400">
                Terms
              </a>{" "}
              and{" "}
              <a href="/privacy" className="text-slate-300 underline hover:text-emerald-400">
                Privacy Policy
              </a>
              .
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default AuthCard;
