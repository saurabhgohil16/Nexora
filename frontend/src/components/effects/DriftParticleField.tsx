import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from "react";

import { cn } from "@/utils/cn";

export interface DriftParticleFieldHandle {
  /** Throw a burst of particles from a point (relative to the viewport), or from the centre. */
  burst: (x?: number, y?: number) => void;
}

export interface DriftParticleFieldProps {
  children?: ReactNode;
  /** Number of drifting particles. */
  count?: number;
  /** CSS colours. Defaults to NEXORA's emerald/teal/cyan palette. */
  colors?: string[];
  /** 0.5 = calm, 1 = normal, 2 = fast. */
  speed?: number;
  /** Base particle size in px. */
  size?: number;
  /** How strongly particles ease away from the pointer (0 to turn off). */
  repel?: number;
  /** Change this value to trigger a burst from the centre. */
  trigger?: number;
  /** Burst on click anywhere in empty background space. */
  burstOnClick?: boolean;
  /** Overall opacity applied to the particle canvas (0–1). */
  opacity?: number;
  /** Use fixed viewport canvas so tall pages stay crisp & fast while scrolling. */
  fixedCanvas?: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  color: string;
  life: number; // -1 = permanent
  tw: number;
}

const NEXORA_PARTICLE_COLORS = [
  "#10B981", // emerald-500 (brand primary)
  "#34D399", // emerald-400
  "#5EEAD4", // teal-300
  "#22D3EE", // cyan-400
  "#6EE7B7", // emerald-300
  "#99F6E4", // teal-200
];

/** Deterministic pseudo-random so the layout is stable between mounts. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Canvas of softly drifting, twinkling particles that ease away from the pointer.
 * Adapted for React 18 and NEXORA's dark emerald/teal palette.
 */
export const DriftParticleField = forwardRef<
  DriftParticleFieldHandle,
  DriftParticleFieldProps
>(function DriftParticleField(
  {
    children,
    count = 120,
    colors = NEXORA_PARTICLE_COLORS,
    speed = 0.85,
    size = 1.6,
    repel = 1,
    trigger,
    burstOnClick = true,
    opacity = 0.5,
    fixedCanvas = false,
    className,
  },
  ref
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const burstRef = useRef<(x?: number, y?: number) => void>(() => {});

  useImperativeHandle(
    ref,
    () => ({ burst: (x, y) => burstRef.current(x, y) }),
    []
  );

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = rng(count * 7 + 3);
    const palette = colors.length > 0 ? colors : NEXORA_PARTICLE_COLORS;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    const mouse = { x: -9999, y: -9999 };
    let list: Particle[] = [];

    const spawn = (): Particle => ({
      x: rand() * w,
      y: rand() * h,
      vx: (rand() - 0.5) * 0.3 * speed,
      vy: (rand() - 0.5) * 0.3 * speed,
      r: size * (0.5 + rand() * 1.1),
      a: 0.35 + rand() * 0.6,
      color: palette[Math.floor(rand() * palette.length)] ?? "#34D399",
      life: -1,
      tw: rand() * Math.PI * 2,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = fixedCanvas ? window.innerWidth : wrap.clientWidth;
      h = fixedCanvas ? window.innerHeight : wrap.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      list = list.filter((p) => p.life > 0);
      for (let i = 0; i < count; i++) list.push(spawn());
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of list) {
        const twinkle = 0.65 + 0.35 * Math.sin(p.tw);
        const fade = p.life > 0 ? Math.min(1, p.life / 40) : 1;
        ctx.globalAlpha = p.a * twinkle * fade;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const step = () => {
      for (const p of list) {
        if (repel > 0) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 14400 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = ((120 - d) / 120) * 0.6 * repel;
            p.x += (dx / d) * f;
            p.y += (dy / d) * f;
          }
        }
        p.x += p.vx;
        p.y += p.vy;
        p.tw += 0.03 * speed;
        if (p.life > 0) {
          p.vx *= 0.97;
          p.vy = p.vy * 0.97 + 0.02;
          p.life -= 1;
        } else {
          if (p.x < -5) p.x = w + 5;
          if (p.x > w + 5) p.x = -5;
          if (p.y < -5) p.y = h + 5;
          if (p.y > h + 5) p.y = -5;
        }
      }
      list = list.filter((p) => p.life === -1 || p.life > 0);
    };

    const loop = () => {
      step();
      draw();
      raf = visible ? window.requestAnimationFrame(loop) : 0;
    };

    const start = () => {
      if (!raf && !reduce) raf = window.requestAnimationFrame(loop);
    };

    burstRef.current = (x, y) => {
      const cx = x ?? w / 2;
      const cy = y ?? h / 2;
      const n = 56;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + rand() * 0.3;
        const v = (1.5 + rand() * 3.5) * Math.max(0.6, speed);
        list.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * v,
          vy: Math.sin(ang) * v,
          r: size * (0.8 + rand() * 1.4),
          a: 0.9,
          color: palette[i % palette.length] ?? "#34D399",
          life: 60 + Math.floor(rand() * 40),
          tw: 0,
        });
      }
      if (reduce) {
        draw();
        return;
      }
      start();
    };

    resize();
    draw();
    start();

    const ro = new ResizeObserver(() => {
      resize();
      draw();
    });
    if (!fixedCanvas) ro.observe(wrap);

    const onWinResize = () => {
      resize();
      draw();
    };
    if (fixedCanvas) window.addEventListener("resize", onWinResize);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible) start();
    });
    io.observe(wrap);

    const onMove = (e: PointerEvent) => {
      if (fixedCanvas) {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
      } else {
        const r = wrap.getBoundingClientRect();
        mouse.x = e.clientX - r.left;
        mouse.y = e.clientY - r.top;
      }
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const onClick = (e: MouseEvent) => {
      if (!burstOnClick) return;
      if (
        (e.target as HTMLElement | null)?.closest(
          "a,button,input,textarea,select,[role=button]"
        )
      ) {
        return;
      }
      if (fixedCanvas) {
        burstRef.current(e.clientX, e.clientY);
      } else {
        const r = wrap.getBoundingClientRect();
        burstRef.current(e.clientX - r.left, e.clientY - r.top);
      }
    };

    const eventTarget = fixedCanvas ? window : wrap;
    eventTarget.addEventListener("pointermove", onMove as EventListener);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("click", onClick);

    return () => {
      window.cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      if (fixedCanvas) window.removeEventListener("resize", onWinResize);
      eventTarget.removeEventListener("pointermove", onMove as EventListener);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("click", onClick);
      burstRef.current = () => {};
    };
  }, [count, colors, speed, size, repel, burstOnClick, fixedCanvas]);

  useEffect(() => {
    if (trigger === undefined || trigger === 0) return;
    burstRef.current();
  }, [trigger]);

  return (
    <div ref={wrapRef} className={cn("relative isolate w-full", className)}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ opacity }}
        className={cn(
          "pointer-events-none inset-0 z-0",
          fixedCanvas ? "fixed" : "absolute"
        )}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
});

export default DriftParticleField;
