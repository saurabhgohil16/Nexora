import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { clamp, lerp, useDraw, useRoom } from './playhead'
import { write } from './charts'
import { MONTHS, MONTH_STARTS, PAST_YEARS, SERIES, TODAY, collected, sample, shortDate, tick, usd, yearToDate, type Metrics } from './series'

export type Period = 'daily' | 'monthly' | 'yearly'
export const PERIODS: { id: Period; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
]

/** Width with the sidebar open; the chart takes whatever the sidebar gives back on top of it. */
const WIDTH = 588
const H = 132
const TOP = 20
const BASE = H - 20
const LEFT = 38
/** Bars on the page: the most any period needs. Fewer are needed for months and years; the rest fold away. */
const POOL = 30

interface Shape {
  values: number[]
  labels: string[]
  /** A round figure above the tallest bar: the top of the axis. */
  top: number
}

function round(v: number) {
  const unit = 10 ** Math.floor(Math.log10(v))
  return Math.ceil(v / (unit / 2)) * (unit / 2)
}

/** The top of the yearly axis: fixed, so the bars do not rescale while the playhead moves. */
const YEAR_TOP = round(Math.max(...PAST_YEARS.map((y) => y.revenue), yearToDate(TODAY)))

function shapeOf(period: Period, m: Metrics): Shape {
  if (period === 'daily') {
    const values = Array.from({ length: 30 }, (_, j) => sample(SERIES.revenue, m.day - (29 - j)) + (j === 29 ? m.revenueToday - sample(SERIES.revenue, m.day) : 0))
    return { values, labels: values.map((_, j) => (j % 5 === 4 ? shortDate(m.day - (29 - j)) : '')), top: 8000 }
  }
  if (period === 'monthly') {
    const values = MONTH_STARTS.map((from, k) => collected(from, (MONTH_STARTS[k + 1] ?? TODAY + 1) - 1, m.day))
    return { values, labels: MONTHS, top: 150000 }
  }
  const values = [...PAST_YEARS.map((y) => y.revenue), yearToDate(m.day)]
  return { values, labels: [...PAST_YEARS.map((y) => y.label), '2026'], top: YEAR_TOP }
}

/** Where bar `i` of the pool sits when `n` bars are in use across `width` (the last bars of the pool are the ones in use). */
function slot(i: number, n: number, width: number) {
  const j = i - (POOL - n)
  const step = (width - LEFT) / n
  const bar = Math.min(step * 0.64, 58)
  if (j < 0) return { x: LEFT, width: 0, j }
  return { x: LEFT + j * step + (step - bar) / 2, width: bar, j }
}

/**
 * Money collected per day, month or year. The same bars serve all three: changing the period re-forms them (the
 * newest stay on the right and widen, the others fold away to the left), and the bar on the right is always the
 * one the playhead is in, growing as the playhead moves through it.
 */
