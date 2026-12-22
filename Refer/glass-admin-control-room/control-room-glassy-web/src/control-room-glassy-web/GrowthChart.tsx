import { useMemo, useRef, type PointerEvent } from 'react'
import { useDraw, useRoom } from './playhead'
import { write } from './charts'
import { FIRST, MOMENTS, MONTHS, MONTH_STARTS, SERIES, SPAN, TODAY, count, sample, shortDate, usd } from './series'

/** Width with the sidebar open; the chart takes whatever the sidebar gives back on top of it. */
const WIDTH = 508
const H = 348
const LEFT = 40
/** Room right of the plot for the second axis. */
const EDGE = 42
const TOP = 40
const FLOOR = H - 24
const LINES = 4
/** Width of the plot at rest: the lines are drawn for it once and stretched from there. */
const PLOT = WIDTH - EDGE - LEFT

const share = (day: number) => (day - FIRST) / (SPAN - 1)

/**
 * Revenue per day (the filled line, left axis) and active users (the thin line, right axis) over the timeline,
 * with a flag on each day that mattered. The lines are solid up to the playhead and faint after it, and a reading
 * rides on the playhead. Press and drag on the chart to move the playhead from here.
 */
export function GrowthChart({ delay = 0 }: { delay?: number }) {
  const { head } = useRoom()
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const cut = useRef<SVGRectElement>(null)
  const rule = useRef<SVGLineElement>(null)
  const after = useRef<SVGGElement>(null)
  const stretched = useRef<(SVGGElement | null)[]>([])
  const people = useRef<SVGGElement>(null)
  const months = useRef<(SVGTextElement | null)[]>([])
  const dots = useRef<(SVGCircleElement | null)[]>([])
  const tip = useRef<HTMLDivElement>(null)
  const texts = useRef<(HTMLSpanElement | null)[]>([])
  const flags = useRef<(HTMLSpanElement | null)[]>([])
  /** The width the fixed parts were last laid out for. */
  const laid = useRef(0)

  const geo = useMemo(() => {
    const days = Array.from({ length: SPAN }, (_, i) => FIRST + i)
    const top = Math.ceil(Math.max(...days.map((d) => SERIES.revenueSmooth[d])) / 2000) * 2000
    const lo = Math.floor(Math.min(...days.map((d) => SERIES.activeSmooth[d])) / 2000) * 2000
    const hi = Math.ceil(Math.max(...days.map((d) => SERIES.activeSmooth[d])) / 2000) * 2000
    const money = (v: number) => FLOOR - (v / top) * (FLOOR - TOP)
    const persons = (v: number) => FLOOR - ((v - lo) / (hi - lo)) * (FLOOR - TOP)
    const at = (d: number) => LEFT + share(d) * PLOT
    const path = (list: number[], y: (v: number) => number) => days.map((d, i) => `${i ? 'L' : 'M'}${at(d).toFixed(1)} ${y(list[d]).toFixed(1)}`).join('')
    const revenue = path(SERIES.revenueSmooth, money)
    return {
      top,
      lo,
      hi,
      money,
      persons,
      revenue,
      area: `${revenue}L${LEFT + PLOT} ${FLOOR}L${LEFT} ${FLOOR}Z`,
      active: path(SERIES.activeSmooth, persons),
      months: MONTH_STARTS.map((day, m) => ({ day, label: MONTHS[m] })).filter((m) => m.day > FIRST + 3 && m.day < TODAY - 3),
    }
  }, [])

  useDraw(
    (m, rise) => {
      const width = WIDTH + head.stretch
      const plot = width - EDGE - LEFT
      const x = (day: number) => LEFT + share(day) * plot

      // the room changed (the sidebar opened or closed): the lines stretch, everything that is not a line is moved
      if (laid.current !== width) {
        laid.current = width
        if (box.current) box.current.style.width = `${width}px`
        svg.current?.setAttribute('width', String(width))
        svg.current?.setAttribute('viewBox', `0 0 ${width} ${H}`)
        const scale = `translate(${LEFT} 0) scale(${(plot / PLOT).toFixed(5)} 1) translate(${-LEFT} 0)`
        stretched.current.forEach((g) => g?.setAttribute('transform', scale))
        people.current?.setAttribute('transform', `translate(${head.stretch.toFixed(1)} 0)`)
        geo.months.forEach((month, i) => months.current[i]?.setAttribute('x', x(month.day).toFixed(1)))
        MOMENTS.forEach((moment, i) => {
          const flag = flags.current[i]
          if (flag) flag.style.left = `${x(moment.day).toFixed(1)}px`
        })
      }

      // while the chart draws itself in, the reading rides on the end of the line
      const day = Math.min(m.day, FIRST + rise * (SPAN - 1))
      const px = x(day)
      cut.current?.setAttribute('width', Math.max(0, px - LEFT + 0.6).toFixed(1))
      rule.current?.setAttribute('x1', px.toFixed(1))
      rule.current?.setAttribute('x2', px.toFixed(1))
      after.current?.setAttribute('opacity', (rise * rise * rise).toFixed(3))
      const revenue = sample(SERIES.revenueSmooth, day)
      const active = sample(SERIES.activeSmooth, day)
      const ys = [geo.money(revenue), geo.persons(active)]
      dots.current.forEach((dot, i) => {
        dot?.setAttribute('cx', px.toFixed(1))
        dot?.setAttribute('cy', ys[i % 2].toFixed(1))
      })
      if (tip.current) {
        tip.current.style.transform = `translateX(${px.toFixed(1)}px)`
        const side = px > width - 150 ? 'left' : 'right'
        if (tip.current.dataset.side !== side) tip.current.dataset.side = side
      }
      write(texts.current[0], day > TODAY - 0.5 ? 'Today' : shortDate(day))
      write(texts.current[1], usd(revenue))
      write(texts.current[2], count(active))
      MOMENTS.forEach((moment, i) => {
        const on = Math.abs(moment.day - day) < 1.4 ? '1' : '0'
        const flag = flags.current[i]
        if (flag && flag.dataset.on !== on) flag.dataset.on = on
      })
    },
    { delay, duration: 1.6, ease: 'power2.inOut' },
  )

  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const rect = box.current!.getBoundingClientRect()
    const width = WIDTH + head.stretch
    const px = ((e.clientX - rect.left) / rect.width) * width
    head.set(FIRST + Math.min(1, Math.max(0, (px - LEFT) / (width - EDGE - LEFT))) * (SPAN - 1))
  }
  const keep = (i: number) => (el: SVGGElement | null) => {
    stretched.current[i] = el
  }

  return (
    <div
      ref={box}
      className="crg-growth"
      style={{ width: WIDTH, height: H }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        scrub(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e)
      }}
      onPointerUp={() => head.set(Math.round(head.day))}
    >
      <svg ref={svg} width={WIDTH} height={H} viewBox={`0 0 ${WIDTH} ${H}`} role="img" aria-label="Revenue per day and active users over the last 90 days">
        <defs>
          <linearGradient id="crg-growth-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--c1)" stopOpacity="0.42" />
            <stop offset="0.7" stopColor="var(--c1)" stopOpacity="0.06" />
            <stop offset="1" stopColor="var(--c1)" stopOpacity="0" />
          </linearGradient>
          <clipPath id="crg-growth-cut">
            <rect ref={cut} x={LEFT - 0.6} y="0" height={H} />
          </clipPath>
        </defs>

        {/* everything in these groups is drawn for the width at rest and stretched sideways; strokes keep their weight */}
        <g ref={keep(0)}>
          {Array.from({ length: LINES + 1 }, (_, i) => {
            const y = FLOOR - (i / LINES) * (FLOOR - TOP)
            return <line key={i} x1={LEFT} x2={LEFT + PLOT} y1={y} y2={y} className="crg-grid" data-base={i === 0 ? '1' : '0'} vectorEffect="non-scaling-stroke" />
          })}
          {MOMENTS.map((moment) => {
            const at = LEFT + share(moment.day) * PLOT
            return <line key={moment.id} x1={at} x2={at} y1={TOP - 12} y2={FLOOR} className="crg-growth__flagline" data-tone={moment.tone} vectorEffect="non-scaling-stroke" />
          })}
        </g>
        {Array.from({ length: LINES + 1 }, (_, i) => (
          <text key={i} x={LEFT - 8} y={FLOOR - (i / LINES) * (FLOOR - TOP) + 3.5} textAnchor="end" className="crg-axis">
            {i === 0 ? '$0' : `$${(geo.top * i) / LINES / 1000}k`}
          </text>
        ))}
        <g ref={people}>
          {Array.from({ length: LINES + 1 }, (_, i) => (
            <text key={i} x={LEFT + PLOT + 8} y={FLOOR - (i / LINES) * (FLOOR - TOP) + 3.5} className="crg-axis" data-tone="people">
              {`${(geo.lo + ((geo.hi - geo.lo) * i) / LINES) / 1000}k`}
            </text>
          ))}
        </g>
        {geo.months.map((m, i) => (
          <text
            key={m.label}
            ref={(el) => {
              months.current[i] = el
            }}
            x={LEFT + share(m.day) * PLOT}
            y={H - 6}
            textAnchor="middle"
            className="crg-axis"
          >
            {m.label} 1
          </text>
        ))}

        <g ref={after} className="crg-growth__after">
          <g ref={keep(1)}>
            <path d={geo.revenue} fill="none" stroke="var(--c1)" strokeWidth="1.4" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <path d={geo.active} fill="none" stroke="var(--c2)" strokeWidth="1.2" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
          </g>
        </g>
        <g clipPath="url(#crg-growth-cut)">
          <g ref={keep(2)}>
            <path d={geo.area} fill="url(#crg-growth-fill)" />
            <path d={geo.revenue} className="crg-growth__line" stroke="currentColor" strokeWidth="2.2" style={{ color: 'var(--c1)' }} vectorEffect="non-scaling-stroke" />
            <path d={geo.active} className="crg-growth__line" stroke="currentColor" strokeWidth="1.7" style={{ color: 'var(--c2)' }} vectorEffect="non-scaling-stroke" />
          </g>
        </g>

        <line ref={rule} y1={TOP - 14} y2={FLOOR} className="crg-growth__rule" />
        {['var(--c1)', 'var(--c2)'].map((color, i) => (
          <g key={color} style={{ color }}>
            <circle
              ref={(el) => {
                dots.current[i + 2] = el
              }}
              r="7.5"
              fill="currentColor"
              opacity="0.2"
            />
            <circle
              ref={(el) => {
                dots.current[i] = el
              }}
              r="3.6"
              fill="var(--card)"
              stroke="currentColor"
              strokeWidth="2.2"
            />
          </g>
        ))}
      </svg>

      {MOMENTS.map((moment, i) => (
        <span
          key={moment.id}
          ref={(el) => {
            flags.current[i] = el
          }}
          className="crg-growth__flag"
          data-tone={moment.tone}
          style={{ left: LEFT + share(moment.day) * PLOT }}
        >
          {moment.short}
        </span>
      ))}

      <div ref={tip} className="crg-growth__tip" aria-hidden>
        <div className="crg-growth__card">
          <span
            className="crg-growth__date"
            ref={(el) => {
              texts.current[0] = el
            }}
          />
          <span className="crg-growth__read">
            <i style={{ background: 'var(--c1)' }} />
            <span
              ref={(el) => {
                texts.current[1] = el
              }}
            />
          </span>
          <span className="crg-growth__read">
            <i style={{ background: 'var(--c2)' }} />
            <span
              ref={(el) => {
                texts.current[2] = el
              }}
            />
          </span>
        </div>
      </div>
    </div>
  )
}
