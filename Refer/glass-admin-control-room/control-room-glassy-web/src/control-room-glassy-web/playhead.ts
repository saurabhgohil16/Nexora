import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { FIRST, TODAY, metricsAt, noLive, type Live, type Metrics } from './series'

/**
 * The moment the whole page is showing.
 *
 * One number (a day of the series, also between two days) and whatever arrived live on top of it. Every figure,
 * chart, list and the map subscribe and redraw themselves from the same `Metrics`, so they cannot disagree:
 * dragging the timeline, a live event and the opening all go through the same call.
 */
export interface Playhead {
  readonly day: number
  readonly metrics: Metrics
  /** Width the folded sidebar has given back to the page, in px (0 while it is open). */
  readonly stretch: number
  setStretch(px: number): void
  /** What arrived since the page was opened. Change it, then call `refresh()`. */
  live: Live
  set(day: number): void
  refresh(): void
  subscribe(fn: (metrics: Metrics) => void): () => void
}

export function createPlayhead(): Playhead {
  let day = TODAY
  let live = noLive()
  let stretch = 0
  let metrics = metricsAt(day, live)
  const subscribers = new Set<(metrics: Metrics) => void>()
  const publish = () => {
    metrics = metricsAt(day, live)
    subscribers.forEach((fn) => fn(metrics))
  }
  return {
    get day() {
      return day
    },
    get metrics() {
      return metrics
    },
    get stretch() {
      return stretch
    },
    setStretch(px) {
      stretch = px
      subscribers.forEach((fn) => fn(metrics))
    },
    get live() {
      return live
    },
    set live(next: Live) {
      live = next
    },
    set(next) {
      day = Math.min(TODAY, Math.max(FIRST, next))
      publish()
    },
    refresh: publish,
    subscribe(fn) {
      subscribers.add(fn)
      return () => {
        subscribers.delete(fn)
      }
    },
  }
}

export interface Room {
  head: Playhead
  /** The person prefers reduced motion: nothing draws itself in, figures change in place. */
  reduce: boolean
}
export const RoomContext = createContext<Room>(null!)
export const useRoom = () => useContext(RoomContext)

interface Rise {
  /** Seconds before this piece starts to draw itself in. */
  delay?: number
  duration?: number
  ease?: string
}

/**
 * Keep a piece of the page drawn.
 *
 * `draw(metrics, rise)` is called whenever the moment or the live figures change, and on every frame while the
 * piece draws itself in after mounting (`rise` goes 0 → 1 once). It should write straight to the DOM; React does
 * not re-render. Pass `deps` to redraw when something else it reads changes.
 */
export function useDraw(draw: (metrics: Metrics, rise: number) => void, { delay = 0, duration = 1.1, ease = 'power3.out' }: Rise = {}, deps: unknown[] = []) {
  const { head, reduce } = useRoom()
  const fn = useRef(draw)
  fn.current = draw
  const rise = useRef({ v: 0 })

  useLayoutEffect(() => {
    const paint = () => fn.current(head.metrics, rise.current.v)
    const stop = head.subscribe(paint)
    let tween: gsap.core.Tween | undefined
    if (reduce) rise.current.v = 1
    else tween = gsap.to(rise.current, { v: 1, duration, delay, ease, onUpdate: paint })
    paint()
    return () => {
      stop()
      tween?.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head, reduce])

  useLayoutEffect(() => {
    fn.current(head.metrics, rise.current.v)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * A critically damped spring as an ease: it starts from rest, never overshoots and settles softly.
 * Use it with a duration of about 1.35 × the response you want (0.68 s for a 0.5 s response).
 */
export const settle = (p: number) => {
  const x = p * 8.5
  return p >= 1 ? 1 : (1 - (1 + x) * Math.exp(-x)) / (1 - 9.5 * Math.exp(-8.5))
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
