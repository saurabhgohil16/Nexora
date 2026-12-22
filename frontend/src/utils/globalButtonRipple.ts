/**
 * Global Pulse Loading Button click-point ripple delegate.
 *
 * Listens once on `document` and spawns a pure-CSS radial pulse ripple inside
 * any clicked `<button>` (or `[data-pulse-button]`) across the entire app.
 * Uses an isolated `.nexora-btn-ripple-layer` so rounded corners clip the
 * ripple without ever clipping child popovers, dropdowns, or notification dots.
 */
export function initGlobalButtonRipple(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const handleClick = (e: MouseEvent) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = e.target as HTMLElement | null;
    if (!target || typeof target.closest !== "function") return;

    const btn = target.closest(
      "button, [data-pulse-button]"
    ) as HTMLElement | null;
    if (!btn) return;
    if (
      btn.hasAttribute("disabled") ||
      btn.getAttribute("aria-disabled") === "true" ||
      btn.getAttribute("aria-busy") === "true" ||
      btn.hasAttribute("data-no-ripple")
    ) {
      return;
    }

    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const computedPosition = window.getComputedStyle(btn).position;
    if (computedPosition === "static") {
      btn.style.position = "relative";
    }

    let layer = btn.querySelector(
      ":scope > .nexora-btn-ripple-layer"
    ) as HTMLSpanElement | null;
    if (!layer) {
      layer = document.createElement("span");
      layer.className = "nexora-btn-ripple-layer";
      layer.setAttribute("aria-hidden", "true");
      btn.appendChild(layer);
    }

    const size = Math.max(rect.width, rect.height) * 2.2;
    const fromKeyboard = e.clientX === 0 && e.clientY === 0;
    const x = fromKeyboard ? rect.width / 2 : e.clientX - rect.left;
    const y = fromKeyboard ? rect.height / 2 : e.clientY - rect.top;

    const ripple = document.createElement("span");
    ripple.className = "nexora-btn-ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x - size / 2}px`;
    ripple.style.top = `${y - size / 2}px`;

    const cleanup = () => {
      ripple.remove();
    };
    ripple.addEventListener("animationend", cleanup, { once: true });
    layer.appendChild(ripple);

    // Fallback cleanup in case animationend doesn't fire (e.g. tab switch)
    window.setTimeout(cleanup, 750);
  };

  document.addEventListener("click", handleClick);
  return () => {
    document.removeEventListener("click", handleClick);
  };
}
