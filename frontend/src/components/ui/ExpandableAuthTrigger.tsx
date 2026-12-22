import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import {
  AuthCard,
  type AuthMode,
  type AuthValues,
} from "@/components/ui/AuthCard";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  ExpandableScreen,
  ExpandableScreenContent,
  ExpandableScreenTrigger,
} from "@/components/ui/expandable-screen";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/utils/cn";
import { getHomeRouteForRole } from "@/utils/roleRouting";

export interface ExpandableAuthTriggerProps {
  layoutId: string;
  defaultMode?: AuthMode;
  triggerRadius?: string;
  children: ReactNode;
  className?: string;
  onBeforeOpen?: () => void;
}

/**
 * Wraps any CTA button (e.g. AntiMetalButton, ArrowFillButton, HoverBorderGradient)
 * in a shared-layoutId ExpandableScreen that morphs directly into NEXORA's
 * frosted-glass Sign-In / Sign-Up screen wired to `useAuth()`.
 */
export function ExpandableAuthTrigger({
  layoutId,
  defaultMode = "sign-up",
  triggerRadius = "9999px",
  children,
  className,
  onBeforeOpen,
}: ExpandableAuthTriggerProps) {
  const [expanded, setExpanded] = useState(false);
  const [launchingControlRoom, setLaunchingControlRoom] = useState(false);
  const reduce = useReducedMotion();
  const { isAuthenticated, user, login, register } = useAuth();
  const navigate = useNavigate();

  const isSignUp = defaultMode === "sign-up";
  const targetHome = getHomeRouteForRole(user?.system_role);
  const launchLabel =
    user?.system_role === "SUPER_ADMIN"
      ? "Entering Super Admin Console"
      : user?.system_role === "ADMIN"
        ? "Entering Workspace Admin"
        : "Entering Control Room";

  // Once authenticated, never open login/register — smoothly morph the button
  // into a full-screen edge-to-edge frosted glass canvas and navigate to the role home.
  if (isAuthenticated) {
    const launch = () => {
      onBeforeOpen?.();
      if (reduce) {
        navigate(targetHome);
        return;
      }
      setLaunchingControlRoom(true);
      window.setTimeout(() => {
        navigate(targetHome);
      }, 620);
    };

    return (
      <>
        <AnimatePresence initial={false}>
          {!launchingControlRoom && (
            <motion.div
              layoutId={reduce ? undefined : layoutId}
              layout
              style={{ borderRadius: triggerRadius }}
              transition={{
                duration: reduce ? 0 : 0.42,
                ease: [0.22, 1, 0.36, 1],
              }}
              onClickCapture={(e) => {
                e.preventDefault();
                launch();
              }}
              className={cn(
                "inline-flex cursor-pointer items-center transform-gpu will-change-transform",
                className
              )}
            >
              {children}
            </motion.div>
          )}
        </AnimatePresence>

        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {launchingControlRoom && (
                <motion.div
                  key={`${layoutId}-launch-fullscreen`}
                  layoutId={reduce ? undefined : layoutId}
                  layout
                  initial={{ borderRadius: triggerRadius }}
                  animate={{ borderRadius: "0px" }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.42,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{
                    backdropFilter: "blur(36px) saturate(180%)",
                    WebkitBackdropFilter: "blur(36px) saturate(180%)",
                  }}
                  className="fixed inset-0 z-[9999] flex h-screen w-screen flex-col items-center justify-center bg-[radial-gradient(85%_70%_at_50%_40%,rgba(52,211,153,0.42),transparent_62%),linear-gradient(150deg,#064e3b_0%,#047857_42%,#022c22_100%)] text-center text-white"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: 0.14,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex flex-col items-center gap-5 px-6"
                  >
                    <BrandLogo to={null} size="lg" />
                    <div className="inline-flex items-center gap-2 text-sm font-medium tracking-wide text-emerald-50/90">
                      <span>{launchLabel}</span>
                      <ArrowRight className="h-4 w-4" />
                    </div>
                    <div className="relative h-1 w-44 overflow-hidden rounded-full bg-white/15">
                      <motion.div
                        initial={{ x: "-100%" }}
                        animate={{ x: "0%" }}
                        transition={{
                          duration: 0.48,
                          delay: 0.12,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="h-full w-full rounded-full bg-gradient-to-r from-emerald-200 via-white to-emerald-200"
                      />
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body
          )}
      </>
    );
  }

  const handleSubmit = async (
    mode: AuthMode,
    values: AuthValues
  ): Promise<string | void> => {
    try {
      const authedUser =
        mode === "sign-in"
          ? await login({ email: values.email, password: values.password })
          : await register({
              full_name: values.name || values.email.split("@")[0],
              email: values.email,
              password: values.password,
            });
      setExpanded(false);
      navigate(getHomeRouteForRole(authedUser.system_role), { replace: true });
    } catch (err: unknown) {
      return (
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ||
        (mode === "sign-in"
          ? "Invalid email or password"
          : "Registration failed")
      );
    }
  };

  return (
    <ExpandableScreen
      layoutId={layoutId}
      expanded={expanded}
      onExpandChange={(next) => {
        if (next) onBeforeOpen?.();
        setExpanded(next);
      }}
      triggerRadius={triggerRadius}
      contentRadius="24px"
      animationDuration={0.34}
    >
      <ExpandableScreenTrigger className={className}>
        <div
          onClickCapture={(e) => {
            e.preventDefault();
          }}
          className="inline-flex items-center"
        >
          {children}
        </div>
      </ExpandableScreenTrigger>

      <ExpandableScreenContent className="border-emerald-400/20">
        <div className="relative z-10 mx-auto flex w-full flex-col items-center gap-8 p-6 sm:p-10 lg:flex-row lg:gap-14 lg:p-14">
          <div className="flex w-full flex-1 flex-col justify-center">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-200/80">
              {isSignUp ? "Workspace Access" : "Control Room"}
            </span>
            <h2 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl">
              {isSignUp ? "Intelligence, unified." : "Welcome back."}
            </h2>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-emerald-50/75">
              {isSignUp
                ? "Transform raw datasets into validated quality, automated pipelines, and production-ready models."
                : "Resume your workspaces, active pipelines, and analytical models with zero interruption."}
            </p>
            <div className="mt-8 grid max-w-sm grid-cols-3 gap-4 border-t border-emerald-200/20 pt-6">
              <div>
                <p className="text-xs font-semibold text-white">Pipelines</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Automated
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Security</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Role-Based
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Models</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Leak-Free
                </p>
              </div>
            </div>
          </div>

          <div className="flex w-full flex-1 justify-center lg:justify-end">
            <AuthCard
              defaultMode={defaultMode}
              brand={<BrandLogo to={null} size="md" />}
              onSubmit={handleSubmit}
            />
          </div>
        </div>
      </ExpandableScreenContent>
    </ExpandableScreen>
  );
}
