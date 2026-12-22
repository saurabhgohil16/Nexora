import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import gsap from 'gsap'
import { useDraw, useRoom } from './playhead'
import { write, writeDelta } from './charts'
import { Wheels, type WheelsHandle } from './Wheels'
import { initials } from './data'
import type { Metrics } from './series'

/** Pieces every section uses: cards, figures that roll, chips, pills, the segmented control. */

export function Card({ title, aside, children, area }: { title: string; aside?: ReactNode; children: ReactNode; area?: string }) {
  return (
    <section className="crg-card" data-area={area} data-rise>
      <header className="crg-card__head">
        <h2 className="crg-card__title">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  )
}

/** A figure on wheels that follows the playhead: `value(metrics)` is what it shows. */
export function Figure({ value, digits, decimals = 0, prefix, suffix, delay = 0, look }: { value(m: Metrics): number; digits: number; decimals?: 0 | 1 | 2; prefix?: string; suffix?: string; delay?: number; look?: string }) {
  const { reduce } = useRoom()
  const wheels = useRef<WheelsHandle>(null)
  useDraw((m, rise) => wheels.current?.set(value(m) * rise), { delay, duration: 0.9, ease: 'power2.out' })
  return <Wheels ref={wheels} digits={digits} decimals={decimals} prefix={prefix} suffix={suffix} reduce={reduce} look={look} />
}

/** A line of text that follows the playhead. */
export function Reading({ text, look }: { text(m: Metrics): string; look?: 'note' | 'stat' }) {
  const el = useRef<HTMLSpanElement>(null)
  useDraw((m) => write(el.current, text(m)))
  return <span ref={el} className="crg-reading" data-look={look} />
}

/** A change in percent, green or red, that follows the playhead. */
export function Delta({ value, note, goodWhenDown = false }: { value(m: Metrics): number; note?: string; goodWhenDown?: boolean }) {
  const el = useRef<HTMLSpanElement>(null)
  useDraw((m) => writeDelta(el.current, value(m), goodWhenDown))
  return (
    <span className="crg-chip">
      <span ref={el} className="crg-delta" />
      {note && <span className="crg-chip__note">{note}</span>}
    </span>
  )
}

/** One headline figure: its name, the figure, a line under it and a small chart on the right. */
export function Tile({ label, figure, under, chart }: { label: string; figure: ReactNode; under?: ReactNode; chart?: ReactNode }) {
  return (
    <section className="crg-tile" data-rise>
      <div className="crg-tile__text">
        <span className="crg-tile__label">{label}</span>
        <span className="crg-tile__figure">{figure}</span>
        <span className="crg-tile__under">{under}</span>
      </div>
      {chart && <div className="crg-tile__chart">{chart}</div>}
    </section>
  )
}

export function Avatar({ name, photo, hue = 220, size = 28 }: { name: string; photo?: string; hue?: number; size?: number }) {
  return photo ? (
    <img className="crg-avatar" src={photo} alt="" width={size} height={size} style={{ width: size, height: size }} draggable={false} />
  ) : (
    <span className="crg-avatar" data-kind="initials" aria-hidden style={{ width: size, height: size, fontSize: size * 0.38, '--hue': hue } as CSSProperties}>
      {initials(name)}
    </span>
  )
}

/** A plan or a status. It gives a small bounce when what it says changes. */
export function Pill({ kind, value, reduce = false }: { kind: 'plan' | 'status' | 'payment'; value: string; reduce?: boolean }) {
  const el = useRef<HTMLSpanElement>(null)
  const was = useRef(value)
  useLayoutEffect(() => {
    if (was.current !== value && el.current && !reduce) gsap.fromTo(el.current, { scale: 0.86, opacity: 0.4 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'power3.out' })
    was.current = value
  }, [value, reduce])
  return (
    <span ref={el} className="crg-pill" data-kind={kind} data-value={value.toLowerCase().replace(/\s+/g, '-')}>
      {kind !== 'plan' && <i />}
      {value}
    </span>
  )
}

/**
 * A segmented control: one of a few choices, with a thumb that slides under the chosen one.
 * `name` labels the group for assistive technology.
 */
export function Segmented<T extends string>({ value, options, onChange, name }: { value: T; options: { id: T; label: string }[]; onChange(id: T): void; name: string }) {
  const { reduce } = useRoom()
  const thumb = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const index = Math.max(0, options.findIndex((o) => o.id === value))
  useLayoutEffect(() => {
    if (!thumb.current) return
    if (first.current || reduce) gsap.set(thumb.current, { xPercent: index * 100 })
    else gsap.to(thumb.current, { xPercent: index * 100, duration: 0.42, ease: 'power3.out' })
    first.current = false
  }, [index, reduce])
  const slug = name.toLowerCase().replace(/[^a-z]+/g, '-')
  return (
    <div className="crg-seg" role="group" aria-label={name} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      <span ref={thumb} className="crg-seg__thumb" style={{ width: `calc(${100 / options.length}% - ${4 / options.length}px)` }} />
      {options.map((o) => (
        <button key={o.id} type="button" className="crg-seg__btn" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A dot and a name: what a colour in a chart stands for. */
export function Key({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="crg-key">
      <i style={{ background: color }} />
      {children}
    </span>
  )
}
