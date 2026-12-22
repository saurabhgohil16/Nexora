import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { z } from "zod";

import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Field, Input } from "@/components/ui/Field";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { authService } from "@/services/authService";
import { cn } from "@/utils/cn";

const resetSchema = z
  .object({
    new_password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be 128 characters or fewer"),
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type ResetValues = z.infer<typeof resetSchema>;

type TokenState = "checking" | "valid" | "missing" | "invalid" | "expired" | "used" | "network_error";

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score, label: "Weak", color: "bg-rose-500" };
  if (score <= 3) return { score, label: "Fair", color: "bg-amber-400" };
  return { score, label: "Strong", color: "bg-emerald-400" };
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") || "").trim();

  const [tokenState, setTokenState] = useState<TokenState>(token ? "checking" : "missing");
  const [tokenMessage, setTokenMessage] = useState<string>("");
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
  });

  const newPasswordValue = watch("new_password") || "";
  const strength = useMemo(() => getPasswordStrength(newPasswordValue), [newPasswordValue]);

  useEffect(() => {
    if (!token) {
      setTokenState("missing");
      setTokenMessage("No password reset token was found in this URL.");
      return;
    }

    let cancelled = false;
    setTokenState("checking");
    authService
      .verifyResetToken(token)
      .then((res) => {
        if (cancelled) return;
        if (res.valid) {
          setTokenState("valid");
          setTokenMessage("");
        } else if (res.status === "expired") {
          setTokenState("expired");
          setTokenMessage(res.message);
        } else if (res.status === "used") {
          setTokenState("used");
          setTokenMessage(res.message);
        } else {
          setTokenState("invalid");
          setTokenMessage(res.message);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const response = (err as { response?: { status?: number; data?: { detail?: string } } })?.response;
        if (!response) {
          setTokenState("network_error");
          setTokenMessage("Unable to reach the server to verify your reset link.");
        } else if (response.status === 422) {
          setTokenState("invalid");
          setTokenMessage("This password reset link is malformed or invalid.");
        } else {
          setTokenState("invalid");
          setTokenMessage(response.data?.detail || "This password reset link is invalid or expired.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const onSubmit = async (values: ResetValues) => {
    setServerError(null);
    if (!token) {
      setServerError("Reset token is missing from the URL.");
      return;
    }
    try {
      const res = await authService.resetPassword(token, values.new_password);
      setDoneMessage(res.message);
    } catch (err: unknown) {
      const response = (err as { response?: { data?: { detail?: string } } })?.response;
      if (!response) {
        setServerError("Network error. Please check your connection and try again.");
      } else {
        setServerError(response.data?.detail || "Invalid or expired reset token");
      }
    }
  };

  const invalidTokenView =
    tokenState === "missing" ||
    tokenState === "invalid" ||
    tokenState === "expired" ||
    tokenState === "used" ||
    tokenState === "network_error";

  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#080B0A] px-4 py-12 text-slate-100">
      <AuroraBackground />
      <MagneticDotGrid />
      <div className="nexora-glass-thick relative z-10 w-full max-w-md rounded-[24px] p-8">
        <BrandLogo to="/" size="lg" />

        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-white">
          Set a new password
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Choose a strong password to secure your NEXORA account.
        </p>

        {serverError && (
          <div
            key={serverError}
            role="alert"
            className="nexora-error-shake mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {doneMessage ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-4 text-sm text-emerald-200">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <p>{doneMessage}</p>
              </div>
            </div>
            <Link
              to="/login"
              className="sq-btn inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-[#10B981] px-5 text-sm leading-[1.4] font-semibold text-[#032218] transition-colors hover:bg-[#34D399]"
            >
              Sign in with new password
            </Link>
          </div>
        ) : tokenState === "checking" ? (
          <div className="mt-8 flex items-center justify-center gap-2 py-6 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            Verifying your reset link...
          </div>
        ) : invalidTokenView ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <p className="font-medium text-amber-100">
                    {tokenState === "expired"
                      ? "Reset link expired"
                      : tokenState === "used"
                        ? "Reset link already used"
                        : tokenState === "network_error"
                          ? "Connection error"
                          : "Invalid reset link"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
                    {tokenMessage}
                  </p>
                </div>
              </div>
            </div>
            <Link
              to="/forgot-password"
              className="sq-btn inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-[#10B981] px-5 text-sm font-semibold text-[#032218] transition hover:bg-[#34D399]"
            >
              Request a new reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <Field
              id="reset-new-password"
              label="New password"
              error={errors.new_password?.message}
            >
              <div className="relative">
                <Input
                  id="reset-new-password"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="pr-10"
                  {...register("new_password")}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? "Hide password" : "Show password"}
                  className="sq-icon-btn absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-emerald-300"
                >
                  <motion.span
                    key={showNew ? "off" : "on"}
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.16 }}
                    className="grid place-items-center"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </motion.span>
                </button>
              </div>
            </Field>

            {newPasswordValue.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Password strength</span>
                  <span className="font-medium text-slate-200">{strength.label}</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className={cn(
                        "h-1.5 rounded-full transition-colors",
                        i <= strength.score ? strength.color : "bg-white/10"
                      )}
                    />
                  ))}
                </div>
              </div>
            )}

            <Field
              id="reset-confirm-password"
              label="Confirm new password"
              error={errors.confirm_password?.message}
            >
              <div className="relative">
                <Input
                  id="reset-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  className="pr-10"
                  {...register("confirm_password")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                  className="sq-icon-btn absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-emerald-300"
                >
                  <motion.span
                    key={showConfirm ? "off2" : "on2"}
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.16 }}
                    className="grid place-items-center"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </motion.span>
                </button>
              </div>
            </Field>

            <button
              type="submit"
              disabled={isSubmitting}
              className="sq-btn inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-[#10B981] px-5 text-sm leading-[1.4] font-semibold text-[#032218] transition-colors hover:bg-[#34D399] disabled:opacity-60"
            >
              {isSubmitting ? (
                <GlobalLoader
                  mode="inline"
                  size="sm"
                  color="#032218"
                  message="Updating password..."
                />
              ) : (
                "Update password"
              )}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
