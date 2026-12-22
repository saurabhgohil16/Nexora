import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from 'react'
import gsap from 'gsap'

export interface WheelsHandle {
  /** Roll to a value. Call it as often as you like: the wheels chase the latest one. */
  set(value: number): void
}

interface Props {
  ref?: Ref<WheelsHandle>
  /** Most whole-number figures it will ever show (wheels that are not needed yet stay hidden). */
  digits: number
  decimals?: 0 | 1 | 2
  prefix?: string
  suffix?: string
  /** Shown before the first `set`. */
  value?: number
  reduce?: boolean
  /** A named look from the stylesheet (`data-look`). */
  look?: string
}

const STRIP = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

/**
 * A counter made of wheels, like a mechanical odometer.
 *
 * Its position is one number: the units wheel turns with it continuously, and each wheel above turns only while
 * the one below passes from 9 to 0. So a small change rolls one wheel, a large one spins the low wheels (they blur
 * while they are too fast to read) and carries happen on the right frame. The shown number chases the target and
 * always comes to rest on a whole figure.
 */
export function Wheels({ ref, digits, decimals = 0, prefix, suffix, value = 0, reduce = false, look }: Props) {
  const places = digits + decimals
  const scale = 10 ** decimals
  const wheels = useRef<(HTMLSpanElement | null)[]>([])
  const strips = useRef<(HTMLSpanElement | null)[]>([])
  const marks = useRef<(HTMLSpanElement | null)[]>([])
  const spoken = useRef<HTMLSpanElement>(null)
  const state = useRef({ shown: Math.round(value * scale), drawn: NaN, target: Math.round(value * scale), running: false })

  const api = useMemo(() => {
    const paint = () => {
      const s = state.current
      const v = Math.max(0, s.shown)
      const moved = Number.isNaN(s.drawn) ? 0 : Math.abs(v - s.drawn)
      s.drawn = v
      for (let k = 0; k < places; k++) {
        const wheel = wheels.current[k]
        const strip = strips.current[k]
        if (!wheel || !strip) continue
        const p = 10 ** k
        let pos: number
        if (k === 0) pos = v % 10
        else {
          pos = Math.floor(v / p) % 10
          const turn = (v % p) - (p - 1)
          if (turn > 0) pos += turn
        }
        strip.style.transform = `translateY(${((-pos * 100) / STRIP.length).toFixed(3)}%)`
        // a wheel that is not needed yet (a leading zero) is hidden, with the comma that belongs to it
        const shown = k <= decimals || v >= p - 1
        if (wheel.hidden === shown) wheel.hidden = !shown
        const mark = marks.current[k]
        if (mark && mark.hidden === shown) mark.hidden = !shown
        // too fast to read: a soft blur instead of flicker
        const fast = moved / p > 0.42
        if ((wheel.dataset.fast === '1') !== fast) wheel.dataset.fast = fast ? '1' : '0'
      }
    }
    // every frame the shown figure closes a share of the gap to the target (and at least a few figures a
    // second, so the last wheel does not creep into place)
    const step = (_time: number, elapsed: number) => {
      const s = state.current
      const dt = Math.min(0.05, elapsed / 1000)
      const gap = s.target - s.shown
      const move = Math.max(Math.abs(gap) * (1 - Math.exp(-dt / 0.1)), 5 * dt)
      if (move >= Math.abs(gap)) {
        s.shown = s.target
        s.running = false
        gsap.ticker.remove(step)
      } else s.shown += Math.sign(gap) * move
      paint()
    }
    const set = (next: number) => {
      const s = state.current
      const target = Math.round(Math.max(0, next) * scale)
      if (target === s.target) return
      s.target = target
      if (reduce) {
        s.shown = target
        paint()
      } else if (!s.running) {
        s.running = true
        gsap.ticker.add(step)
      }
      if (spoken.current) spoken.current.textContent = `${prefix ?? ''}${(target / scale).toFixed(decimals)}${suffix ?? ''}`
    }
    const stop = () => {
      state.current.running = false
      gsap.ticker.remove(step)
    }
    return { paint, set, stop, step }
  }, [places, scale, decimals, prefix, suffix, reduce])

  useImperativeHandle(ref, () => ({ set: api.set }), [api])
  useLayoutEffect(() => {
    api.paint()
    // picked up again if a target is waiting (the effect runs twice in development)
    const s = state.current
    if (s.shown !== s.target && !s.running && !reduce) {
      s.running = true
      gsap.ticker.add(api.step)
    }
    return api.stop
  }, [api, reduce])

  const cells = []
  for (let k = places - 1; k >= 0; k--) {
    cells.push(
      <span
        key={k}
        className="crg-wheel"
        ref={(el) => {
          wheels.current[k] = el
        }}
      >
        <span
          className="crg-wheel__strip"
          ref={(el) => {
            strips.current[k] = el
          }}
        >
          {STRIP.map((figure, i) => (
            <span key={i}>{figure}</span>
          ))}
        </span>
      </span>,
    )
    const whole = k - decimals
    if (whole > 0 && whole % 3 === 0)
      cells.push(
        <span
          key={`m${k}`}
          className="crg-wheels__mark"
          ref={(el) => {
            marks.current[k] = el
          }}
        >
          ,
        </span>,
      )
    if (decimals > 0 && k === decimals)
      cells.push(
        <span key="point" className="crg-wheels__mark">
          .
        </span>,
      )
  }

  return (
    <span className="crg-wheels" data-look={look}>
      <span aria-hidden className="crg-wheels__row">
        {prefix && <span className="crg-wheels__unit">{prefix}</span>}
        {cells}
        {suffix && <span className="crg-wheels__unit">{suffix}</span>}
      </span>
      <span ref={spoken} className="crg-sr" />
    </span>
  )
}
