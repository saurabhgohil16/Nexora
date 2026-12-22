import { useEffect, useRef, useState } from "react";

/**
 * Prevents spinner flicker on async buttons (charles-ux-animation Q2):
 * - Delays showing the spinner until `pending` has lasted `delayMs` (300ms default).
 * - Once visible, holds it for at least `minHoldMs` (500ms default).
 */
export function useDelayedPending(
  pending: boolean,
  delayMs = 300,
  minHoldMs = 500
): boolean {
  const [visible, setVisible] = useState(false);
  const shownAtRef = useRef<number | null>(null);

  useEffect(() => {
    let timer: number | undefined;

    if (pending) {
      if (!visible) {
        timer = window.setTimeout(() => {
          shownAtRef.current = Date.now();
          setVisible(true);
        }, delayMs);
      }
    } else if (visible) {
      const elapsed = shownAtRef.current
        ? Date.now() - shownAtRef.current
        : minHoldMs;
      const remaining = Math.max(0, minHoldMs - elapsed);
      timer = window.setTimeout(() => {
        shownAtRef.current = null;
        setVisible(false);
      }, remaining);
    }

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [pending, visible, delayMs, minHoldMs]);

  return visible;
}
