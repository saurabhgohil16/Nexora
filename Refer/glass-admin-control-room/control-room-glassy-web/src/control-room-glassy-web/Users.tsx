import { memo, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { Ban, ChevronRight, Lock, Mail, Search, TriangleAlert, Undo2, X } from './control-room-glassy-icons'
import { clamp, settle, useDraw, useRoom } from './playhead'
import { CohortGrid, RankBars, write } from './charts'
import { FlowList } from './FlowList'
import { Avatar, Card, Figure, Pill, Reading, Segmented } from './pieces'
import type { Status, User } from './data'
import { SEGMENTS, count, segmentShares, shortDate, usd } from './series'

export type UserFilter = 'all' | 'paid' | 'free' | 'flagged' | 'suspended'
export const USER_FILTERS: { id: UserFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'paid', label: 'Paid' },
  { id: 'free', label: 'Free' },
  { id: 'flagged', label: 'Flagged' },
  { id: 'suspended', label: 'Suspended' },
]
/** Rows the directory shows at once. */
export const DIRECTORY_ROWS = 8

const SEGMENT_ROWS = SEGMENTS.map((s, i) => ({ id: s.id, label: s.label, color: ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'][i] }))

/** Free against paid: two figures and the split between them, with the paid plans under it. */
function PlanMix() {
  const paid = useRef<HTMLSpanElement>(null)
  const plans = useRef<(HTMLSpanElement | null)[]>([])
  useDraw(
    (m, rise) => {
      // the paid part is small next to the free one: it is drawn four times wider than its share, and says so
      if (paid.current) paid.current.style.transform = `scaleX(${(clamp((m.paid / m.total) * 4) * rise).toFixed(4)})`
      ;[m.pro, m.team, m.ent].forEach((v, i) => write(plans.current[i], count(v * rise)))
    },
    { delay: 0.2, duration: 1.2 },
  )
  return (
    <div className="crg-mix">
      <div className="crg-mix__sides">
        <span className="crg-mix__side">
          <span className="crg-mix__label">Free</span>
          <Figure value={(m) => m.free} digits={5} delay={0.1} />
        </span>
        <span className="crg-mix__side" data-side="paid">
          <span className="crg-mix__label">Paid</span>
          <Figure value={(m) => m.paid} digits={4} delay={0.16} />
        </span>
      </div>
      <span className="crg-mix__bar" title="The paid part is drawn 4× wider than its share">
        <span ref={paid} className="crg-mix__paid" />
      </span>
      <div className="crg-mix__plans">
        {['Pro', 'Team', 'Enterprise'].map((name, i) => (
          <span key={name} className="crg-mix__plan">
            <i style={{ background: `var(--c${i + 1})` }} />
            {name}
            <b
              ref={(el) => {
                plans.current[i] = el
              }}
            />
          </span>
        ))}
      </div>
    </div>
  )
}

function Row({ user, open, onOpen }: { user: User; open: boolean; onOpen(id: string): void }) {
  const { reduce } = useRoom()
  return (
    <button type="button" className="crg-row" aria-pressed={open} onClick={() => onOpen(user.id)}>
      <span className="crg-row__who">
        <Avatar name={user.name} photo={user.photo} hue={user.hue} size={30} />
        <span className="crg-row__names">
          <span className="crg-row__name">{user.name}</span>
          <span className="crg-row__mail">{user.email}</span>
        </span>
      </span>
      <span>
        <Pill kind="plan" value={user.plan} reduce={reduce} />
      </span>
      <span>
        <Pill kind="status" value={user.status} reduce={reduce} />
      </span>
      <span className="crg-row__place">
        <span className="crg-row__code">{user.country}</span>
        {user.city}
      </span>
      <span className="crg-row__seen">{user.seen}</span>
      <span className="crg-row__mrr">{user.mrr ? usd(user.mrr) : '—'}</span>
      <ChevronRight size={14} className="crg-row__go" />
    </button>
  )
}

/** One account: who it is, what it pays, what it has been doing, and what you can do about it. */
function Profile({ user, onClose, onStatus }: { user: User; onClose(): void; onStatus(id: string, status: Status | null): void }) {
  const { reduce } = useRoom()
  const panel = useRef<HTMLElement>(null)
  const bars = useRef<SVGGElement>(null)
  const peak = Math.max(...user.history)
  const blocked = user.status === 'Suspended'

  useLayoutEffect(() => {
    if (reduce || !panel.current) return
    const tl = gsap.timeline()
    tl.fromTo(panel.current, { x: 36, opacity: 0, scale: 0.975, filter: 'blur(10px)' }, { x: 0, opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.6, ease: settle, clearProps: 'filter' })
    tl.fromTo(panel.current.querySelectorAll('[data-in]'), { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, stagger: 0.05, ease: 'power3.out' }, 0.1)
    const grow = { t: 0 }
    const draw = () =>
      Array.from(bars.current?.children ?? []).forEach((bar, i) => {
        const h = Math.max(2, (user.history[i] / peak) * 50) * gsap.parseEase('power3.out')(clamp(grow.t * 1.9 - i * 0.032))
        bar.setAttribute('height', h.toFixed(1))
        bar.setAttribute('y', (54 - h).toFixed(1))
      })
    draw()
    tl.to(grow, { t: 1, duration: 1, ease: 'none', onUpdate: draw }, 0.2)
    return () => {
      tl.progress(1).kill()
    }
  }, [reduce, user.id])

  const close = () => {
    if (reduce || !panel.current) return onClose()
    gsap.to(panel.current, { x: 36, opacity: 0, scale: 0.975, duration: 0.22, ease: 'power2.in', onComplete: onClose })
  }

  return (
    <aside ref={panel} className="crg-profile" aria-label={`Account of ${user.name}`}>
      <header className="crg-profile__head" data-in>
        <Avatar name={user.name} photo={user.photo} hue={user.hue} size={52} />
        <span className="crg-profile__names">
          <span className="crg-profile__name">{user.name}</span>
          <span className="crg-profile__mail">{user.email}</span>
          <span className="crg-profile__pills">
            <Pill kind="plan" value={user.plan} reduce={reduce} />
            <Pill kind="status" value={user.status} reduce={reduce} />
          </span>
        </span>
        <button type="button" className="crg-icon" aria-label="Close" onClick={close}>
          <X size={15} />
        </button>
      </header>

      {user.note && (
        <p className="crg-profile__note" data-in data-tone={blocked ? 'down' : 'warn'}>
          <TriangleAlert size={13} strokeWidth={2.4} />
          {user.note}
        </p>
      )}

      <dl className="crg-profile__facts" data-in>
        {[
          ['MRR', user.mrr ? usd(user.mrr) : '$0'],
          ['Paid in all', usd(user.paid)],
          ['Joined', shortDate(user.joined)],
          ['Last active', user.seen],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="crg-profile__block" data-in>
        <span className="crg-profile__label">
          Activity <span>last 4 weeks</span>
        </span>
        <svg className="crg-profile__history" width="312" height="54" viewBox="0 0 312 54" aria-hidden data-tone={user.status === 'Flagged' || blocked ? 'warn' : 'plain'}>
          <g ref={bars}>
            {user.history.map((v, i) => {
              const h = Math.max(2, (v / peak) * 50)
              return <rect key={i} x={i * 11.2 + 1} y={reduce ? 54 - h : 54} width="7.6" height={reduce ? h : 0} rx="2.4" data-hot={v > peak * 0.55 && user.status !== 'Active' ? '1' : '0'} />
            })}
          </g>
        </svg>
      </div>

      <ul className="crg-profile__recent" data-in>
        {user.recent.map((r) => (
          <li key={r.what}>
            <span>{r.what}</span>
            <time>{r.when}</time>
          </li>
        ))}
      </ul>

      <footer className="crg-profile__actions" data-in>
        {blocked ? (
          <button type="button" className="crg-btn" data-kind="plain" onClick={() => onStatus(user.id, null)}>
            <Undo2 size={14} /> Reinstate account
          </button>
        ) : (
          <button type="button" className="crg-btn" data-kind="danger" onClick={() => onStatus(user.id, 'Suspended')}>
            <Ban size={14} /> Suspend account
          </button>
        )}
        <button type="button" className="crg-btn" data-kind="plain" disabled={blocked} onClick={() => onStatus(user.id, user.status === 'Restricted' ? null : 'Restricted')}>
          <Lock size={14} /> {user.status === 'Restricted' ? 'Lift limits' : 'Restrict'}
        </button>
        <button type="button" className="crg-btn" data-kind="ghost" aria-label={`Message ${user.name}`}>
          <Mail size={14} />
        </button>
      </footer>
    </aside>
  )
}

interface Props {
  /** The accounts to list: already filtered, as they are at the moment under the playhead. */
  users: User[]
  /** How many accounts match in all. */
  matching: number
  filter: UserFilter
  onFilter(filter: UserFilter): void
  query: string
  onQuery(text: string): void
  open: User | null
  onOpen(id: string | null): void
  onStatus(id: string, status: Status | null): void
}

/** Users: the directory, one account in detail, and how the user base is made up. */
export const Users = memo(function Users({ users, matching, filter, onFilter, query, onQuery, open, onOpen, onStatus }: Props) {
  const { reduce } = useRoom()
  return (
    <div className="crg-users">
      <section className="crg-card crg-directory" data-rise>
        <header className="crg-directory__head">
          <h2 className="crg-card__title">
            Users <Figure look="count" value={(m) => m.total} digits={5} />
          </h2>
          <label className="crg-search">
            <Search size={14} />
            <input type="search" value={query} placeholder="Search users…" aria-label="Search users" onChange={(e) => onQuery(e.target.value)} />
          </label>
          <Segmented value={filter} options={USER_FILTERS} onChange={onFilter} name="Show" />
        </header>
        <div className="crg-directory__cols" aria-hidden>
          <span>User</span>
          <span>Plan</span>
          <span>Status</span>
          <span>Location</span>
          <span>Last active</span>
          <span>MRR</span>
        </div>
        <FlowList items={users} keyOf={(u) => u.id} row={48} rows={DIRECTORY_ROWS} reduce={reduce}>
          {(user) => <Row user={user} open={open?.id === user.id} onOpen={onOpen} />}
        </FlowList>
        {users.length === 0 && <p className="crg-directory__none">No account matches “{query}”.</p>}
        <footer className="crg-directory__foot">
          <span>
            Showing {users.length} of {filter === 'all' && !query ? <Reading text={(m) => count(m.total)} /> : matching}
          </span>
          <span className="crg-directory__stats">
            <span>
              <i data-tone="up" /> Active <Reading text={(m) => count(m.total - m.suspended)} />
            </span>
            <span>
              <i data-tone="down" /> Suspended <Figure value={(m) => m.suspended} digits={3} />
            </span>
          </span>
        </footer>
      </section>

      <div className="crg-users__side">
        <Card title="Free vs paid" aside={<Reading look="stat" text={(m) => `${m.conversion.toFixed(1)}% paying`} />}>
          <PlanMix />
        </Card>
        <Card title="Segments" aside={<span className="crg-card__range">by activity</span>}>
          <RankBars rows={SEGMENT_ROWS} shares={(m) => segmentShares(m.day)} total={(m) => m.total} text={count} delay={0.3} dense />
        </Card>
        <Card title="Retention by cohort" aside={<span className="crg-card__range">% still active</span>}>
          <CohortGrid delay={0.35} />
        </Card>
      </div>

      {open && <Profile key={open.id} user={open} onClose={() => onOpen(null)} onStatus={onStatus} />}
    </div>
  )
})
