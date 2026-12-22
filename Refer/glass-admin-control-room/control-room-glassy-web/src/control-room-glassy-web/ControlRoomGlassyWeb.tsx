import './control-room-glassy.css'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react'
import gsap from 'gsap'
import { Check, TriangleAlert } from './control-room-glassy-icons'
import { themeReveal } from './theme-reveal'
import { Overview } from './Overview'
import { Revenue, type Breakdown } from './Revenue'
import { Scrubber } from './Scrubber'
import { PAGES, RAIL, Rail, Top, useReducedMotion, type Page } from './Shell'
import { DIRECTORY_ROWS, Users, type UserFilter } from './Users'
import type { Period } from './PeriodBars'
import type { WorldMapHandle } from './WorldMap'
import { ADMIN, PAST_ACTIVITY, PAYMENTS, USERS, userById, type Activity, type PaymentStatus, type Status, type User } from './data'
import { RoomContext, createPlayhead, settle } from './playhead'
import { connectActivity } from './service'
import { PAYMENT_ROWS } from './Revenue'
import { FIRST, TODAY, noLive, usd, type Live } from './series'

/**
 * Admin control room in glass, desktop page (1280 × 640).
 *
 * Every surface is a translucent material over one wallpaper: the sidebar and the timeline are thick glass that
 * floats over the page, the cards are thinner glass, and the light behind them moves with the playhead.
 *
 * Three sections (Overview, Users, Revenue) over one timeline. The dock under the page holds the last 90 days;
 * drag its playhead and every figure, chart, list and the map show that day, press Live and they catch up with
 * now. Live events arrive on top of today (see service.ts). The theme spreads from its button as a circle, and
 * the sidebar folds to a rail of icons, giving its width to the page.
 */
export interface ControlRoomGlassyHandle {
  /** Open a section: 'overview', 'users' or 'revenue'. */
  navigate(page: Page): void
  setTheme(theme: 'light' | 'dark'): void
  /** 'ambient' for the glass, 'minimal' for the flat look. */
  setTint(tint: 'ambient' | 'minimal'): void
  /** Open the sidebar, or fold it to its icons. */
  setSidebar(open: boolean): void
  /** Show a day of the series (275 … 364, 364 is today). */
  scrubTo(day: number): void
  /** Run back to today. */
  goLive(): void
  /** Something happened: a sign-up, an upgrade, a payment… */
  receive(activity: Activity): void
  /** Stop the sample live source. */
  pause(): void
  setQuery(text: string): void
  setFilter(filter: UserFilter): void
  /** Open an account's panel, or close it with null. */
  openUser(id: string | null): void
  /** Suspend or restrict an account; null gives it back its own status. */
  setStatus(id: string, status: Status | null): void
  setPeriod(period: Period): void
  setBreakdown(group: Breakdown): void
  /** Try a failed payment again. */
  retry(paymentId: string): void
  reset(): void
}

export interface ControlRoomGlassyProps {
  ref?: Ref<ControlRoomGlassyHandle>
  theme?: 'light' | 'dark'
  accent?: string
  /** 'ambient' (default): glass over a lit wallpaper. 'minimal': flat, solid surfaces and one quiet accent. */
  tint?: 'ambient' | 'minimal'
  /** Rings go out from a place on the map when something arrives from there. */
  pings?: boolean
  /** Connect the sample live source (see service.ts). Turn it off to feed events yourself through the ref. */
  live?: boolean
}

const PAST = [...PAST_ACTIVITY].sort((a, b) => a.day - b.day)
/** How much of the past is visible at a moment: activity that has happened, accounts that exist. */
const reached = (day: number) => ({ activity: PAST.filter((a) => a.day <= day + 0.5).length, accounts: USERS.filter((u) => u.joined <= day + 0.5).length })

/** Top-left corner of `el`'s layout box inside `root`. */
function offsetIn(el: HTMLElement, root: HTMLElement) {
  let x = 0
  let y = 0
  let node: HTMLElement | null = el
  while (node && node !== root) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return { x, y }
}

interface Notice {
  id: number
  text: string
  tone: 'up' | 'down'
}

