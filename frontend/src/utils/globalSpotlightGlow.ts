const GLOW_SELECTOR = [
  ".nexora-glass",
  ".nexora-glass-thick",
  ".nexora-glass-hero",
  ".nexora-frost-pill",
  ".cb-tile",
  ".cb-ocean",
  "[data-glow-surface]",
  "[data-glow-card='true']",
  'div.rounded-2xl[class*="bg-white/"]',
  'div.rounded-3xl[class*="bg-white/"]',
  'a.rounded-2xl[class*="bg-white/"]',
  'article.rounded-2xl[class*="bg-white/"]',
].join(", ");

/**
 * Global CTA-Glow spotlight tracker with silky lerp damping.
 *
 * Updates `--nx-gx` and `--nx-gy` on glass cards, navbars, sidebars, pills,
 * KPI tiles, AND landing page card containers. On entry, snaps coordinates
 * first before fading opacity in (zero jump/snap on hover).
 */
export function initGlobalSpotlightGlow(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let activeEl: HTMLElement | null = null;
  let rafId = 0;
  let pointerX = 0;
  let pointerY = 0;
  let currentX = 0;
  let currentY = 0;
  let targetX = 0;
  let targetY = 0;
  let pendingActivate = false;

  const ensurePositioned = (el: HTMLElement) => {
    if (el.getAttribute("data-glow-card") !== "true") {
      el.setAttribute("data-glow-card", "true");
    }
    if (window.getComputedStyle(el).position === "static") {
      el.style.position = "relative";
    }
  };

  const tick = () => {
    rafId = 0;
    if (!activeEl) return;

    if (pendingActivate) {
      pendingActivate = false;
      activeEl.style.setProperty("--nx-gx", `${targetX}px`);
      activeEl.style.setProperty("--nx-gy", `${targetY}px`);
      activeEl.setAttribute("data-glow-active", "true");
      currentX = targetX;
      currentY = targetY;
      return;
    }

    const dx = targetX - currentX;
    const dy = targetY - currentY;
    currentX += dx * 0.14;
    currentY += dy * 0.14;

    activeEl.style.setProperty("--nx-gx", `${currentX.toFixed(1)}px`);
    activeEl.style.setProperty("--nx-gy", `${currentY.toFixed(1)}px`);

    if (Math.abs(dx) > 0.35 || Math.abs(dy) > 0.35) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    pointerX = e.clientX;
    pointerY = e.clientY;

    const target = e.target as HTMLElement | null;
    const nextEl =
      target && typeof target.closest === "function"
        ? (target.closest(GLOW_SELECTOR) as HTMLElement | null)
        : null;

    if (activeEl && activeEl !== nextEl) {
      activeEl.removeAttribute("data-glow-active");
    }

    if (!nextEl) {
      activeEl = null;
      pendingActivate = false;
      return;
    }

    const rect = nextEl.getBoundingClientRect();
    targetX = pointerX - rect.left;
    targetY = pointerY - rect.top;

    if (nextEl !== activeEl) {
      activeEl = nextEl;
      ensurePositioned(nextEl);
      // Set starting coordinates BEFORE fading opacity in so there is zero jump
      currentX = targetX;
      currentY = targetY;
      nextEl.style.setProperty("--nx-gx", `${targetX}px`);
      nextEl.style.setProperty("--nx-gy", `${targetY}px`);
      pendingActivate = true;
    }

    if (!rafId) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const clearActive = () => {
    if (activeEl) {
      activeEl.removeAttribute("data-glow-active");
      activeEl = null;
    }
    pendingActivate = false;
  };

  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerleave", clearActive);
  window.addEventListener("blur", clearActive);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerleave", clearActive);
    window.removeEventListener("blur", clearActive);
    clearActive();
  };
}
