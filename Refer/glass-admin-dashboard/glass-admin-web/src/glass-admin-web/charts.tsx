import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { TIMING, smooth, useArrival, useRise } from './kit'
import { landDots } from './land'

let uid = 0
const useUid = (p: string) => useRef(`${p}-${++uid}`).current

/** Where the pointer is inside an element, 0–1 across and down (correct at any page scale). */
function pointerShare(el: Element, clientX: number, clientY: number) {
  const r = el.getBoundingClientRect()
  return { x: (clientX - r.left) / r.width, y: (clientY - r.top) / r.height }
}

/* ═════════════════ time series with a switchable measure (Home) ═════════════════ */

export interface Series {
  id: string
  values: number[]
  format: (v: number) => string
  /** y-axis ticks format */
  tick: (v: number) => string
  color: string
}

/**
 * Area chart over days. Switching the measure re-forms the same curve into the other one (the points travel),
 * hovering shows a crosshair and a tooltip, and a marked day carries a label.
 */
export function TrendChart({ series, active, labels, width, height, mark }: { series: Series[]; active: string; labels: string[]; width: number; height: number; mark?: { index: number; text: string } }) {
  const id = useUid('ga-trend')
  const LEFT = 44
  const BOTTOM = 22
  const pw = width - LEFT
  const ph = height - BOTTOM - 6
  const n = labels.length
  const lineRef = useRef<SVGPathElement>(null)
  const areaRef = useRef<SVGPathElement>(null)
  const clipRef = useRef<SVGRectElement>(null)
  const tickRefs = useRef<(SVGTextElement | null)[]>([])
  const markRef = useRef<SVGGElement>(null)
  const state = useRef({ from: [] as number[], to: [] as number[], t: 1, lo: 0, hi: 1, lo0: 0, hi0: 1, draw: 0 })
  const [hover, setHover] = useState<number | null>(null)
  const cur = series.find((s) => s.id === active) ?? series[0]

  const range = (vals: number[]) => {
    const hi = Math.max(...vals) * 1.12
    return { lo: 0, hi }
  }
  const ys = () => {
    const s = state.current
    const lo = s.lo0 + (s.lo - s.lo0) * s.t
    const hi = s.hi0 + (s.hi - s.hi0) * s.t
    return { vals: s.to.map((v, i) => (s.from[i] ?? v) + (v - (s.from[i] ?? v)) * s.t), lo, hi }
  }
  const paint = () => {
    const { vals, lo, hi } = ys()
    const pts = vals.map((v, i) => [LEFT + (i / (n - 1)) * pw, 6 + (1 - (v - lo) / (hi - lo)) * ph] as const)
    const d = smooth(pts, 0.16)
    lineRef.current?.setAttribute('d', d)
    areaRef.current?.setAttribute('d', `${d} L${LEFT + pw} ${6 + ph} L${LEFT} ${6 + ph}Z`)
    clipRef.current?.setAttribute('width', String(pw * state.current.draw + 2))
    tickRefs.current.forEach((t, i) => {
      if (t) t.textContent = cur.tick(lo + ((hi - lo) * (4 - i)) / 4)
    })
    if (markRef.current && mark) {
      const p = pts[mark.index]
      markRef.current.setAttribute('transform', `translate(${p[0]} ${p[1]})`)
      markRef.current.style.opacity = String(Math.max(0, Math.min(1, (state.current.draw - 0.7) / 0.3)))
    }
  }

  // a new measure: the curve travels from where it is to the new one
  useLayoutEffect(() => {
    const s = state.current
    const r = range(cur.values)
    if (!s.to.length) {
      Object.assign(s, { from: cur.values, to: cur.values, t: 1, lo: r.lo, hi: r.hi, lo0: r.lo, hi0: r.hi })
      paint()
      return
    }
    const now = ys()
    Object.assign(s, { from: now.vals, to: cur.values, lo0: now.lo, hi0: now.hi, lo: r.lo, hi: r.hi, t: 0 })
    const tw = gsap.to(s, { t: 1, duration: 0.7, ease: 'expo.inOut', onUpdate: paint })
    return () => {
      tw.kill()
    }
  }, [active])

  useRise((p) => {
    state.current.draw = p
    paint()
  }, TIMING.draw + 0.2, 0.05, 'power3.out')

  const vals = ys().vals
  const hx = hover == null ? 0 : LEFT + (hover / (n - 1)) * pw
  const hy = hover == null ? 0 : 6 + (1 - vals[hover] / (state.current.hi || 1)) * ph

  return (
    <div
      style={{ position: 'relative', width, height }}
      onPointerMove={(e) => {
        const { x } = pointerShare(e.currentTarget, e.clientX, e.clientY)
        const i = Math.round(((x * width - LEFT) / pw) * (n - 1))
        setHover(i >= 0 && i < n ? i : null)
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: cur.color, stopOpacity: 0.36, transition: 'stop-color .5s' }} />
            <stop offset="1" style={{ stopColor: cur.color, stopOpacity: 0, transition: 'stop-color .5s' }} />
          </linearGradient>
          <clipPath id={`${id}-clip`}>
            <rect ref={clipRef} x={LEFT - 2} y="-10" width="0" height={height + 20} />
          </clipPath>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line className="ga-grid" x1={LEFT} x2={width} y1={6 + (ph * i) / 4} y2={6 + (ph * i) / 4} />
            <text
              ref={(el) => {
                tickRefs.current[i] = el
              }}
              className="ga-axis"
              x={LEFT - 10}
              y={6 + (ph * i) / 4 + 3.5}
              textAnchor="end"
            />
          </g>
        ))}
        {labels.map((l, i) =>
          i % 5 === 0 || i === n - 1 ? (
            <text key={l} className="ga-axis" x={LEFT + (i / (n - 1)) * pw} y={height - 4} textAnchor={i === n - 1 ? 'end' : 'middle'}>
              {l}
            </text>
          ) : null,
        )}
        <g clipPath={`url(#${id}-clip)`}>
          <path ref={areaRef} fill={`url(#${id}-fill)`} />
          <path ref={lineRef} fill="none" style={{ stroke: cur.color, transition: 'stroke .5s' }} strokeWidth="2.4" strokeLinecap="round" />
        </g>
        {mark && (
          <g ref={markRef} style={{ opacity: 0 }}>
            <circle r="4.5" style={{ fill: cur.color }} stroke="var(--ga-base)" strokeWidth="2" />
            <g transform="translate(0 -26)">
              <rect x="-42" y="-11" width="84" height="22" rx="7" style={{ fill: 'var(--ga-glass-strong)', stroke: 'var(--ga-rim)' }} />
              <text x="0" y="4" textAnchor="middle" style={{ fill: 'var(--ga-ink)', fontSize: 11, fontWeight: 600 }}>
                {mark.text}
              </text>
            </g>
          </g>
        )}
        {hover != null && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={6} y2={6 + ph} style={{ stroke: 'var(--ga-ink3)' }} />
            <circle cx={hx} cy={hy} r="9" style={{ fill: cur.color, opacity: 0.22 }} />
            <circle cx={hx} cy={hy} r="4.5" style={{ fill: cur.color }} stroke="var(--ga-base)" strokeWidth="2" />
          </g>
        )}
      </svg>
      <div className="ga-tip" data-on={hover != null ? '' : undefined} style={{ left: Math.min(Math.max(hx - 74, 0), width - 150), top: Math.max(hy - 76, -8) }}>
        {hover != null && (
          <>
            <b>{labels[hover]}, 2026</b>
            <div className="ga-tip-row">
              <span className="ga-dot" style={{ background: cur.color }} />
              <span className="ga-soft">{active === 'revenue' ? 'Revenue' : 'Active users'}</span>
              <span>{cur.format(vals[hover])}</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/* ═════════════════ revenue vs expenses, green where it earns and red where it loses ═════════════════ */

/** Catmull-Rom through monthly values, read at a fractional month. */
function readCurve(v: number[], u: number) {
  const i = Math.max(0, Math.min(v.length - 2, Math.floor(u)))
  const t = u - i
  const p0 = v[i - 1] ?? v[i]
  const p1 = v[i]
  const p2 = v[i + 1]
  const p3 = v[i + 2] ?? p2
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
}

const SAMPLES = 180

export function CrossChart({ months, revenue, expense, width, height, money }: { months: string[]; revenue: number[]; expense: number[]; width: number; height: number; money: (k: number) => string }) {
  const id = useUid('ga-cross')
  const LEFT = 50
  const BOTTOM = 24
  const TOP = 10
  const pw = width - LEFT - 6
  const ph = height - BOTTOM - TOP
  const refs = { rev: useRef<SVGPathElement>(null), exp: useRef<SVGPathElement>(null), up: useRef<SVGPathElement>(null), down: useRef<SVGPathElement>(null), clip: useRef<SVGRectElement>(null), cross: useRef<SVGPathElement>(null) }
  const tickRefs = useRef<(SVGTextElement | null)[]>([])
  const labelsRef = useRef<SVGGElement>(null)
  const st = useRef({ r0: [] as number[], e0: [] as number[], r1: [] as number[], e1: [] as number[], lo0: 0, hi0: 1, lo1: 0, hi1: 1, t: 1, draw: 0 })
  const [hover, setHover] = useState<number | null>(null)

  const n = months.length
  const sample = (v: number[]) => Array.from({ length: SAMPLES }, (_, k) => readCurve(v, (k / (SAMPLES - 1)) * (n - 1)))
  // the tightest axis with four round steps that still holds the data, so the gaps between the lines read large
  const bounds = () => {
    const all = [...revenue, ...expense]
    const min = Math.min(...all)
    const max = Math.max(...all)
    for (const step of [100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000]) {
      const lo = Math.floor((min - step * 0.03) / step) * step
      if (lo + step * 4 >= max * 1.03) return { lo: Math.max(0, lo), hi: Math.max(0, lo) + step * 4 }
    }
    return { lo: 0, hi: max * 1.1 }
  }

  const now = () => {
    const s = st.current
    const lerp = (a: number[], b: number[]) => b.map((v, i) => (a[i] ?? v) + (v - (a[i] ?? v)) * s.t)
    return { r: lerp(s.r0, s.r1), e: lerp(s.e0, s.e1), lo: s.lo0 + (s.lo1 - s.lo0) * s.t, hi: s.hi0 + (s.hi1 - s.hi0) * s.t }
  }

  const paint = () => {
    const { r, e, lo, hi } = now()
    const X = (k: number) => LEFT + (k / (SAMPLES - 1)) * pw
    const Y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * ph
    const line = (v: number[]) => v.map((y, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(y).toFixed(1)}`).join('')
    refs.rev.current?.setAttribute('d', line(r))
    refs.exp.current?.setAttribute('d', line(e))
    // split the gap between the lines into runs of one sign, cut exactly where they cross
    let up = ''
    let down = ''
    let cross = ''
    let top: [number, number][] = []
    let bot: [number, number][] = []
    const close = (positive: boolean) => {
      if (top.length < 2) return
      const d = `M${top.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}L${bot
        .reverse()
        .map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
        .join('L')}Z`
      if (positive) up += d
      else down += d
    }
    for (let k = 0; k < SAMPLES; k++) {
      top.push([X(k), Y(r[k])])
      bot.push([X(k), Y(e[k])])
      if (k === SAMPLES - 1) break
      const d0 = r[k] - e[k]
      const d1 = r[k + 1] - e[k + 1]
      if (d0 !== 0 && Math.sign(d0) !== Math.sign(d1)) {
        const t = d0 / (d0 - d1)
        const x = X(k + t)
        const y = Y(r[k] + (r[k + 1] - r[k]) * t)
        top.push([x, y])
        bot.push([x, y])
        close(d0 > 0)
        cross += `M${(x - 3.5).toFixed(1)} ${y.toFixed(1)}a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0`
        top = [[x, y]]
        bot = [[x, y]]
      }
    }
    close(r[SAMPLES - 1] - e[SAMPLES - 1] >= 0)
    refs.up.current?.setAttribute('d', up)
    refs.down.current?.setAttribute('d', down)
    refs.cross.current?.setAttribute('d', cross)
    refs.cross.current?.style.setProperty('opacity', String(Math.max(0, (st.current.draw - 0.75) / 0.25)))
    refs.clip.current?.setAttribute('width', String(pw * st.current.draw + 8))
    tickRefs.current.forEach((t, i) => {
      if (t) t.textContent = money(lo + ((hi - lo) * (4 - i)) / 4)
    })
  }

  // a new range: both lines and the scale travel to it
  useLayoutEffect(() => {
    const s = st.current
    const b = bounds()
    const r1 = sample(revenue)
    const e1 = sample(expense)
    if (!s.r1.length) {
      Object.assign(s, { r0: r1, e0: e1, r1, e1, lo0: b.lo, hi0: b.hi, lo1: b.lo, hi1: b.hi, t: 1 })
      paint()
      return
    }
    const cur = now()
    Object.assign(s, { r0: cur.r, e0: cur.e, lo0: cur.lo, hi0: cur.hi, r1, e1, lo1: b.lo, hi1: b.hi, t: 0 })
    const tw = gsap.to(s, { t: 1, duration: 0.75, ease: 'expo.inOut', onUpdate: paint })
    if (labelsRef.current) gsap.fromTo(labelsRef.current, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.3 })
    return () => {
      tw.kill()
    }
  }, [months.join()])

  useRise((p) => {
    st.current.draw = p
    paint()
  }, TIMING.draw + 0.35, 0.05, 'power2.inOut')

  const hx = hover == null ? 0 : LEFT + (hover / (n - 1)) * pw
  const { lo, hi } = bounds()
  const Y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * ph
  const net = hover == null ? 0 : revenue[hover] - expense[hover]
  const step = n > 12 ? 2 : 1

  return (
    <div
      style={{ position: 'relative', width, height }}
      onPointerMove={(e) => {
        const { x } = pointerShare(e.currentTarget, e.clientX, e.clientY)
        const i = Math.round(((x * width - LEFT) / pw) * (n - 1))
        setHover(i >= 0 && i < n ? i : null)
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
        <defs>
          <linearGradient id={`${id}-up`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--ga-up)', stopOpacity: 0.55 }} />
            <stop offset="1" style={{ stopColor: 'var(--ga-up)', stopOpacity: 0.14 }} />
          </linearGradient>
          <linearGradient id={`${id}-down`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--ga-down)', stopOpacity: 0.16 }} />
            <stop offset="1" style={{ stopColor: 'var(--ga-down)', stopOpacity: 0.58 }} />
          </linearGradient>
          <clipPath id={`${id}-clip`}>
            <rect ref={refs.clip} x={LEFT - 4} y="-20" width="0" height={height + 40} />
          </clipPath>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line className="ga-grid" x1={LEFT} x2={width} y1={TOP + (ph * i) / 4} y2={TOP + (ph * i) / 4} />
            <text
              ref={(el) => {
                tickRefs.current[i] = el
              }}
              className="ga-axis"
              x={LEFT - 10}
              y={TOP + (ph * i) / 4 + 3.5}
              textAnchor="end"
            />
          </g>
        ))}
        <g ref={labelsRef}>
          {months.map((m, i) =>
            (i % step === 0 && i < n - step) || i === n - 1 ? (
              <text key={`${m}-${i}`} className="ga-axis" x={LEFT + (i / (n - 1)) * pw} y={height - 5} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>
                {m}
              </text>
            ) : null,
          )}
        </g>
        <g clipPath={`url(#${id}-clip)`}>
          <path ref={refs.up} fill={`url(#${id}-up)`} />
          <path ref={refs.down} fill={`url(#${id}-down)`} />
          <path ref={refs.exp} fill="none" style={{ stroke: 'var(--ga-accent4)' }} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <path ref={refs.rev} fill="none" style={{ stroke: 'var(--ga-accent2)' }} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
        </g>
        <path ref={refs.cross} style={{ fill: 'var(--ga-base)', stroke: 'var(--ga-ink)', opacity: 0 }} strokeWidth="2" />
        {hover != null && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={TOP} y2={TOP + ph} style={{ stroke: 'var(--ga-ink3)' }} />
            <circle cx={hx} cy={Y(revenue[hover])} r="5" style={{ fill: 'var(--ga-accent2)' }} stroke="var(--ga-base)" strokeWidth="2" />
            <circle cx={hx} cy={Y(expense[hover])} r="5" style={{ fill: 'var(--ga-accent4)' }} stroke="var(--ga-base)" strokeWidth="2" />
            <line x1={hx} x2={hx} y1={Y(revenue[hover])} y2={Y(expense[hover])} style={{ stroke: net >= 0 ? 'var(--ga-up)' : 'var(--ga-down)' }} strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
      </svg>
      <div className="ga-tip" data-on={hover != null ? '' : undefined} style={{ left: hx > width * 0.62 ? hx - 186 : hx + 16, top: 16, minWidth: 170 }}>
        {hover != null && (
          <>
            <b>{months[hover]}</b>
            <div className="ga-tip-row">
              <span className="ga-dot" style={{ background: 'var(--ga-accent2)' }} />
              <span className="ga-soft">Revenue</span>
              <span>{money(revenue[hover])}</span>
            </div>
            <div className="ga-tip-row">
              <span className="ga-dot" style={{ background: 'var(--ga-accent4)' }} />
              <span className="ga-soft">Expenses</span>
              <span>{money(expense[hover])}</span>
            </div>
            <div className="ga-tip-row" style={{ marginTop: 7, paddingTop: 7, borderTop: '1px solid var(--ga-line)' }}>
              <span className="ga-dot" style={{ background: net >= 0 ? 'var(--ga-up)' : 'var(--ga-down)' }} />
              <span className="ga-soft">{net >= 0 ? 'Profit' : 'Loss'}</span>
              <span style={{ color: net >= 0 ? 'var(--ga-up)' : 'var(--ga-down)' }}>
                {net >= 0 ? '+' : '−'}
                {money(Math.abs(net))}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/* ═════════════════ donut ═════════════════ */

export function Donut({ parts, size, thickness = 16, children }: { parts: { value: number; color: string }[]; size: number; thickness?: number; children?: ReactNode }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const refs = useRef<(SVGCircleElement | null)[]>([])
  const r = (size - thickness) / 2
  const GAP = 0.8
  useRise((p) => {
    let start = 0
    parts.forEach((part, i) => {
      const len = (part.value / total) * 100
      const el = refs.current[i]
      if (el) {
        el.setAttribute('stroke-dasharray', `${Math.max(0, (len - GAP) * p)} 100`)
        el.setAttribute('stroke-dashoffset', String(-start * p))
      }
      start += len
    })
  }, TIMING.draw + 0.2, 0.05, 'expo.out')
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--ga-well)' }} strokeWidth={thickness} />
        {parts.map((p, i) => (
          <circle
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            pathLength={100}
            style={{ stroke: p.color }}
            strokeWidth={thickness}
            strokeDasharray="0 100"
          />
        ))}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  )
}

/** A ring that fills to a share (goal progress). */
export function Ring({ share, size, thickness = 12, color = 'var(--ga-accent)', children }: { share: number; size: number; thickness?: number; color?: string; children?: ReactNode }) {
  const ref = useRef<SVGCircleElement>(null)
  const id = useUid('ga-ring')
  const r = (size - thickness) / 2
  useRise((p) => ref.current?.setAttribute('stroke-dasharray', `${share * 100 * p} 100`), TIMING.draw + 0.3, 0.05, 'expo.out')
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--ga-accent2)' }} />
            <stop offset="1" style={{ stopColor: color }} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--ga-well)' }} strokeWidth={thickness} />
        <circle ref={ref} cx={size / 2} cy={size / 2} r={r} fill="none" pathLength={100} stroke={`url(#${id})`} strokeWidth={thickness} strokeLinecap="round" strokeDasharray="0 100" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  )
}

/* ═════════════════ stacked columns ═════════════════ */

/** The smallest top of an axis with `ticks` equal, round steps (1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × a power of ten). */
function niceTop(max: number, ticks: number) {
  const raw = max / ticks
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  return step * ticks
}

export function Columns({ data, colors, labels, width, height, format, line }: { data: number[][]; colors: string[]; labels: string[]; width: number; height: number; format: (v: number) => string; line?: number[] }) {
  const BOTTOM = 20
  const LEFT = 34
  const ph = height - BOTTOM - 6
  const totals = data.map((d) => d.reduce((a, b) => a + b, 0))
  const hi = niceTop(Math.max(...totals, ...(line ?? [0])) * 1.06, 3)
  const slot = (width - LEFT) / data.length
  const bw = Math.min(26, slot * 0.56)
  const groups = useRef<(SVGGElement | null)[]>([])
  const lineRef = useRef<SVGPathElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const pts = (line ?? []).map((v, i) => [LEFT + slot * (i + 0.5), 6 + (1 - v / hi) * ph] as const)
  useRise((p) => {
    groups.current.forEach((g, i) => {
      if (!g) return
      const q = Math.max(0, Math.min(1, p * 1.6 - (i / data.length) * 0.6))
      g.setAttribute('transform', `translate(0 ${6 + ph}) scale(1 ${q.toFixed(4)}) translate(0 ${-(6 + ph)})`)
    })
    if (lineRef.current) {
      lineRef.current.style.strokeDasharray = '1'
      lineRef.current.style.strokeDashoffset = String(1 - p)
    }
  }, TIMING.draw + 0.15, 0.06, 'power3.out')
  return (
    <div
      style={{ position: 'relative', width, height }}
      onPointerMove={(e) => {
        const { x } = pointerShare(e.currentTarget, e.clientX, e.clientY)
        const i = Math.floor((x * width - LEFT) / slot)
        setHover(i >= 0 && i < data.length ? i : null)
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <line className="ga-grid" x1={LEFT} x2={width} y1={6 + (ph * i) / 3} y2={6 + (ph * i) / 3} />
            <text className="ga-axis" x={LEFT - 8} y={6 + (ph * i) / 3 + 3.5} textAnchor="end">
              {format((hi * (3 - i)) / 3)}
            </text>
          </g>
        ))}
        {data.map((stack, i) => {
          let y = 6 + ph
          const x = LEFT + slot * (i + 0.5) - bw / 2
          return (
            <g
              key={i}
              ref={(el) => {
                groups.current[i] = el
              }}
              style={{ opacity: hover == null || hover === i ? 1 : 0.45, transition: 'opacity .2s' }}
            >
              {stack.map((v, j) => {
                const h = (v / hi) * ph
                y -= h
                const topmost = j === stack.length - 1
                return <rect key={j} x={x} y={y + (topmost ? 0 : 0)} width={bw} height={Math.max(0, h - 1.5)} rx={topmost ? 5 : 1.5} style={{ fill: colors[j] }} />
              })}
            </g>
          )
        })}
        {line && <path ref={lineRef} d={smooth(pts)} pathLength={1} fill="none" style={{ stroke: 'var(--ga-ink)' }} strokeWidth="2" strokeLinecap="round" />}
        {labels.map((l, i) =>
          data.length <= 8 || i % 2 === 1 ? (
            <text key={i} className="ga-axis" x={LEFT + slot * (i + 0.5)} y={height - 4} textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
      </svg>
      {hover != null && (
        <div className="ga-tip is-on" style={{ left: Math.min(LEFT + slot * (hover + 0.5) - 70, width - 150), top: -6 }}>
          <b>{labels[hover]}</b>
          <div className="ga-tip-row">
            <span className="ga-soft">Total</span>
            <span>{format(totals[hover])}</span>
          </div>
        </div>
      )}
    </div>
  )
}

/* ═════════════════ world heat map ═════════════════ */

export interface City {
  name: string
  lon: number
  lat: number
  users: number
}

const MAP_DOTS = landDots(2.25, false)
const W0 = -170
const LAT0 = 78
const LAT1 = -56

/** How busy each place is: users of nearby cities, faded with distance, on a log scale. */
function heatOf(cities: City[]) {
  const raw = MAP_DOTS.map(([lon, lat]) => {
    let s = 0
    for (const c of cities) {
      const dx = (lon - c.lon) * Math.cos((lat * Math.PI) / 180)
      const dy = lat - c.lat
      s += c.users * Math.exp(-(dx * dx + dy * dy) / (2 * 5.2 * 5.2))
    }
    return s
  })
  const max = Math.max(...raw)
  return raw.map((v) => Math.log1p((v / max) * 60) / Math.log1p(60))
}

const BUCKETS = [
  { at: 0, color: 'var(--ga-ink3)', opacity: 0.32, width: 2.6 },
  { at: 0.22, color: 'var(--ga-accent)', opacity: 0.55, width: 3 },
  { at: 0.45, color: 'var(--ga-accent)', opacity: 0.95, width: 3.3 },
  { at: 0.66, color: 'var(--ga-accent3)', opacity: 1, width: 3.6 },
  { at: 0.84, color: 'var(--ga-accent4)', opacity: 1, width: 4 },
]

export function HeatMap({ cities, width, height, format }: { cities: City[]; width: number; height: number; format: (c: City) => string }) {
  const { pace, delay } = useArrival()
  const X = (lon: number) => ((lon - W0) / 360) * width
  const Y = (lat: number) => ((LAT0 - lat) / (LAT0 - LAT1)) * height
  const paths = useMemo(() => {
    const heat = heatOf(cities)
    const out = BUCKETS.map(() => '')
    MAP_DOTS.forEach(([lon, lat], i) => {
      let b = 0
      for (let k = BUCKETS.length - 1; k >= 0; k--)
        if (heat[i] >= BUCKETS[k].at) {
          b = k
          break
        }
      out[b] += `M${X(lon).toFixed(1)} ${Y(lat).toFixed(1)}h.01`
    })
    return out
  }, [cities, width, height])
  const layers = useRef<(SVGPathElement | null)[]>([])
  const rings = useRef<(SVGCircleElement | null)[]>([])
  const [hover, setHover] = useState<number | null>(null)
  const total = cities.reduce((s, c) => s + c.users, 0)
  const top = [...cities].sort((a, b) => b.users - a.users).slice(0, 9)

  // land first, then the heat rises bucket by bucket, then every big city sends out one ring
  useLayoutEffect(() => {
    const tl = gsap.timeline({ delay: delay * pace })
    layers.current.forEach((l, k) => {
      if (l) tl.fromTo(l, { opacity: 0 }, { opacity: BUCKETS[k].opacity, duration: 0.32 * pace, ease: 'power2.out' }, k * 0.075 * pace)
    })
    rings.current.forEach((r, i) => {
      if (r) tl.fromTo(r, { attr: { r: 3 }, opacity: 0.9 }, { attr: { r: 26 }, opacity: 0, duration: 0.9 * pace, ease: 'power2.out' }, (0.34 + i * 0.04) * pace)
    })
    return () => {
      tl.kill()
    }
  }, [pace, delay])

  const h = hover == null ? null : cities[hover]
  return (
    <div
      style={{ position: 'relative', width, height }}
      onPointerMove={(e) => {
        const s = pointerShare(e.currentTarget, e.clientX, e.clientY)
        const px = s.x * width
        const py = s.y * height
        let best: number | null = null
        let bd = 24 * 24
        cities.forEach((c, i) => {
          const d = (X(c.lon) - px) ** 2 + (Y(c.lat) - py) ** 2
          if (d < bd) {
            bd = d
            best = i
          }
        })
        setHover(best)
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible" style={{ pointerEvents: 'none' }}>
        <defs>
          <radialGradient id="ga-heat-glow">
            <stop offset="0" style={{ stopColor: 'var(--ga-accent4)', stopOpacity: 0.55 }} />
            <stop offset="0.5" style={{ stopColor: 'var(--ga-accent3)', stopOpacity: 0.22 }} />
            <stop offset="1" style={{ stopColor: 'var(--ga-accent3)', stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        {top.map((c) => (
          <circle key={`g-${c.name}`} cx={X(c.lon)} cy={Y(c.lat)} r={10 + Math.sqrt(c.users) * 0.16} fill="url(#ga-heat-glow)" />
        ))}
        {paths.map((d, k) => (
          <path
            key={k}
            ref={(el) => {
              layers.current[k] = el
            }}
            d={d}
            style={{ stroke: BUCKETS[k].color, opacity: 0 }}
            strokeWidth={BUCKETS[k].width}
            strokeLinecap="round"
          />
        ))}
        {top.map((c, i) => (
          <circle
            key={`r-${c.name}`}
            ref={(el) => {
              rings.current[i] = el
            }}
            cx={X(c.lon)}
            cy={Y(c.lat)}
            r="3"
            fill="none"
            style={{ stroke: 'var(--ga-accent4)', opacity: 0 }}
            strokeWidth="1.4"
          />
        ))}
        {h && (
          <g>
            <circle cx={X(h.lon)} cy={Y(h.lat)} r="13" fill="none" style={{ stroke: 'var(--ga-ink)' }} strokeWidth="1.5" />
            <circle cx={X(h.lon)} cy={Y(h.lat)} r="4.5" style={{ fill: 'var(--ga-ink)' }} />
          </g>
        )}
      </svg>
      <div className="ga-tip" data-on={h ? '' : undefined} style={{ left: h ? Math.min(X(h.lon) + 18, width - 170) : 0, top: h ? Math.max(Y(h.lat) - 64, 0) : 0 }}>
        {h && (
          <>
            <b>{h.name}</b>
            <div className="ga-tip-row">
              <span className="ga-dot" style={{ background: 'var(--ga-accent3)' }} />
              <span className="ga-soft">Active users</span>
              <span>{format(h)}</span>
            </div>
            <div className="ga-tip-row">
              <span className="ga-dot" style={{ background: 'var(--ga-accent)' }} />
              <span className="ga-soft">Share</span>
              <span>{((h.users / total) * 100).toFixed(1)}%</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
