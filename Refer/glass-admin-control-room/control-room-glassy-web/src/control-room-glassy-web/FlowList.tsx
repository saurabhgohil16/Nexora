import { useLayoutEffect, useReducer, useRef, type ReactNode } from 'react'
import gsap from 'gsap'

interface Props<T> {
  items: T[]
  keyOf(item: T): string
  children(item: T): ReactNode
  /** Height of a row, gap included. */
  row: number
  /** Rows the list has room for. */
  rows: number
  reduce?: boolean
  /** Seconds between rows when the list first appears. */
  stagger?: number
}

/**
 * A list whose rows keep their identity: when the items change, rows that stay glide to their new place, new ones
 * come in from above and the ones that left fade out where they were. Used for the feed, the directory and the
 * payments.
 */
export function FlowList<T>({ items, keyOf, children, row, rows, reduce = false, stagger = 0.045 }: Props<T>) {
  const els = useRef(new Map<string, HTMLDivElement>())
  const slots = useRef(new Map<string, number>())
  const before = useRef<T[]>(items)
  /** Rows that are no longer in the list but are still fading out. */
  const leaving = useRef(new Map<string, T>())
  const first = useRef(true)
  const [, redraw] = useReducer((n: number) => n + 1, 0)

  const keys = items.map(keyOf)
  if (before.current !== items) {
    for (const item of before.current) {
      const key = keyOf(item)
      if (!keys.includes(key) && !leaving.current.has(key)) leaving.current.set(key, item)
    }
    for (const key of keys) leaving.current.delete(key)
    before.current = items
  }

  useLayoutEffect(() => {
    const was = slots.current
    const now = new Map<string, number>()
    keys.forEach((key, slot) => {
      now.set(key, slot)
      const el = els.current.get(key)
      if (!el) return
      const y = slot * row
      const back = el.dataset.leaving === '1'
      if (back) delete el.dataset.leaving
      if (reduce) gsap.set(el, { y, opacity: 1, scale: 1 })
      else if (first.current) gsap.fromTo(el, { y: y + 12, opacity: 0 }, { y, opacity: 1, duration: 0.5, delay: 0.1 + slot * stagger, ease: 'power3.out' })
      else if (!was.has(key)) gsap.fromTo(el, { y: y - 16, opacity: 0, scale: 0.98 }, { y, opacity: 1, scale: 1, duration: 0.42, ease: 'power3.out', overwrite: true })
      else if (was.get(key) !== slot || back) gsap.to(el, { y, opacity: 1, scale: 1, duration: 0.46, ease: 'power3.out', overwrite: true })
    })
    slots.current = now
    first.current = false

    leaving.current.forEach((_, key) => {
      const el = els.current.get(key)
      if (!el || el.dataset.leaving === '1') return
      el.dataset.leaving = '1'
      gsap.to(el, {
        opacity: 0,
        scale: 0.97,
        duration: reduce ? 0.01 : 0.2,
        ease: 'power2.in',
        overwrite: true,
        onComplete: () => {
          leaving.current.delete(key)
          redraw()
        },
      })
    })
  })

  const bind = (key: string) => (el: HTMLDivElement | null) => {
    if (el) els.current.set(key, el)
    else els.current.delete(key)
  }
  const all: { key: string; item: T; out: boolean }[] = [...[...leaving.current].map(([key, item]) => ({ key, item, out: true })), ...items.map((item) => ({ key: keyOf(item), item, out: false }))]

  return (
    <div className="crg-flow" style={{ height: rows * row }}>
      {all.map(({ key, item, out }) => (
        <div key={key} ref={bind(key)} className="crg-flow__row" aria-hidden={out || undefined} style={{ height: row }}>
          {children(item)}
        </div>
      ))}
    </div>
  )
}
