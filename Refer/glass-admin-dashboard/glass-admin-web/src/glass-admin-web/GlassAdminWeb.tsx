import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode, type Ref } from 'react'
import gsap from 'gsap'
import { StarloomMark } from './lib/StarloomLogo'
import './glass-admin.css'
import { lookById, lookVars, type LookId } from './looks'
import { ArrivalContext } from './kit'
import { LAYOUTS, MOVE, PANES, SHEET, type Rect } from './layout'
import { PEOPLE, type PageId } from './data'
import { homeCards } from './pages/Home'
import { userCards } from './pages/Users'
import { financeCards } from './pages/Finance'
import { productCards } from './pages/Products'
import {
  IconBell,
  IconCalendar,
  IconChevron,
  IconFinance,
  IconHome,
  IconIntegrations,
  IconMarketing,
  IconMessages,
  IconOrders,
  IconProducts,
  IconReports,
  IconSearch,
  IconSettings,
  IconSun,
  IconSupport,
  IconUsers,
} from './icons'

export interface GlassAdminHandle {
  /** Open a section, exactly as clicking it in the sidebar does. */
  go: (page: PageId) => void
  /** Back to Home, with the opening. */
  reset: () => void
}

export interface GlassAdminProps {
  ref?: Ref<GlassAdminHandle>
  look?: LookId
  /** Who is signed in: the greeting and the profile use it. */
  name?: string
  /** Their photo (defaults to the sample portrait). */
  avatar?: string
  /** Without a look: 'dark' opens in Aurora, 'light' in Daylight. */
  theme?: 'light' | 'dark'
  /** Speed of every arrival: 1 is quick (the default), 2 takes twice as long, 0.6 is snappier. */
  pace?: number
  onNavigate?: (page: PageId) => void
}

const SECTIONS: { id: PageId; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: 'home', label: 'Home', Icon: IconHome },
  { id: 'users', label: 'Users', Icon: IconUsers },
  { id: 'finance', label: 'Finance', Icon: IconFinance },
  { id: 'products', label: 'Products', Icon: IconProducts },
]
const MORE: { label: string; Icon: ComponentType<{ size?: number }>; count?: number }[] = [
  { label: 'Orders', Icon: IconOrders },
  { label: 'Reports', Icon: IconReports },
  { label: 'Messages', Icon: IconMessages, count: 12 },
  { label: 'Marketing', Icon: IconMarketing },
  { label: 'Support', Icon: IconSupport },
  { label: 'Integrations', Icon: IconIntegrations },
]

const TITLES: Record<PageId, { title: string; sub: string }> = {
  home: { title: 'Home', sub: 'Everything across Starloom, at a glance' },
  users: { title: 'Users', sub: 'Who uses Starloom, and where' },
  finance: { title: 'Finance', sub: 'Revenue, spend, AI cost and margins' },
  products: { title: 'Products', sub: 'Four devices · sales, stock and reviews' },
}

const CARDS: Record<PageId, () => ReactNode[]> = { home: homeCards, users: userCards, finance: financeCards, products: productCards }

/** The wallpaper's three lights move a little with each section (centres, in page pixels). */
const LIGHTS: Record<PageId, [number, number][]> = {
  home: [
    [300, 120],
    [1260, 160],
    [880, 820],
  ],
  users: [
    [620, 360],
    [1300, 680],
    [200, 760],
  ],
  finance: [
    [1180, 120],
    [480, 640],
    [1380, 760],
  ],
  products: [
    [760, 60],
    [180, 420],
    [1320, 560],
  ],
}

const px = (r: Rect) => ({ left: r.x, top: r.y, width: r.w, height: r.h })

