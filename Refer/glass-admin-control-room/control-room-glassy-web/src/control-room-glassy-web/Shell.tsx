import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { Bell, ChevronRight, CircleDollarSign, History, LayoutDashboard, Moon, Search, Sun, Users } from './control-room-glassy-icons'
import { Activity, PanelLeft } from './control-room-glassy-icons'
import { Contrast, Palette } from './control-room-glassy-icons'
import { StarloomMark } from './lib/StarloomLogo'
import { settle, useDraw, useRoom } from './playhead'
import { write } from './charts'
import { Avatar } from './pieces'
import { ADMIN } from './data'
import { FIRST, MOMENTS, SPAN, compact, shortDate } from './series'

export type Page = 'overview' | 'users' | 'revenue'
export const PAGES: { id: Page; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'revenue', label: 'Revenue' },
]
const ICONS = { overview: LayoutDashboard, users: Users, revenue: CircleDollarSign }
/** Width the sidebar takes (the panel and the gap beside it), open and folded to its icons; the page gets the difference. */
export const RAIL = { open: 204, folded: 68 }
/** Height of a nav row plus the gap under it. */
const ROW = 44
const TICKS = 45
const OUTAGE = MOMENTS.find((m) => m.tone === 'incident')!.day

export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setReduce(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduce
}

/**
 * The sidebar: the three sections with a pill that glides to the open one (each shows its headline figure, live),
 * and the state of the system day by day, which follows the playhead like everything else.
 *
 * It folds to a rail of icons. Nothing here animates that: the root sets `--fold` (0 open → 1 folded) and the
 * stylesheet derives every width and every fading label from it, so it can be stopped and reversed at any point.
 */
export function Rail({ page, onNavigate, unseen }: { page: Page; onNavigate(page: Page): void; unseen: number }) {
  const { reduce } = useRoom()
  const pill = useRef<HTMLSpanElement>(null)
  const stats = useRef<(HTMLSpanElement | null)[]>([])
  const ticks = useRef<(HTMLSpanElement | null)[]>([])
  const state = useRef<HTMLSpanElement>(null)
  const system = useRef<HTMLDivElement>(null)
  const uptime = useRef<HTMLSpanElement>(null)
  const badge = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const index = PAGES.findIndex((p) => p.id === page)

  useLayoutEffect(() => {
    if (!pill.current) return
    if (first.current || reduce) gsap.set(pill.current, { y: index * ROW })
    else gsap.to(pill.current, { y: index * ROW, duration: 0.55, ease: settle })
    first.current = false
  }, [index, reduce])

  useLayoutEffect(() => {
    if (unseen > 0 && badge.current && !reduce) gsap.fromTo(badge.current, { scale: 0.6 }, { scale: 1, duration: 0.4, ease: 'power3.out' })
  }, [unseen, reduce])

  useDraw(
    (m, rise) => {
      write(stats.current[1], compact(m.total * rise))
      write(stats.current[2], `$${compact(m.mrr * rise)}`)
      const here = ((m.day - FIRST) / (SPAN - 1)) * TICKS
      for (let i = 0; i < TICKS; i++) {
        const tick = ticks.current[i]
        if (!tick) continue
        const day = FIRST + ((i + 0.5) / TICKS) * (SPAN - 1)
        const kind = i > here || i > rise * TICKS * 1.2 ? 'ahead' : Math.abs(day - OUTAGE) < 1.01 ? 'down' : 'up'
        if (tick.dataset.kind !== kind) tick.dataset.kind = kind
      }
      const broken = Math.abs(m.day - OUTAGE) < 1
      write(state.current, broken ? 'Checkout down' : 'Operational')
      const tone = broken ? 'down' : 'up'
      if (system.current && system.current.dataset.tone !== tone) system.current.dataset.tone = tone
      write(uptime.current, m.day < OUTAGE - 1 ? '99.99%' : m.day < OUTAGE + 30 ? '99.56%' : '99.98%')
    },
    { duration: 1.4, ease: 'power2.out' },
  )

  return (
    <nav className="crg-rail" aria-label="Sections">
      <div className="crg-rail__brand">
        <StarloomMark height={21} />
        <span className="crg-rail__name">Starloom</span>
        <span className="crg-rail__tag">Admin</span>
      </div>

      <span className="crg-rail__label">Control room</span>
      <div className="crg-rail__nav">
        <span ref={pill} className="crg-rail__pill" />
        {PAGES.map((p, i) => {
          const Icon = ICONS[p.id]
          return (
            <button key={p.id} type="button" className="crg-rail__item" aria-current={p.id === page ? 'page' : undefined} onClick={() => onNavigate(p.id)}>
              <Icon size={16} strokeWidth={2} />
              <span className="crg-rail__text">{p.label}</span>
              {i === 0 ? (
                unseen > 0 ? (
                  <span ref={badge} className="crg-rail__badge">
                    {unseen}
                  </span>
                ) : (
                  <span className="crg-rail__dot" />
                )
              ) : (
                <span
                  className="crg-rail__stat"
                  ref={(el) => {
                    stats.current[i] = el
                  }}
                />
              )}
            </button>
          )
        })}
      </div>

      <div className="crg-rail__gap" />

      <div ref={system} className="crg-system">
        <div className="crg-system__head">
          <span className="crg-system__icon">
            <Activity size={14} strokeWidth={2.4} />
          </span>
          <span ref={state} className="crg-system__state" />
          <span ref={uptime} className="crg-system__uptime" />
        </div>
        <div className="crg-system__ticks" aria-hidden>
          {Array.from({ length: TICKS }, (_, i) => (
            <span
              key={i}
              ref={(el) => {
                ticks.current[i] = el
              }}
            />
          ))}
        </div>
        <span className="crg-system__note">Uptime · 90 days</span>
      </div>

      <div className="crg-rail__me">
        <Avatar name={ADMIN.name} photo={ADMIN.photo} size={30} />
        <span className="crg-rail__who">
          <span>{ADMIN.name}</span>
          <span>{ADMIN.role}</span>
        </span>
      </div>
    </nav>
  )
}

