import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import gsap from 'gsap'

/**
 * How a card's contents arrive. `pace` scales every duration (1 = quick, the default; 2 = twice as long) and
 * `delay` is when this card's glass lands, in seconds after it mounted, so figures start as their pane arrives.
 */
export interface Arrival {
  pace: number
  delay: number
}
export const ArrivalContext = createContext<Arrival>({ pace: 1, delay: 0 })
export const useArrival = () => useContext(ArrivalContext)

/** Base durations at pace 1, in seconds. Kept short on purpose: a page reads as loaded in well under a second. */
export const TIMING = { count: 0.62, draw: 0.7, fade: 0.28, stagger: 0.035 }

/** Runs `fn(progress 0 → 1)` once, when the card arrives (plus `extra` seconds), over `seconds × pace`. */
export function useRise(fn: (p: number) => void, seconds = TIMING.draw, extra = 0, ease = 'expo.out') {
  const { pace, delay } = useArrival()
  const cb = useRef(fn)
  cb.current = fn
  useLayoutEffect(() => {
    const s = { p: 0 }
    cb.current(0)
    const t = gsap.to(s, { p: 1, duration: seconds * pace, delay: (delay + extra) * pace, ease, onUpdate: () => cb.current(s.p) })
    return () => {
      t.kill()
    }
  }, [pace, delay, seconds, extra, ease])
}

/* ───────────── numbers ───────────── */

export const fmt = {
  money(v: number, digits = 2) {
    const a = Math.abs(v)
    const sign = v < 0 ? '−' : ''
    if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(digits)}M`
    if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)}K`
    return `${sign}$${a.toFixed(2)}`
  },
  int: (v: number) => Math.round(v).toLocaleString('en-US'),
  k: (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : `${Math.round(v)}`),
  pct: (v: number, d = 1) => `${v.toFixed(d)}%`,
}

/** A figure that counts up from zero as its card arrives (quickly: about 0.6 s at the default pace). */
export function Num({ value, format, extra = 0, size = 'title' }: { value: number; format: (v: number) => string; extra?: number; size?: 'big' | 'mid' | 'title' }) {
  const ref = useRef<HTMLSpanElement>(null)
  const f = useRef(format)
  f.current = format
  useRise((p) => {
    if (ref.current) ref.current.textContent = f.current(value * p)
  }, TIMING.count, extra)
  return (
    <span ref={ref} className="ga-num" data-size={size}>
      {format(value)}
    </span>
  )
}

/** Up / down chip. `good` says whether up is good (for costs, down is good). */
export function Delta({ value, good = 'up', suffix = '%' }: { value: number; good?: 'up' | 'down'; suffix?: string }) {
  const up = value >= 0
  const positive = good === 'up' ? up : !up
  return (
    <span className="ga-delta" data-good={positive ? 'yes' : 'no'}>
      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden>
        <path d={up ? 'M5 1.5 9 7.5H1z' : 'M5 8.5 1 2.5h8z'} fill="currentColor" />
      </svg>
      {Math.abs(value).toFixed(1)}
      {suffix}
    </span>
  )
}

/* ───────────── small charts ───────────── */

export function linePath(values: number[], w: number, h: number, pad = 2, min?: number, max?: number) {
  const lo = min ?? Math.min(...values)
  const hi = max ?? Math.max(...values)
  const span = hi - lo || 1
  return values.map((v, i) => [(i / (values.length - 1)) * w, pad + (1 - (v - lo) / span) * (h - pad * 2)] as const)
}

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
export function smooth(pts: readonly (readonly [number, number])[], k = 0.18) {
  if (!pts.length) return ''
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k]
    const c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k]
    d += ` C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return d
}

let sparkId = 0
/** A sparkline that draws itself from the left as the card arrives. */
export function Spark({ values, w = 96, h = 34, color = 'var(--ga-accent)', extra = 0.08 }: { values: number[]; w?: number; h?: number; color?: string; extra?: number }) {
  const clip = useRef<SVGRectElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  const id = useRef(`ga-spark-${++sparkId}`).current
  const pts = linePath(values, w, h, 4)
  const d = smooth(pts)
  useRise((p) => {
    clip.current?.setAttribute('width', String(w * p + 1))
    if (dot.current) {
      dot.current.style.opacity = String(Math.max(0, (p - 0.85) / 0.15))
    }
  }, TIMING.draw, extra)
  const lastPt = pts[pts.length - 1]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} overflow="visible" aria-hidden style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: color, stopOpacity: 0.32 }} />
          <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <rect ref={clip} x="-2" y="-4" width="0" height={h + 8} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-c)`}>
        <path d={`${d} L${w} ${h} L0 ${h}Z`} fill={`url(#${id}-f)`} />
        <path d={d} fill="none" style={{ stroke: color }} strokeWidth="1.8" strokeLinecap="round" />
      </g>
      <circle ref={dot} cx={lastPt[0]} cy={lastPt[1]} r="3" style={{ fill: color, opacity: 0 }} stroke="var(--ga-base)" strokeWidth="1.5" />
    </svg>
  )
}

/** Header row of a card: title, optional note, and something on the right. */
export function Head({ title, note, right }: { title: string; note?: string; right?: ReactNode }) {
  return (
    <div className="ga-head">
      <div>
        <div className="ga-title">{title}</div>
        {note && <div className="ga-note">{note}</div>}
      </div>
      {right}
    </div>
  )
}

/** A small segmented control (Apple style): the selected pill slides between options. */
export function Seg<T extends string>({ value, options, onChange, name = 'seg' }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; name?: string }) {
  const pill = useRef<HTMLSpanElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const b = wrap.current?.querySelector<HTMLElement>(`[data-opt="${value}"]`)
    if (!b || !pill.current) return
    gsap.to(pill.current, { x: b.offsetLeft, width: b.offsetWidth, duration: 0.42, ease: 'back.out(1.5)' })
  }, [value])
  return (
    <div ref={wrap} className="ga-seg" role="tablist">
      <span ref={pill} className="ga-seg-pill" />
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" data-opt={o.id} aria-selected={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A progress bar whose fill grows in as the card arrives. */
export function Bar({ share, color = 'var(--ga-accent)', extra = 0.1, height = 6 }: { share: number; color?: string; extra?: number; height?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useRise((p) => {
    if (ref.current) ref.current.style.transform = `scaleX(${share * p})`
  }, TIMING.draw, extra)
  return (
    <span className="ga-bar" style={{ height }}>
      <span ref={ref} style={{ background: color }} />
    </span>
  )
}
