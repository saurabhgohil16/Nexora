import { useId, useMemo, useRef, type ReactNode } from 'react'
import { clamp, useDraw } from './playhead'
import { TODAY, cohort, compact, sample, shortDate, signed, usd, type Metrics } from './series'

/** Small charts. Each one draws itself from the moment under the playhead (see `useDraw`). */

const cleanId = (id: string) => `crg${id.replace(/[^a-zA-Z0-9]/g, '')}`

/** Write a change in percent into a chip: "+18.4%", green up or red down. */
export function writeDelta(el: HTMLElement | null, percent: number, goodWhenDown = false) {
  if (!el) return
  const text = signed(percent)
  if (el.textContent !== text) el.textContent = text
  const tone = percent >= 0 !== goodWhenDown ? 'up' : 'down'
  if (el.dataset.tone !== tone) el.dataset.tone = tone
  const way = percent >= 0 ? 'rise' : 'fall'
  if (el.dataset.way !== way) el.dataset.way = way
}
export const write = (el: Element | null, text: string) => {
  if (el && el.textContent !== text) el.textContent = text
}

/** The last `span` days of a daily series as a small line that ends at the playhead. */
export function Spark({ series, color, width = 78, height = 28, span = 30, delay = 0 }: { series: number[]; color: string; width?: number; height?: number; span?: number; delay?: number }) {
  const line = useRef<SVGPathElement>(null)
  const area = useRef<SVGPathElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  const id = cleanId(useId())
  useDraw(
    (m, rise) => {
      let lo = Infinity
      let hi = -Infinity
      const values: number[] = []
      for (let j = 0; j < span; j++) {
        const v = sample(series, m.day - (span - 1 - j))
        values.push(v)
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
      const room = hi - lo || 1
      let d = ''
      let x = 0
      let y = 0
      values.forEach((v, j) => {
        x = 2 + (j / (span - 1)) * (width - 5)
        y = height - 3 - ((v - lo) / room) * (height - 7)
        d += `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
      })
      line.current?.setAttribute('d', d)
      line.current?.setAttribute('stroke-dashoffset', (1 - rise).toFixed(4))
      area.current?.setAttribute('d', `${d}L${x.toFixed(1)} ${height}L2 ${height}Z`)
      area.current?.setAttribute('opacity', (rise * rise).toFixed(3))
      dot.current?.setAttribute('cx', x.toFixed(1))
      dot.current?.setAttribute('cy', y.toFixed(1))
      dot.current?.setAttribute('opacity', rise > 0.96 ? '1' : '0')
    },
    { delay, duration: 1.1, ease: 'power2.inOut' },
  )
  return (
    <svg className="crg-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden style={{ color }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.34" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path ref={area} fill={`url(#${id})`} />
      <path ref={line} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" />
      <circle ref={dot} r="2.4" fill="currentColor" />
    </svg>
  )
}

/** The last seven days of a daily series as small bars; the last one is the day under the playhead. */
export function WeekBars({ series, color, width = 70, height = 30, delay = 0 }: { series: number[]; color: string; width?: number; height?: number; delay?: number }) {
  const bars = useRef<(SVGRectElement | null)[]>([])
  const step = width / 7
  useDraw(
    (m, rise) => {
      const values = [0, 1, 2, 3, 4, 5, 6].map((j) => sample(series, m.day - (6 - j)))
      const hi = Math.max(...values)
      values.forEach((v, j) => {
        const grown = clamp(rise * 1.7 - j * 0.1)
        const h = Math.max(2, (v / hi) * (height - 2) * grown)
        const bar = bars.current[j]
        bar?.setAttribute('height', h.toFixed(1))
        bar?.setAttribute('y', (height - h).toFixed(1))
      })
    },
    { delay, duration: 1 },
  )
  return (
    <svg className="crg-weekbars" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden style={{ color }}>
      {[0, 1, 2, 3, 4, 5, 6].map((j) => (
        <rect
          key={j}
          ref={(el) => {
            bars.current[j] = el
          }}
          x={j * step + 1.5}
          width={step - 3}
          rx="2"
          fill="currentColor"
          opacity={j === 6 ? 1 : 0.32}
        />
      ))}
    </svg>
  )
}

/** A small ring that fills to `value` of `full`. */
export function Ring({ value, full, color, size = 38, delay = 0 }: { value(m: Metrics): number; full: number; color: string; size?: number; delay?: number }) {
  const arc = useRef<SVGCircleElement>(null)
  const r = size / 2 - 4
  useDraw((m, rise) => arc.current?.setAttribute('stroke-dashoffset', (1 - clamp(value(m) / full) * rise).toFixed(4)), { delay, duration: 1.2 })
  return (
    <svg className="crg-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ color }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-2)" strokeWidth="4.5" />
      <circle ref={arc} cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  )
}

const PLAN_COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)']
const PLAN_LABELS = ['Pro', 'Team', 'Enterprise']

/** MRR by plan as a ring, with the figures beside it. */
export function PlanDonut({ delay = 0 }: { delay?: number }) {
  const arcs = useRef<(SVGCircleElement | null)[]>([])
  const values = useRef<(HTMLSpanElement | null)[]>([])
  const parts = useRef<(HTMLSpanElement | null)[]>([])
  const total = useRef<HTMLSpanElement>(null)
  const size = 118
  const r = 46
  const gap = 0.014
  useDraw(
    (m, rise) => {
      let from = 0
      m.byPlan.forEach((v, i) => {
        const share = v / m.mrr
        const length = Math.max(0, share * rise - (share > 0.004 ? gap : 0))
        const arc = arcs.current[i]
        arc?.setAttribute('stroke-dasharray', `${length.toFixed(4)} ${(1 - length).toFixed(4)}`)
        arc?.setAttribute('stroke-dashoffset', (-from * rise).toFixed(4))
        arc?.setAttribute('opacity', share > 0.004 ? '1' : '0')
        from += share
        write(values.current[i], usd(v * rise))
        write(parts.current[i], `${(share * 100).toFixed(1)}%`)
      })
      write(total.current, `$${compact(m.mrr * rise)}`)
    },
    { delay, duration: 1.3, ease: 'power3.inOut' },
  )
  return (
    <div className="crg-donut">
      <div className="crg-donut__ring">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-2)" strokeWidth="13" />
          {PLAN_COLORS.map((color, i) => (
            <circle
              key={i}
              ref={(el) => {
                arcs.current[i] = el
              }}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="13"
              pathLength={1}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ))}
        </svg>
        <span className="crg-donut__middle">
          <span ref={total} className="crg-donut__total" />
          <span className="crg-donut__label">MRR</span>
        </span>
      </div>
      <ul className="crg-legend">
        {PLAN_LABELS.map((label, i) => (
          <li key={label} className="crg-legend__row">
            <span className="crg-legend__dot" style={{ background: PLAN_COLORS[i] }} />
            <span className="crg-legend__name">{label}</span>
            <span
              className="crg-legend__value"
              ref={(el) => {
                values.current[i] = el
              }}
            />
            <span
              className="crg-legend__part"
              ref={(el) => {
                parts.current[i] = el
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Weeks the cohort table shows, and the day each cohort joined. */
const COHORTS = 6
const WEEKS = 8
const cohortStart = (row: number) => TODAY - 6 - (COHORTS - 1 - row) * 7

/**
 * Retention by weekly cohort: each row is the people who joined in one week, each column a week later. A cell only
 * exists once that week has happened, so the table fills (and empties) with the playhead.
 */
export function CohortGrid({ delay = 0 }: { delay?: number }) {
  const cells = useRef<(HTMLSpanElement | null)[]>([])
  useDraw(
    (m, rise) => {
      for (let row = 0; row < COHORTS; row++) {
        const start = cohortStart(row)
        for (let week = 0; week < WEEKS; week++) {
          const cell = cells.current[row * WEEKS + week]
          if (!cell) continue
          // lit one after the other, along the diagonals
          const lit = clamp(rise * (COHORTS + WEEKS + 3) - (row + week))
          const there = clamp((m.day - (start + week * 7)) / 1.5 + 0.5) * lit
          const value = cohort(start, week)
          cell.style.setProperty('--there', there.toFixed(3))
          cell.style.setProperty('--heat', (0.1 + value * 0.9).toFixed(3))
          write(cell, there > 0.5 ? String(Math.round(value * 100)) : '')
        }
      }
    },
    { delay, duration: 1.5, ease: 'none' },
  )
  return (
    <div className="crg-cohorts" role="table" aria-label="Retention by weekly cohort, in percent">
      <div className="crg-cohorts__head" role="row">
        <span />
        {Array.from({ length: WEEKS }, (_, week) => (
          <span key={week} role="columnheader">
            W{week}
          </span>
        ))}
      </div>
      {Array.from({ length: COHORTS }, (_, row) => (
        <div key={row} className="crg-cohorts__row" role="row">
          <span className="crg-cohorts__name" role="rowheader">
            {shortDate(cohortStart(row))}
          </span>
          {Array.from({ length: WEEKS }, (_, week) => (
            <span
              key={week}
              className="crg-cohorts__cell"
              role="cell"
              ref={(el) => {
                cells.current[row * WEEKS + week] = el
              }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

const STEPS = [
  { id: 'fresh', label: 'New', sign: 1 },
  { id: 'expansion', label: 'Expansion', sign: 1 },
  { id: 'contraction', label: 'Contraction', sign: -1 },
  { id: 'churned', label: 'Churn', sign: -1 },
  { id: 'net', label: 'Net new', sign: 0 },
] as const

/** MRR movement over 30 days as a waterfall: what came in, what went out, what is left. */
export function Waterfall({ width = 372, height = 132, delay = 0 }: { width?: number; height?: number; delay?: number }) {
  const bars = useRef<(SVGRectElement | null)[]>([])
  const links = useRef<(SVGLineElement | null)[]>([])
  const labels = useRef<(SVGTextElement | null)[]>([])
  const top = 18
  const base = height - 20
  const step = width / STEPS.length
  const bar = 40
  useDraw(
    (m, rise) => {
      const mv = m.movement
      const peak = Math.max(mv.fresh + mv.expansion, 1)
      const scale = (base - top) / peak
      let level = 0
      STEPS.forEach((s, i) => {
        const value = mv[s.id]
        const grown = clamp(rise * 3.4 - i * 0.6)
        const from = s.sign === 0 ? 0 : level
        const to = s.sign === 0 ? value : level + s.sign * value
        const shown = from + (to - from) * grown
        const y1 = base - Math.max(from, shown) * scale
        const h = Math.max(1.5, Math.abs(shown - from) * scale)
        bars.current[i]?.setAttribute('y', y1.toFixed(1))
        bars.current[i]?.setAttribute('height', h.toFixed(1))
        const label = labels.current[i]
        if (label) {
          label.setAttribute('y', (y1 - 5).toFixed(1))
          label.setAttribute('opacity', grown.toFixed(2))
          write(label, `${s.sign < 0 ? '−' : s.sign > 0 ? '+' : ''}$${compact(Math.abs(value) * grown)}`)
        }
        if (s.sign !== 0) level = to
        const link = links.current[i]
        if (link) {
          const y = base - shown * scale
          link.setAttribute('y1', y.toFixed(1))
          link.setAttribute('y2', y.toFixed(1))
          link.setAttribute('opacity', (grown * 0.9).toFixed(2))
        }
      })
    },
    { delay, duration: 1.5, ease: 'power2.out' },
  )
  return (
    <svg className="crg-waterfall" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="MRR movement over 30 days">
      <line x1="0" x2={width} y1={base} y2={base} stroke="var(--hair-2)" />
      {STEPS.map((s, i) => {
        const x = i * step + (step - bar) / 2
        return (
          <g key={s.id}>
            {i < STEPS.length - 2 && (
              <line
                ref={(el) => {
                  links.current[i] = el
                }}
                x1={x + bar}
                x2={x + step}
                stroke="var(--ink-3)"
                strokeDasharray="2 3"
              />
            )}
            <rect
              ref={(el) => {
                bars.current[i] = el
              }}
              x={x}
              width={bar}
              rx="5"
              className="crg-waterfall__bar"
              data-kind={s.sign > 0 ? 'in' : s.sign < 0 ? 'out' : 'net'}
            />
            <text
              ref={(el) => {
                labels.current[i] = el
              }}
              x={x + bar / 2}
              textAnchor="middle"
              className="crg-waterfall__value"
            />
            <text x={x + bar / 2} y={height - 5} textAnchor="middle" className="crg-waterfall__name">
              {s.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export interface RankRow {
  id: string
  label: string
  tag?: string
  color: string
}

/**
 * Ranked bars: a share of one total per row (plans, products, regions, segments). `shares(m)` answers in the
 * order of `rows`; `total(m)` is what the shares are of; `text` formats a row's figure.
 */
export function RankBars({ rows, shares, total, text = usd, delay = 0, dense = false, children }: { rows: RankRow[]; shares(m: Metrics): number[]; total(m: Metrics): number; text?(n: number): string; delay?: number; dense?: boolean; children?: ReactNode }) {
  const fills = useRef<(HTMLSpanElement | null)[]>([])
  const values = useRef<(HTMLSpanElement | null)[]>([])
  const parts = useRef<(HTMLSpanElement | null)[]>([])
  const top = useMemo(() => ({ v: 1 }), [])
  useDraw(
    (m, rise) => {
      const list = shares(m)
      const all = total(m)
      top.v = Math.max(...list)
      list.forEach((share, i) => {
        const grown = clamp(rise * 1.8 - i * 0.12)
        const fill = fills.current[i]
        if (fill) fill.style.transform = `scaleX(${((share / top.v) * grown).toFixed(4)})`
        write(values.current[i], text(share * all * grown))
        write(parts.current[i], `${(share * 100).toFixed(1)}%`)
      })
    },
    { delay, duration: 1.2 },
  )
  return (
    <ul className="crg-rank" data-dense={dense ? '1' : '0'}>
      {rows.map((row, i) => (
        <li key={row.id} className="crg-rank__row">
          <span className="crg-rank__name">
            {row.tag && <span className="crg-rank__tag">{row.tag}</span>}
            {row.label}
          </span>
          <span
            className="crg-rank__value"
            ref={(el) => {
              values.current[i] = el
            }}
          />
          <span
            className="crg-rank__part"
            ref={(el) => {
              parts.current[i] = el
            }}
          />
          <span className="crg-rank__track">
            <span
              className="crg-rank__fill"
              style={{ background: row.color }}
              ref={(el) => {
                fills.current[i] = el
              }}
            />
          </span>
        </li>
      ))}
      {children}
    </ul>
  )
}
