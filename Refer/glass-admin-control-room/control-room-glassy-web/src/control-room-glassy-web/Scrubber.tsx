import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import gsap from 'gsap'
import { RotateCcw } from './control-room-glassy-icons'
import { clamp, useDraw, useRoom } from './playhead'
import { write } from './charts'
import { FIRST, MOMENTS, MONTHS, MONTH_STARTS, SERIES, SPAN, TODAY, longDate, type Moment } from './series'

/** Width of the track with the sidebar open (it takes what the sidebar gives back), its height, and one day's bar. */
const TRACK = 700
const TALL = 30
const BAR = 4.6

const xOf = (day: number, track: number) => BAR / 2 + ((day - FIRST) / (SPAN - 1)) * (track - BAR)
/** The day under a pointer over the track. */
function dayAtPointer(track: HTMLElement, clientX: number) {
  const rect = track.getBoundingClientRect()
  const width = track.offsetWidth
  const px = ((clientX - rect.left) / rect.width) * width
  return FIRST + clamp((px - BAR / 2) / (width - BAR)) * (SPAN - 1)
}

const PEAK = Math.max(...SERIES.revenue.slice(FIRST))
const HEIGHTS = Array.from({ length: SPAN }, (_, i) => 3 + (SERIES.revenue[FIRST + i] / PEAK) * (TALL - 3))
const MONTH_MARKS = MONTH_STARTS.map((day, m) => ({ day, label: MONTHS[m] })).filter((m) => m.day > FIRST + 2 && m.day < TODAY - 2)

interface Props {
  /** The playhead is on today. */
  live: boolean
  onLive(): void
  /** Called while the playhead is being dragged, and once more when it is let go. */
  onScrub(day: number, done: boolean): void
}

/**
 * The timeline under the page: the last 90 days as a strip of daily revenue, a flag on each day that mattered, and
 * the playhead. Drag it (or use the arrow keys) and the whole page shows that day.
 */