export function GlassAdminWeb({ ref, look, name = 'Boss', avatar = PEOPLE.boss, theme = 'dark', pace = 1, onNavigate }: GlassAdminProps) {
  const L = lookById(look ?? (theme === 'light' ? 'daylight' : 'aurora'))
  const [page, setPage] = useState<PageId>('home')
  const [active, setActive] = useState<PageId>('home')
  const [seq, setSeq] = useState(0)
  const target = useRef<PageId>('home')
  const panes = useRef<(HTMLDivElement | null)[]>([])
  const hidden = useRef<boolean[]>(Array(PANES).fill(false))
  const stage = useRef<HTMLDivElement>(null)
  /** The cards on screen, in pane order. */
  const cardEls = () => Array.from(stage.current?.querySelectorAll<HTMLElement>('.ga-card') ?? [])
  const lights = useRef<(HTMLDivElement | null)[]>([])
  const blob = useRef<HTMLSpanElement>(null)
  const nav = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const side = useRef<HTMLElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const move = useRef<gsap.core.Timeline | null>(null)
  /** true from the opening until the first change of section: the opening's cards wait for the sheet to split */
  const opening = useRef(true)
  const paceRef = useRef(pace)
  paceRef.current = pace
  const onNav = useRef(onNavigate)
  onNav.current = onNavigate

  const placeLights = (p: PageId, duration: number) =>
    lights.current.forEach((l, i) => {
      if (!l) return
      const [x, y] = LIGHTS[p][i]
      gsap.to(l, { x: x - 450, y: y - 450, duration, ease: 'power2.inOut', overwrite: 'auto' })
    })

  const moveBlob = useCallback((p: PageId, instant = false) => {
    const el = nav.current?.querySelector<HTMLElement>(`[data-nav="${p}"]`)
    const b = blob.current
    if (!el || !b) return
    const to = el.offsetTop
    if (instant) {
      gsap.set(b, { top: to, height: 36 })
      return
    }
    // a drop of glass: it stretches to the new item, then lets go of the old one with a little wobble
    const from = gsap.getProperty(b, 'top') as number
    const k = paceRef.current
    gsap.timeline()
      .to(b, { top: Math.min(from, to), height: Math.abs(to - from) + 36, duration: 0.17 * k, ease: 'power2.in' })
      .to(b, { top: to, height: 36, duration: 0.5 * k, ease: 'elastic.out(1, 0.72)' })
  }, [])

  /** The panes travel to a page's layout; panes it does not use shrink away. */
  const layOut = (tl: gsap.core.Timeline, p: PageId, at: number, k: number) => {
    LAYOUTS[p].forEach((rect, i) => {
      const el = panes.current[i]
      if (!el) return
      const t = at + (MOVE.start + i * MOVE.stagger) * k
      if (!rect) {
        if (!hidden.current[i]) tl.to(el, { opacity: 0, scale: 0.9, duration: 0.3 * k, ease: 'power2.in' }, t)
        hidden.current[i] = true
        return
      }
      if (hidden.current[i]) {
        tl.set(el, { ...px(rect), scale: 0.9, opacity: 0 }, t)
        tl.to(el, { scale: 1, opacity: 1, duration: MOVE.travel * k, ease: 'expo.out' }, t + 0.12 * k)
      } else {
        tl.to(el, { ...px(rect), opacity: 1, scale: 1, duration: MOVE.travel * k, ease: MOVE.ease }, t)
      }
      hidden.current[i] = false
    })
  }

  /** The opening: one sheet of glass splits into the cards of Home. */
  const open = useCallback(() => {
    const k = paceRef.current
    move.current?.kill()
    target.current = 'home'
    opening.current = true
    hidden.current = Array(PANES).fill(false)
    panes.current.forEach((el, i) => el && gsap.set(el, { ...px(SHEET), opacity: i === 0 ? 1 : 0, scale: 1 }))
    const tl = gsap.timeline()
    // the sheet arrives, then breaks into panes
    tl.fromTo(panes.current[0], { scale: 0.96, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3 * k, ease: 'power2.out' }, 0)
    panes.current.forEach((el, i) => el && i > 0 && tl.to(el, { opacity: 1, duration: 0.05 }, 0.3 * k))
    layOut(tl, 'home', 0.24 * k, k)
    if (side.current) tl.fromTo(side.current, { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5 * k, ease: 'expo.out' }, 0)
    if (top.current) tl.fromTo(top.current, { y: -10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45 * k, ease: 'expo.out' }, 0.1 * k)
    move.current = tl
    placeLights('home', 0)
    moveBlob('home', true)
  }, [moveBlob])

  const go = useCallback(
    (p: PageId) => {
      if (p === target.current) return
      const k = paceRef.current
      target.current = p
      opening.current = false
      setActive(p)
      moveBlob(p)
      placeLights(p, 1.1 * k)
      onNav.current?.(p)
      move.current?.kill()
      const tl = gsap.timeline()
      const old = cardEls()
      tl.to(old, { opacity: 0, y: -6, duration: MOVE.out * k, stagger: 0.008 * k, ease: 'power1.in' }, 0)
      tl.call(() => setPage(p), [], MOVE.out * k)
      layOut(tl, p, 0, k)
      move.current = tl
    },
    [moveBlob],
  )

  useImperativeHandle(
    ref,
    () => ({
      go,
      reset: () => {
        setPage('home')
        setActive('home')
        setSeq((s) => s + 1)
      },
    }),
    [go],
  )

  // first mount and every reset
  useLayoutEffect(() => {
    open()
  }, [seq, open])

  // a page's contents arrive card by card, each as its pane lands
  useLayoutEffect(() => {
    const k = paceRef.current
    const els = cardEls()
    const tw = gsap.fromTo(
      els,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.3 * k, ease: 'power2.out', delay: (n: number) => (MOVE.arrive(Number(els[n].dataset.pane)) + (opening.current ? 0.3 : 0)) * k },
    )
    if (title.current) gsap.fromTo(title.current, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 * k, ease: 'expo.out' })
    return () => {
      tw.kill()
    }
  }, [page, seq])

  const content = CARDS[page]()
  const cardOf = (i: number) => {
    const rect = LAYOUTS[page][i]
    const node = content[i]
    if (!rect || !node) return null
    // the card keeps its final size from the start and sits in the corner of its pane: while the pane is still
    // travelling or growing, the glass clips it, so nothing ever shows outside its own sheet
    return (
      <div key={`${page}-${seq}`} className="ga-card" data-pane={i} style={{ left: 0, top: 0, width: rect.w, height: rect.h, opacity: 0 }}>
        <ArrivalContext.Provider value={{ pace, delay: MOVE.arrive(i) + 0.04 + (opening.current ? 0.3 : 0) }}>{node}</ArrivalContext.Provider>
      </div>
    )
  }
  const head = TITLES[active]

  return (
    <div className="ga-root" style={lookVars(L) as React.CSSProperties} data-tone={L.tone}>
      {(['l1', 'l2', 'l3'] as const).map((c, i) => (
        <div
          key={c}
          ref={(el) => {
            lights.current[i] = el
          }}
          className="ga-light" data-light={c}
        />
      ))}
      <div className="ga-grain" />

      <aside ref={side} className="ga-side">
        <div className="ga-brand">
          <span className="ga-row" style={{ gap: 9, color: 'var(--ga-ink)' }}>
            <StarloomMark height={20} />
            <span style={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.025em' }}>Starloom</span>
          </span>
          <span className="ga-brand-tag">Admin</span>
        </div>
        <div className="ga-search">
          <IconSearch size={15} />
          <span>Search</span>
          <kbd>⌘K</kbd>
        </div>
        <div className="ga-group">Overview</div>
        <div ref={nav} className="ga-nav">
          <span ref={blob} className="ga-blob" />
          {SECTIONS.map(({ id, label, Icon }) => (
            <button key={id} type="button" data-nav={id} className="ga-nav-item" aria-current={active === id ? 'page' : undefined} onClick={() => go(id)}>
              <Icon size={18} />
              {label}
            </button>
          ))}
        </div>
        <div className="ga-group">Workspace</div>
        <div className="ga-nav">
          {MORE.map(({ label, Icon, count }) => (
            <button key={label} type="button" className="ga-nav-item is-off" tabIndex={-1} aria-disabled>
              <Icon size={18} />
              {label}
              {count != null && <span className="ga-nav-count">{count}</span>}
            </button>
          ))}
        </div>
        <div className="ga-nav" style={{ marginTop: 10 }}>
          <button type="button" className="ga-nav-item is-off" tabIndex={-1} aria-disabled>
            <IconSettings size={18} />
            Settings
          </button>
        </div>
        <div className="ga-me">
          <img src={avatar} alt="" />
          <div>
            <b>{name}</b>
            <span>Super admin</span>
          </div>
          <span className="ga-online" />
        </div>
      </aside>

      <header ref={top} className="ga-top">
        <div className="ga-page-title">
          <div ref={title}>
            {active === 'home' ? (
              <>
                <div className="ga-h1 ga-hello">
                  <IconSun size={26} />
                  Good morning, {name}
                </div>
                <div className="ga-sub">Friday, 19 December · 3 things need you today</div>
              </>
            ) : (
              <>
                <div className="ga-h1">{head.title}</div>
                <div className="ga-sub">{head.sub}</div>
              </>
            )}
          </div>
        </div>
        <div className="ga-tools">
          <span className="ga-chip ga-glass">
            <IconCalendar size={15} />
            Last 30 days
            <IconChevron size={14} />
          </span>
          <span className="ga-icon-btn ga-glass">
            <IconBell size={17} />
            <i />
          </span>
          {active !== 'home' && <span className="ga-chip is-primary">Export</span>}
          <img className="ga-avatar" src={avatar} alt={name} />
        </div>
      </header>

      <div ref={stage} className="ga-stage">
        <div className="ga-stage-panes">
          {Array.from({ length: PANES }, (_, i) => (
            <div
              key={i}
              ref={(el) => {
                panes.current[i] = el
              }}
              className="ga-pane"
              style={px(SHEET)}
            >
              {cardOf(i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
