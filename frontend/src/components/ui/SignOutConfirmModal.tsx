import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LogOut, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { ButtonHoldAndRelease } from "@/components/ui/hold-and-release-button";

export interface SignOutConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  userEmail?: string | null;
}

/**
 * Portaled frosted-glass Sign Out confirmation modal featuring a
 * Hold-to-Sign-Out safety button (prevents accidental logouts).
 */
export function SignOutConfirmModal({
  open,
  onClose,
  onConfirm,
  userEmail,
}: SignOutConfirmModalProps) {
  const [signingOut, setSigningOut] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !signingOut) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, signingOut, onClose]);

  const handleConfirm = async () => {
    setSigningOut(true);
    try {
      await onConfirm();
    } finally {
      setSigningOut(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="signout-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          onClick={() => {
            if (!signingOut) onClose();
          }}
          className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/70 px-4 backdrop-blur-md"
        >
          <motion.div
            key="signout-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-modal-title"
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.92, y: 12 }
            }
            animate={
              reduce
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, y: 8 }
            }
            transition={{
              duration: reduce ? 0 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="nexora-glass-thick relative w-full max-w-sm rounded-[24px] border border-white/15 bg-[#0C1311]/90 p-6 text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
          >
            <button
              type="button"
              onClick={onClose}
              disabled={signingOut}
              aria-label="Close sign out dialog"
              className="absolute top-4 right-4 grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="grid size-12 place-items-center rounded-2xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
                <LogOut className="h-5 w-5" />
              </div>

              <h2
                id="signout-modal-title"
                className="mt-4 text-lg font-semibold tracking-tight text-white"
              >
                Sign out of NEXORA?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {userEmail ? (
                  <>
                    You&apos;re signed in as{" "}
                    <span className="font-medium text-slate-200">{userEmail}</span>.
                    Hold the button below to confirm signing out.
                  </>
                ) : (
                  "Hold the button below to safely end your current session."
                )}
              </p>

              <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row-reverse">
                <ButtonHoldAndRelease
                  holdDuration={1400}
                  label="Hold to sign out"
                  holdingLabel="Keep holding..."
                  loadingLabel="Signing out..."
                  loading={signingOut}
                  icon={<LogOut className="h-4 w-4 shrink-0" />}
                  onHoldComplete={handleConfirm}
                  className="w-full sm:flex-1"
                />
                <button
                  type="button"
                  onClick={onClose}
                  disabled={signingOut}
                  className="sq-btn inline-flex h-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.12] disabled:opacity-40"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default SignOutConfirmModal;
