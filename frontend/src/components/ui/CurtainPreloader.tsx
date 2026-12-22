import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

import { BrandLogo } from "@/components/ui/BrandLogo";

/**
 * Premium two-panel Curtain Reveal preloader featuring the official NEXORA logo
 * and emerald seam line. Plays on each full page load (~2.0s total) without
 * replaying on in-app route navigation. Click anywhere or press Escape to skip.
 */
export function CurtainPreloader() {
  const [visible, setVisible] = useState(true);
  const [opening, setOpening] = useState(false);

  const dismiss = () => {
    setOpening(true);
    window.setTimeout(() => {
      setVisible(false);
    }, 800);
  };

  useEffect(() => {
    if (!visible) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const openTimer = window.setTimeout(() => {
      setOpening(true);
    }, 1150);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, 2000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        window.clearTimeout(openTimer);
        window.clearTimeout(hideTimer);
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(openTimer);
      window.clearTimeout(hideTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <AnimatePresence>
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading NEXORA"
        onClick={dismiss}
        className="fixed inset-0 z-[10000] cursor-pointer select-none overflow-hidden"
      >
        {/* Top Curtain Panel */}
        <motion.div
          aria-hidden="true"
          initial={{ y: "0%" }}
          animate={{ y: opening ? "-100%" : "0%" }}
          transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
          className="absolute inset-x-0 top-0 h-1/2 bg-[radial-gradient(85%_110%_at_50%_100%,rgba(52,211,153,0.38),transparent_68%),linear-gradient(180deg,#022c22_0%,#064e3b_55%,#047857_100%)]"
        >
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-200/70 to-transparent" />
        </motion.div>

        {/* Bottom Curtain Panel */}
        <motion.div
          aria-hidden="true"
          initial={{ y: "0%" }}
          animate={{ y: opening ? "100%" : "0%" }}
          transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
          className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(85%_110%_at_50%_0%,rgba(52,211,153,0.38),transparent_68%),linear-gradient(0deg,#022c22_0%,#064e3b_55%,#047857_100%)]"
        >
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-200/70 to-transparent" />
        </motion.div>

        {/* Center Logo & Progress Stage */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 8 }}
          animate={
            opening
              ? { opacity: 0, scale: 1.04, y: -6 }
              : { opacity: 1, scale: 1, y: 0 }
          }
          transition={{
            duration: opening ? 0.28 : 0.52,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-5 px-6"
        >
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-8 -z-10 rounded-full bg-emerald-500/20 blur-2xl"
            />
            <BrandLogo to={null} size="lg" />
          </div>

          <p className="text-center text-xs font-medium tracking-[0.06em] text-emerald-100/70 sm:text-[13px]">
            Transform Raw Data into Actionable Intelligence.
          </p>

          <div className="relative h-[2px] w-48 overflow-hidden rounded-full bg-white/10">
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "0%" }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full rounded-full bg-gradient-to-r from-emerald-500 via-emerald-200 to-teal-300"
            />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

export default CurtainPreloader;