/** A short confirmation that drops into the top bar and leaves by itself. */
function Toast({ notice, reduce, onDone }: { notice: Notice; reduce: boolean; onDone(): void }) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!el.current) return
    const tl = gsap.timeline({ onComplete: onDone })
    if (reduce) tl.set(el.current, { opacity: 1 }).to(el.current, { opacity: 0, duration: 0.2 }, 2.8)
    else tl.fromTo(el.current, { y: -12, opacity: 0, scale: 0.92, filter: 'blur(8px)' }, { y: 0, opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out', clearProps: 'filter' }).to(el.current, { y: -8, opacity: 0, scale: 0.96, duration: 0.3, ease: 'power2.in' }, 2.8)
    return () => {
      tl.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div ref={el} className="crg-toast" role="status" data-tone={notice.tone}>
      <span className="crg-toast__icon">{notice.tone === 'up' ? <Check size={12} strokeWidth={3} /> : <TriangleAlert size={12} strokeWidth={2.6} />}</span>
      {notice.text}
    </div>
  )
}

export function ControlRoomGlassyWeb({ ref, theme = 'dark', accent = '#0A84FF', tint = 'ambient', pings = true, live = true }: ControlRoomGlassyProps) {
  const reduce = useReducedMotion()
  const [head] = useState(createPlayhead)
  const room = useMemo(() => ({ head, reduce }), [head, reduce])

  const [mode, setMode] = useState(theme)
  const [shade, setShade] = useState(tint)
  const [page, setPage] = useState<Page>('overview')
  const [atLive, setAtLive] = useState(true)
  const [seen, setSeen] = useState(() => reached(TODAY))
  const [arrived, setArrived] = useState<Activity[]>([])
  const [unseen, setUnseen] = useState(0)
  const [filter, setFilter] = useState<UserFilter>('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [statuses, setStatuses] = useState<Record<string, Status>>({})
  const [payStates, setPayStates] = useState<Record<string, PaymentStatus>>({})
  const [period, setPeriod] = useState<Period>('daily')
  const [breakdown, setBreakdown] = useState<Breakdown>('plan')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [folded, setFolded] = useState(false)

  const root = useRef<HTMLDivElement>(null)
  const pageEl = useRef<HTMLDivElement>(null)
  const map = useRef<WorldMapHandle>(null)
  const reveal = useRef<gsap.core.Tween | null>(null)
  const run = useRef<gsap.core.Tween | null>(null)
  /** How far the sidebar is folded (0 open → 1 icons only), and the move that is taking it there. */
  const fold = useRef({ v: 0 })
  const folding = useRef<gsap.core.Tween | null>(null)
  const pending = useRef<gsap.core.Tween[]>([])
  const stopSource = useRef<(() => void) | null>(null)
  /** False until a section has been opened by hand: the first view does not rise in. */
  const visited = useRef(false)
  const counter = useRef(0)
  const now = useRef({ page, statuses })
  now.current = { page, statuses }

  // the theme follows its prop when that changes from outside
  useEffect(() => setMode(theme), [theme])
  useEffect(() => setShade(tint), [tint])

  // what depends on the day but is a list, not a figure: the feed and the directory
  useLayoutEffect(
    () =>
      head.subscribe((m) => {
        const next = reached(m.day)
        setSeen((was) => (was.activity === next.activity && was.accounts === next.accounts ? was : next))
        // the light behind the glass moves with the playhead
        root.current?.style.setProperty('--t', ((m.day - FIRST) / (TODAY - FIRST)).toFixed(4))
        setAtLive(m.day >= TODAY - 0.001)
      }),
    [head],
  )

  const say = useCallback((text: string, tone: Notice['tone'] = 'up') => setNotice({ id: ++counter.current, text, tone }), [])

  const receive = useCallback(
    (activity: Activity) => {
      const live = head.live
      for (const key of Object.keys(activity.effect ?? {}) as (keyof Live)[]) live[key] += activity.effect![key]!
      head.refresh()
      setArrived((list) => [...list, activity])
      if (activity.at && head.day >= TODAY) map.current?.ping(activity.at)
      if (now.current.page !== 'overview') setUnseen((n) => n + 1)
    },
    [head],
  )

  const pause = useCallback(() => {
    stopSource.current?.()
    stopSource.current = null
  }, [])
  useEffect(() => {
    if (!live) return
    stopSource.current = connectActivity(receive)
    return pause
  }, [live, receive, pause])

  // ---- the timeline ----
  const scrub = useCallback(
    (day: number, done = false) => {
      run.current?.kill()
      head.set(done ? Math.round(day) : day)
    },
    [head],
  )
  const goLive = useCallback(() => {
    run.current?.kill()
    if (reduce) return head.set(TODAY)
    const at = { day: head.day }
    run.current = gsap.to(at, { day: TODAY, duration: Math.min(1.5, 0.7 + (TODAY - at.day) / 90), ease: 'power3.inOut', onUpdate: () => head.set(at.day) })
  }, [head, reduce])

  // ---- the sidebar ----
  // one number folds it: the stylesheet narrows the rail and fades its labels from `--fold`, and the charts that
  // have a fixed width take the room it gives back. A press while it is moving turns it round from where it is.
  const setSidebar = useCallback(
    (open: boolean) => {
      setFolded(!open)
      folding.current?.kill()
      const apply = () => {
        root.current?.style.setProperty('--fold', fold.current.v.toFixed(4))
        head.setStretch(fold.current.v * (RAIL.open - RAIL.folded))
      }
      if (reduce) {
        fold.current.v = open ? 0 : 1
        apply()
      } else folding.current = gsap.to(fold.current, { v: open ? 0 : 1, duration: 0.68, ease: settle, onUpdate: apply })
    },
    [head, reduce],
  )

  // ---- sections ----
  const navigate = useCallback(
    (next: Page) => {
      if (next === now.current.page) return
      // the section that is left stays for a moment as a still copy that lifts away, so the page is never empty
      const el = pageEl.current
      if (el && el.parentElement && !reduce) {
        const copy = el.cloneNode(true) as HTMLElement
        copy.setAttribute('aria-hidden', 'true')
        copy.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'))
        Object.assign(copy.style, { position: 'absolute', left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px`, zIndex: '5', pointerEvents: 'none' })
        el.parentElement.appendChild(copy)
        gsap.to(copy, { opacity: 0, y: -10, duration: 0.24, ease: 'power2.in', onComplete: () => copy.remove() })
      }
      visited.current = true
      setOpenId(null)
      setPage(next)
      if (next === 'overview') setUnseen(0)
    },
    [reduce],
  )

  // a section opens: its cards rise in, one after the other, while their charts draw themselves
  useLayoutEffect(() => {
    const el = pageEl.current
    if (!el || !visited.current || reduce) return
    const tween = gsap.fromTo(el.querySelectorAll('[data-rise]'), { y: 14, opacity: 0, scale: 0.985 }, { y: 0, opacity: 1, scale: 1, duration: 0.6, delay: 0.06, stagger: 0.045, ease: settle, clearProps: 'transform,opacity' })
    return () => {
      tween.progress(1).kill()
    }
  }, [page, reduce])

  const changeTheme = useCallback(
    (next: 'light' | 'dark', from?: HTMLElement | null) => {
      const el = root.current
      if (!el || reduce || !from) return setMode(next)
      reveal.current?.progress(1)
      const p = offsetIn(from, el)
      reveal.current = themeReveal(el, p.x + from.offsetWidth / 2, p.y + from.offsetHeight / 2, () => setMode(next))
    },
    [reduce],
  )
  // the ambient colour leaves (and comes back) the same way: as a circle from its button
  const changeTint = useCallback(
    (next: 'ambient' | 'minimal', from?: HTMLElement | null) => {
      const el = root.current
      if (!el || reduce || !from) return setShade(next)
      reveal.current?.progress(1)
      const p = offsetIn(from, el)
      reveal.current = themeReveal(el, p.x + from.offsetWidth / 2, p.y + from.offsetHeight / 2, () => setShade(next))
    },
    [reduce],
  )
  useEffect(
    () => () => {
      reveal.current?.kill()
      run.current?.kill()
      folding.current?.kill()
      pending.current.forEach((t) => t.kill())
    },
    [],
  )

  // ---- actions ----
  const setStatus = useCallback(
    (id: string, status: Status | null) => {
      const user = userById(id)
      const before = now.current.statuses[id] ?? user.status
      const after = status ?? user.status
      setStatuses((s) => {
        const next = { ...s }
        if (status) next[id] = status
        else delete next[id]
        return next
      })
      const change = Number(after === 'Suspended') - Number(before === 'Suspended')
      if (change) {
        head.live.suspended += change
        head.live.active -= change
        head.refresh()
      }
      if (after === 'Suspended') {
        say(`${user.name} suspended`, 'down')
        setArrived((list) => [...list, { id: `status-${++counter.current}`, kind: 'cancel', who: user.name, photo: user.photo, hue: user.hue, text: 'was suspended', detail: `${user.city} · by ${ADMIN.name}`, day: TODAY, time: 'now' }])
      } else if (after === 'Restricted') say(`${user.name} restricted to read-only`, 'down')
      else say(`${user.name} reinstated`)
    },
    [head, say],
  )

  const retry = useCallback(
    (paymentId: string) => {
      const payment = PAYMENTS.find((p) => p.id === paymentId)
      if (!payment) return
      const user = userById(payment.user)
      setPayStates((s) => ({ ...s, [paymentId]: 'Retrying' }))
      pending.current.push(
        gsap.delayedCall(1.15, () => {
          setPayStates((s) => ({ ...s, [paymentId]: 'Succeeded' }))
          setStatuses((s) => ({ ...s, [user.id]: 'Active' }))
          head.live.revenue += payment.amount
          head.live.failed -= 1
          head.refresh()
          say(`Payment recovered · ${usd(payment.amount)}.00`)
          setArrived((list) => [...list, { id: `paid-${++counter.current}`, kind: 'payment', who: user.name, photo: user.photo, hue: user.hue, text: 'payment recovered', detail: `${user.city} · ${payment.method}`, amount: payment.amount, day: TODAY, time: 'now' }])
        }),
      )
    },
    [head, say],
  )

  useImperativeHandle(
    ref,
    () => ({
      navigate,
      setTheme: (next) => changeTheme(next, root.current?.querySelector<HTMLElement>('[data-part="theme"]')),
      setTint: (next) => changeTint(next, root.current?.querySelector<HTMLElement>('[data-part="tint"]')),
      setSidebar,
      scrubTo: (day) => scrub(day, true),
      goLive,
      receive,
      pause,
      setQuery: setQuery,
      setFilter,
      openUser: setOpenId,
      setStatus,
      setPeriod,
      setBreakdown,
      retry,
      reset() {
        run.current?.kill()
        pending.current.forEach((t) => t.kill())
        pending.current = []
        head.live = noLive()
        head.set(TODAY)
        folding.current?.kill()
        fold.current.v = 0
        root.current?.style.setProperty('--fold', '0')
        head.setStretch(0)
        setFolded(false)
        visited.current = false
        setPage('overview')
        setArrived([])
        setUnseen(0)
        setFilter('all')
        setQuery('')
        setOpenId(null)
        setStatuses({})
        setPayStates({})
        setPeriod('daily')
        setBreakdown('plan')
        setNotice(null)
        setMode(theme)
        setShade(tint)
      },
    }),
    [navigate, changeTheme, changeTint, setSidebar, scrub, goLive, receive, pause, setStatus, retry, head, theme, tint],
  )

  // ---- what the lists show ----
  const feed = useMemo(() => [...PAST.slice(0, seen.activity), ...(atLive ? arrived : [])].slice(-4).reverse(), [seen.activity, atLive, arrived])

  const people = useMemo(() => {
    const text = query.trim().toLowerCase()
    const day = head.day + 0.5
    const all = USERS.filter((u) => u.joined <= day)
      .map((u): User => (statuses[u.id] ? { ...u, status: statuses[u.id] } : u))
      .filter((u) => (filter === 'paid' ? u.plan !== 'Free' : filter === 'free' ? u.plan === 'Free' : filter === 'flagged' ? !!u.note : filter === 'suspended' ? u.status === 'Suspended' : true))
      .filter((u) => !text || `${u.name} ${u.email} ${u.city}`.toLowerCase().includes(text))
    return { list: all.slice(0, DIRECTORY_ROWS), matching: all.length }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filter, statuses, seen.accounts, head])

  const open = useMemo(() => {
    const user = openId ? USERS.find((u) => u.id === openId) : null
    return user ? { ...user, status: statuses[user.id] ?? user.status } : null
  }, [openId, statuses])

  const payments = useMemo(() => PAYMENTS.slice(0, PAYMENT_ROWS).map((p) => (payStates[p.id] ? { ...p, status: payStates[p.id] } : p)), [payStates])

  const openUser = useCallback((id: string | null) => setOpenId(id), [])

  return (
    <RoomContext.Provider value={room}>
      <div ref={root} className="crg" data-theme={mode} data-tint={shade} style={{ '--accent': accent } as CSSProperties}>
        <div className="crg-wall" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </div>
        <Rail page={page} onNavigate={navigate} unseen={unseen} />

        <div className="crg-main">
          <Top title={PAGES.find((p) => p.id === page)!.label} live={atLive} theme={mode} onTheme={(from) => changeTheme(mode === 'dark' ? 'light' : 'dark', from)} beat={arrived.length} unseen={unseen} folded={folded} onSidebar={() => setSidebar(folded)} tint={shade} onTint={(from) => changeTint(shade === 'minimal' ? 'ambient' : 'minimal', from)} />
          <div ref={pageEl} key={page} className="crg-page">
            {page === 'overview' && <Overview feed={feed} map={map} rings={pings} />}
            {page === 'users' && <Users users={people.list} matching={people.matching} filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} open={open} onOpen={openUser} onStatus={setStatus} />}
            {page === 'revenue' && <Revenue period={period} onPeriod={setPeriod} breakdown={breakdown} onBreakdown={setBreakdown} payments={payments} onRetry={retry} />}
          </div>
          <Scrubber live={atLive} onLive={goLive} onScrub={scrub} />
          {notice && <Toast key={notice.id} notice={notice} reduce={reduce} onDone={() => setNotice((n) => (n?.id === notice.id ? null : n))} />}
        </div>
      </div>
    </RoomContext.Provider>
  )
}
