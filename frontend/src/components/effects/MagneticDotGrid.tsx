import { useEffect, useRef } from "react";

interface Dot {
  ox: number;
  oy: number;
  x: number;
  y: number;
  t: number; // 0..1 proximity glow factor
}

export interface MagneticDotGridProps {
  /** Spacing between dots in px (matches NEXORA's 24px grid). */
  spacing?: number;
  /** Cursor attraction radius in px. */
  radius?: number;
  /** Maximum distance a dot can pull toward the cursor in px. */
  strength?: number;
  /** Base dot radius in px. */
  baseRadius?: number;
}

/**
 * Interactive dotted grid background that gently pulls dots toward the cursor
 * with a soft emerald highlight inside the magnetic radius, then springs them
 * back to the crisp lattice when idle.
 */
export function MagneticDotGrid({
  spacing = 24,
  radius = 150,
  strength = 10,
  baseRadius = 1.05,
}: MagneticDotGridProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let width = 0;
    let height = 0;
    let dots: Dot[] = [];
    let rafId = 0;
    const pointer = { x: -9999, y: -9999, active: false };
    const radiusSq = radius * radius;

    const buildGrid = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots = [];
      const offsetX = (width % spacing) / 2;
      const offsetY = (height % spacing) / 2;
      for (let y = offsetY; y <= height; y += spacing) {
        for (let x = offsetX; x <= width; x += spacing) {
          dots.push({ ox: x, oy: y, x, y, t: 0 });
        }
      }
    };

    const draw = (isMoving: boolean): boolean => {
      ctx.clearRect(0, 0, width, height);
      let stillAnimating = false;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        let targetX = d.ox;
        let targetY = d.oy;
        let targetT = 0;

        if (pointer.active && !reduce) {
          const dx = pointer.x - d.ox;
          const dy = pointer.y - d.oy;
          const distSq = dx * dx + dy * dy;

          if (distSq < radiusSq && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / radius;
            const eased = falloff * falloff;
            const pull = eased * strength;
            targetX = d.ox + (dx / dist) * pull;
            targetY = d.oy + (dy / dist) * pull;
            targetT = eased;
          }
        }

        if (reduce) {
          d.x = d.ox;
          d.y = d.oy;
          d.t = 0;
        } else {
          d.x += (targetX - d.x) * 0.18;
          d.y += (targetY - d.y) * 0.18;
          d.t += (targetT - d.t) * 0.18;
          if (
            isMoving ||
            Math.abs(targetX - d.x) > 0.04 ||
            Math.abs(targetY - d.y) > 0.04 ||
            Math.abs(targetT - d.t) > 0.005
          ) {
            stillAnimating = true;
          }
        }

        const r = baseRadius + d.t * 0.95;
        // Smooth blend from slate-300 (203, 213, 225) to emerald-400 (52, 211, 153)
        const cr = Math.round(203 + (52 - 203) * d.t);
        const cg = Math.round(213 + (211 - 213) * d.t);
        const cb = Math.round(225 + (153 - 225) * d.t);
        const alpha = 0.144 + d.t * 0.448;

        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      return stillAnimating;
    };

    const tick = () => {
      const keepGoing = draw(false);
      if (keepGoing) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const kick = () => {
      if (!rafId && !reduce) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      kick();
    };

    const onPointerLeave = () => {
      pointer.active = false;
      kick();
    };

    const onResize = () => {
      buildGrid();
      draw(false);
    };

    buildGrid();
    draw(false);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);
    window.addEventListener("resize", onResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
      window.removeEventListener("resize", onResize);
    };
  }, [spacing, radius, strength, baseRadius]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-[1]"
    />
  );
}

export default MagneticDotGrid;