export function PeriodBars({ period, delay = 0 }: { period: Period; delay?: number }) {
  const { head, reduce } = useRoom()
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const lines = useRef<(SVGLineElement | null)[]>([])
  const bars = useRef<(SVGRectElement | null)[]>([])
  const tag = useRef<HTMLSpanElement>(null)
  const names = useRef<HTMLDivElement>(null)
  const axis = useRef<(SVGTextElement | null)[]>([])
  /** The period it is leaving, the one it is going to, and how far along (0 → 1). */
  const morph = useRef({ from: period, to: period, t: 1 })
  const riseNow = useRef(0)
  /** The width the fixed parts were last laid out for. */
  const laid = useRef(0)

  const paint = (m: Metrics, rise: number) => {
    riseNow.current = rise
    const width = WIDTH + head.stretch
    const { from, to, t } = morph.current
    const a = shapeOf(from, m)
    const b = shapeOf(to, m)
    const na = a.values.length
    const nb = b.values.length

    if (laid.current !== width) {
      laid.current = width
      if (box.current) box.current.style.width = `${width}px`
      svg.current?.setAttribute('width', String(width))
      svg.current?.setAttribute('viewBox', `0 0 ${width} ${H}`)
      lines.current.forEach((line) => line?.setAttribute('x2', String(width)))
    }
    // the names sit under their bars, wherever those are now
    if (names.current)
      for (const el of Array.from(names.current.children) as HTMLElement[]) {
        const j = Number(el.dataset.slot)
        const s = slot(POOL - nb + j, nb, width)
        el.style.left = `${(s.x + s.width / 2).toFixed(1)}px`
      }

    for (let i = 0; i < POOL; i++) {
      const sa = slot(i, na, width)
      const sb = slot(i, nb, width)
      const ha = sa.j < 0 ? 0 : (a.values[sa.j] / a.top) * (BASE - TOP)
      const hb = sb.j < 0 ? 0 : (b.values[sb.j] / b.top) * (BASE - TOP)
      const grown = clamp(rise * 2 - ((i - (POOL - nb)) / nb) * 0.9)
      const h = Math.max(0, lerp(ha, hb, t) * grown)
      const bar = lerp(sa.width, sb.width, t)
      const el = bars.current[i]
      el?.setAttribute('x', lerp(sa.x, sb.x, t).toFixed(1))
      el?.setAttribute('width', Math.max(0, bar).toFixed(1))
      el?.setAttribute('y', (BASE - h).toFixed(1))
      el?.setAttribute('height', h.toFixed(1))
      el?.setAttribute('rx', Math.min(5, bar / 2.4).toFixed(1))
    }
    if (tag.current) {
      const live = m.day > TODAY - 0.5
      write(tag.current.firstElementChild, to === 'daily' ? (live ? 'Today' : shortDate(m.day)) : `${b.labels[nb - 1]} ${live ? 'so far' : `to ${shortDate(m.day)}`}`)
      write(tag.current.lastElementChild, usd(b.values[nb - 1] * clamp(rise * 1.4)))
    }
    for (let i = 1; i <= 2; i++) write(axis.current[i], tick((b.top * i) / 2))
    // the dates under daily bars move with the playhead
    if (to === 'daily' && names.current) Array.from(names.current.children).forEach((el, k) => write(el, shortDate(m.day - (25 - k * 5))))
  }
  useDraw(paint, { delay, duration: 1.2 })

  // a new period: the bars re-form, the names under them change
  const shown = useRef(period)
  useLayoutEffect(() => {
    if (shown.current === period) return
    morph.current = { from: shown.current, to: period, t: 0 }
    shown.current = period
    const redraw = () => paint(head.metrics, riseNow.current)
    redraw()
    if (reduce) {
      morph.current.t = 1
      redraw()
      return
    }
    const tween = gsap.to(morph.current, { t: 1, duration: 0.75, ease: 'power3.inOut', onUpdate: redraw })
    if (names.current) gsap.fromTo(names.current, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.4, delay: 0.3, ease: 'power2.out' })
    return () => {
      tween.progress(1).kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, reduce])

  const labels = shapeOf(period, head.metrics).labels
  return (
    <div ref={box} className="crg-bars" style={{ width: WIDTH, height: H }}>
      <svg ref={svg} width={WIDTH} height={H} viewBox={`0 0 ${WIDTH} ${H}`} role="img" aria-label={`Revenue, ${period}`}>
        {[0, 1, 2].map((i) => {
          const y = BASE - (i / 2) * (BASE - TOP)
          return (
            <g key={i}>
              <line
                ref={(el) => {
                  lines.current[i] = el
                }}
                x1={LEFT}
                x2={WIDTH}
                y1={y}
                y2={y}
                className="crg-grid"
                data-base={i === 0 ? '1' : '0'}
              />
              <text
                ref={(el) => {
                  axis.current[i] = el
                }}
                x={LEFT - 8}
                y={y + 3.5}
                textAnchor="end"
                className="crg-axis"
              >
                {i === 0 ? '$0' : ''}
              </text>
            </g>
          )
        })}
        {Array.from({ length: POOL }, (_, i) => (
          <rect
            key={i}
            ref={(el) => {
              bars.current[i] = el
            }}
            className="crg-bars__bar"
            data-now={i === POOL - 1 ? '1' : '0'}
          />
        ))}
      </svg>
      <div ref={names} key={period} className="crg-bars__names">
        {labels.map((label, j) =>
          label ? (
            <span key={j} data-slot={j} data-now={j === labels.length - 1 ? '1' : '0'}>
              {period === 'daily' ? null : label}
            </span>
          ) : null,
        )}
      </div>
      <span ref={tag} className="crg-bars__tag" aria-hidden>
        <span />
        <b />
      </span>
    </div>
  )
}