export function Scrubber({ live, onLive, onScrub }: Props) {
  const { head, reduce } = useRoom()
  const track = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const lit = useRef<SVGRectElement>(null)
  const knob = useRef<HTMLSpanElement>(null)
  const bars = useRef<(SVGRectElement | null)[]>([])
  const months = useRef<(HTMLSpanElement | null)[]>([])
  const flags = useRef<(HTMLSpanElement | null)[]>([])
  const note = useRef<HTMLSpanElement>(null)
  const date = useRef<HTMLSpanElement>(null)
  const ago = useRef<HTMLSpanElement>(null)
  const bubble = useRef<HTMLSpanElement>(null)
  const grown = useRef(false)
  const dragging = useRef(false)
  /** The width the fixed parts were last laid out for. */
  const laid = useRef(0)
  const [near, setNear] = useState<Moment | null>(null)
  const nearId = useRef<string | null>(null)

  useDraw(
    (m, rise) => {
      const width = TRACK + head.stretch
      // the room changed (the sidebar opened or closed): every day moves to its new place
      if (laid.current !== width) {
        laid.current = width
        if (track.current) track.current.style.width = `${width}px`
        svg.current?.setAttribute('width', String(width))
        svg.current?.setAttribute('viewBox', `0 0 ${width} ${TALL}`)
        for (let i = 0; i < SPAN; i++) {
          const x = (xOf(FIRST + i, width) - BAR / 2).toFixed(2)
          bars.current[i]?.setAttribute('x', x)
          bars.current[i + SPAN]?.setAttribute('x', x)
        }
        MONTH_MARKS.forEach((month, i) => {
          const el = months.current[i]
          if (el) el.style.left = `${xOf(month.day, width).toFixed(1)}px`
        })
        MOMENTS.forEach((moment, i) => {
          const el = flags.current[i]
          if (el) el.style.left = `${xOf(moment.day, width).toFixed(1)}px`
          if (moment.id === nearId.current && note.current) note.current.style.left = `${xOf(moment.day, width).toFixed(1)}px`
        })
      }

      const px = xOf(m.day, width)
      lit.current?.setAttribute('width', px.toFixed(1))
      if (knob.current) knob.current.style.transform = `translateX(${px.toFixed(1)}px)`
      // the strip grows from the left once, when the page opens
      if (!grown.current) {
        HEIGHTS.forEach((tall, i) => {
          const h = tall * clamp(rise * 2.2 - (i / SPAN) * 1.2)
          for (const el of [bars.current[i], bars.current[i + SPAN]]) {
            el?.setAttribute('height', h.toFixed(1))
            el?.setAttribute('y', (TALL - h).toFixed(1))
          }
        })
        if (rise >= 1) grown.current = true
      }
      const day = Math.round(m.day)
      write(date.current, longDate(day))
      write(ago.current, day >= TODAY ? 'Live · updating' : `${TODAY - day} ${TODAY - day === 1 ? 'day' : 'days'} ago`)
      track.current?.setAttribute('aria-valuenow', String(day - FIRST))
      track.current?.setAttribute('aria-valuetext', longDate(day))
      const hit = MOMENTS.find((x) => Math.abs(x.day - m.day) < 1.6) ?? null
      if ((hit?.id ?? null) !== nearId.current) {
        nearId.current = hit?.id ?? null
        setNear(hit)
      }
    },
    { duration: 1.3, ease: 'power2.out' },
  )

  // the note of a flagged day opens beside the playhead when it reaches that day
  useLayoutEffect(() => {
    if (!near || !bubble.current || reduce) return
    const tween = gsap.fromTo(bubble.current, { x: near.day > TODAY - 20 ? 8 : -8, scale: 0.9, opacity: 0, filter: 'blur(6px)' }, { x: 0, scale: 1, opacity: 1, filter: 'blur(0px)', duration: 0.36, ease: 'power3.out', clearProps: 'filter' })
    return () => {
      tween.kill()
    }
  }, [near, reduce])

  const drag = (e: PointerEvent<HTMLDivElement>, done = false) => onScrub(dayAtPointer(e.currentTarget, e.clientX), done)
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -7, PageUp: 7 }[e.key]
    if (step) onScrub(Math.round(head.day) + step, true)
    else if (e.key === 'Home') onScrub(FIRST, true)
    else if (e.key === 'End') onLive()
    else return
    e.preventDefault()
  }
  const width = TRACK + head.stretch

  return (
    <footer className="crg-dock" data-live={live ? '1' : '0'}>
      <button type="button" className="crg-dock__live" onClick={onLive} disabled={live} aria-label={live ? 'Showing live figures' : 'Back to live'}>
        {live ? <span className="crg-dock__dot" /> : <RotateCcw size={13} strokeWidth={2.4} />}
        <span>{live ? 'Live' : 'Back to live'}</span>
      </button>

      <div
        ref={track}
        className="crg-track"
        style={{ width: TRACK }}
        role="slider"
        tabIndex={0}
        aria-label="Timeline: the day the page shows"
        aria-valuemin={0}
        aria-valuemax={SPAN - 1}
        data-part="track"
        onKeyDown={keys}
        onPointerDown={(e) => {
          dragging.current = true
          // keep following the pointer when it leaves the track (a pointer that cannot be captured is still followed while it is over it)
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            /* nothing to capture */
          }
          drag(e)
        }}
        onPointerMove={(e) => {
          if (dragging.current) drag(e)
        }}
        onPointerUp={(e) => {
          if (!dragging.current) return
          dragging.current = false
          drag(e, true)
        }}
        onPointerCancel={() => {
          dragging.current = false
        }}
      >
        <svg ref={svg} width={TRACK} height={TALL} viewBox={`0 0 ${TRACK} ${TALL}`} aria-hidden>
          <defs>
            <clipPath id="crg-track-lit">
              <rect ref={lit} x="0" y="0" height={TALL} />
            </clipPath>
          </defs>
          <g className="crg-track__dim">
            {HEIGHTS.map((_, i) => (
              <rect
                key={i}
                ref={(el) => {
                  bars.current[i] = el
                }}
                width={BAR}
                rx="1.6"
              />
            ))}
          </g>
          <g className="crg-track__lit" clipPath="url(#crg-track-lit)">
            {HEIGHTS.map((_, i) => (
              <rect
                key={i}
                ref={(el) => {
                  bars.current[i + SPAN] = el
                }}
                width={BAR}
                rx="1.6"
              />
            ))}
          </g>
        </svg>
        {MONTH_MARKS.map((month, i) => (
          <span
            key={month.label}
            ref={(el) => {
              months.current[i] = el
            }}
            className="crg-track__month"
          >
            {month.label}
          </span>
        ))}
        {MOMENTS.map((moment, i) => (
          <span
            key={moment.id}
            ref={(el) => {
              flags.current[i] = el
            }}
            className="crg-track__flag"
            data-tone={moment.tone}
            data-on={near?.id === moment.id ? '1' : '0'}
          />
        ))}
        {near && (
          <span ref={note} className="crg-track__note" data-tone={near.tone} data-edge={near.day > TODAY - 20 ? 'right' : 'middle'} style={{ left: xOf(near.day, width) }}>
            <span ref={bubble} className="crg-track__bubble">
              <b>{near.label}</b>
              <span>{near.note}</span>
            </span>
          </span>
        )}
        <span ref={knob} className="crg-track__head">
          <span className="crg-track__grip" />
        </span>
      </div>

      <div className="crg-dock__when">
        <span ref={date} className="crg-dock__date" />
        <span ref={ago} className="crg-dock__note" />
      </div>
    </footer>
  )
}