interface TopProps {
  title: string
  /** The playhead is on today. */
  live: boolean
  theme: 'light' | 'dark'
  /** Called with the button that was pressed, so the new theme can spread from it. */
  onTheme(from: HTMLElement): void
  /** Changes whenever something arrives (the Live dot answers). */
  beat: number
  /** Things that arrived while another section was open. */
  unseen: number
  /** The sidebar is folded to its icons. */
  folded: boolean
  onSidebar(): void
  /** 'ambient': glass over a lit wallpaper. 'minimal': flat, solid surfaces and one quiet accent. */
  tint: 'ambient' | 'minimal'
  /** Called with the button that was pressed, so the change can spread from it. */
  onTint(from: HTMLElement): void
}

/** The top bar: the sidebar button, where you are, search, whether you are looking at now or at the past, the theme. */
export function Top({ title, live, theme, onTheme, beat, unseen, folded, onSidebar, tint, onTint }: TopProps) {
  const { reduce } = useRoom()
  const sun = useRef<HTMLSpanElement>(null)
  const moon = useRef<HTMLSpanElement>(null)
  const ring = useRef<HTMLSpanElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const when = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const firstBeat = useRef(true)

  // the icon shows the theme you are in: the other one turns in when it changes
  useLayoutEffect(() => {
    const show = theme === 'dark' ? moon.current : sun.current
    const hide = theme === 'dark' ? sun.current : moon.current
    if (!show || !hide) return
    if (first.current || reduce) {
      gsap.set(show, { opacity: 1, rotation: 0, scale: 1 })
      gsap.set(hide, { opacity: 0, rotation: 90, scale: 0.4 })
    } else {
      gsap.to(hide, { opacity: 0, rotation: 90, scale: 0.4, duration: 0.3, ease: 'power2.in', overwrite: true })
      gsap.fromTo(show, { opacity: 0, rotation: -90, scale: 0.4 }, { opacity: 1, rotation: 0, scale: 1, duration: 0.5, delay: 0.12, ease: 'power3.out', overwrite: true })
    }
    first.current = false
  }, [theme, reduce])

  // the same for the look: the palette while it is ambient, the half disc when it is minimal
  const palette = useRef<HTMLSpanElement>(null)
  const disc = useRef<HTMLSpanElement>(null)
  const firstTint = useRef(true)
  useLayoutEffect(() => {
    const show = tint === 'minimal' ? disc.current : palette.current
    const hide = tint === 'minimal' ? palette.current : disc.current
    if (!show || !hide) return
    if (firstTint.current || reduce) {
      gsap.set(show, { opacity: 1, rotation: 0, scale: 1 })
      gsap.set(hide, { opacity: 0, rotation: 90, scale: 0.4 })
    } else {
      gsap.to(hide, { opacity: 0, rotation: 90, scale: 0.4, duration: 0.3, ease: 'power2.in', overwrite: true })
      gsap.fromTo(show, { opacity: 0, rotation: -90, scale: 0.4 }, { opacity: 1, rotation: 0, scale: 1, duration: 0.5, delay: 0.12, ease: 'power3.out', overwrite: true })
    }
    firstTint.current = false
  }, [tint, reduce])

  useLayoutEffect(() => {
    if (firstBeat.current) {
      firstBeat.current = false
      return
    }
    if (ring.current && !reduce) gsap.fromTo(ring.current, { scale: 1, opacity: 0.7 }, { scale: 3.6, opacity: 0, duration: 0.7, ease: 'power2.out' })
  }, [beat, reduce])

  const shownTitle = useRef(title)
  useLayoutEffect(() => {
    if (shownTitle.current !== title && heading.current && !reduce) gsap.fromTo(heading.current, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out' })
    shownTitle.current = title
  }, [title, reduce])

  const wasLive = useRef(live)
  useLayoutEffect(() => {
    if (wasLive.current !== live && when.current && !reduce) gsap.fromTo(when.current, { scale: 0.94 }, { scale: 1, duration: 0.45, ease: 'power3.out' })
    wasLive.current = live
  }, [live, reduce])

  const date = useRef<HTMLSpanElement>(null)
  useDraw((m) => write(date.current, shortDate(m.day)))

  return (
    <header className="crg-top">
      <button type="button" className="crg-icon" aria-label={folded ? 'Show the sidebar' : 'Hide the sidebar'} aria-expanded={!folded} onClick={onSidebar}>
        <PanelLeft size={16} />
      </button>
      <div className="crg-crumbs">
        <span>Starloom</span>
        <ChevronRight size={13} />
        <h1 ref={heading} className="crg-crumbs__page">
          {title}
        </h1>
      </div>
      <span className="crg-top__search">
        <Search size={14} />
        Search users, payments, plans…
        <kbd>⌘K</kbd>
      </span>
      <span ref={when} className="crg-when" data-live={live ? '1' : '0'}>
        {live ? (
          <span className="crg-when__dot">
            <span ref={ring} className="crg-when__ring" />
          </span>
        ) : (
          <History size={13} strokeWidth={2.3} />
        )}
        <span>{live ? 'Live' : 'Viewing'}</span>
        <span ref={date} className="crg-when__date" />
      </span>
      <button type="button" className="crg-icon" aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} data-part="theme" onClick={(e) => onTheme(e.currentTarget)}>
        <span ref={sun} className="crg-icon__glyph">
          <Sun size={16} />
        </span>
        <span ref={moon} className="crg-icon__glyph">
          <Moon size={15} />
        </span>
      </button>
      <button type="button" className="crg-icon" aria-label={tint === 'minimal' ? 'Bring the colour back' : 'Switch to minimal colour'} aria-pressed={tint === 'minimal'} data-part="tint" onClick={(e) => onTint(e.currentTarget)}>
        <span ref={palette} className="crg-icon__glyph">
          <Palette size={16} />
        </span>
        <span ref={disc} className="crg-icon__glyph">
          <Contrast size={15} />
        </span>
      </button>
      <button type="button" className="crg-icon" aria-label={unseen ? `Notifications, ${unseen} new` : 'Notifications'}>
        <Bell size={16} />
        {unseen > 0 && <span className="crg-icon__badge" />}
      </button>
    </header>
  )
}
