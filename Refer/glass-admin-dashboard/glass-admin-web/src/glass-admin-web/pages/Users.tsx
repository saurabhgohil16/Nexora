import { Fragment, useRef } from 'react'
import { Bar, Head, Num, fmt, useRise, TIMING } from '../kit'
import { Columns, Donut, HeatMap } from '../charts'
import { CITIES, COHORTS, COUNTRIES, DEVICES, KPI, MAU, SPARK, WEEKLY_SIGNUPS, WEEK_LABELS } from '../data'
import { IconCalendar, IconSpark, IconUsers } from '../icons'
import { Tile } from './Tiles'

function World() {
  return (
    <>
      <Head
        title="Where your users are"
        note="Active users by city · last 30 days"
        right={
          <span className="ga-row" style={{ gap: 8 }}>
            <span className="ga-note" style={{ marginTop: 0 }}>
              Fewer
            </span>
            <span style={{ width: 92, height: 7, borderRadius: 99, background: 'linear-gradient(90deg, var(--ga-ink3), var(--ga-accent), var(--ga-accent3), var(--ga-accent4))' }} />
            <span className="ga-note" style={{ marginTop: 0 }}>
              More
            </span>
          </span>
        }
      />
      <div style={{ marginTop: 14 }}>
        <HeatMap cities={CITIES} width={760} height={270} format={(c) => fmt.int(c.users)} />
      </div>
    </>
  )
}

function Countries() {
  const max = COUNTRIES[0].users
  return (
    <>
      <Head title="Top countries" note={`${fmt.int(MAU)} active users`} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 13, marginTop: 16 }}>
        {COUNTRIES.map((c, i) => (
          <div key={c.code}>
            <div className="ga-row" style={{ marginBottom: 6 }}>
              <span className="ga-code">{c.code}</span>
              <span style={{ fontWeight: 550, flex: 1 }}>{c.name}</span>
              <Num value={c.users} format={fmt.int} extra={i * 0.03} size="title" />
              <span className="ga-note" style={{ marginTop: 0, width: 44, textAlign: 'right' }}>
                {((c.users / MAU) * 100).toFixed(1)}%
              </span>
            </div>
            <Bar share={c.users / max} extra={0.05 + i * 0.04} color={i === 0 ? 'var(--ga-accent)' : 'color-mix(in srgb, var(--ga-accent) 62%, transparent)'} height={5} />
          </div>
        ))}
      </div>
    </>
  )
}

function Signups() {
  return (
    <>
      <Head title="New sign-ups" note="Per week, last 12 weeks" right={<span className="ga-title">+{fmt.int(KPI.signups.value)}</span>} />
      <div style={{ marginTop: 10 }}>
        <Columns width={416} height={120} data={WEEKLY_SIGNUPS.map((v) => [v])} colors={['var(--ga-accent2)']} labels={WEEK_LABELS} format={(v) => `${v.toFixed(0)}K`} />
      </div>
    </>
  )
}

function Devices() {
  const colors = ['var(--ga-accent)', 'var(--ga-accent2)', 'var(--ga-accent3)', 'var(--ga-accent4)']
  return (
    <>
      <Head title="Devices" note="Share of sessions" />
      <div className="ga-row" style={{ gap: 16, marginTop: 12 }}>
        <Donut size={112} thickness={14} parts={DEVICES.map((d, i) => ({ value: d.share, color: colors[i] }))}>
          <div>
            <div className="ga-title">75%</div>
            <div className="ga-note" style={{ marginTop: 0 }}>
              mobile
            </div>
          </div>
        </Donut>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, flex: 1 }}>
          {DEVICES.map((d, i) => (
            <span key={d.label} className="ga-row" style={{ gap: 7, fontSize: 12.5 }}>
              <span className="ga-dot" style={{ background: colors[i] }} />
              <span className="ga-soft">{d.label}</span>
              <span style={{ marginLeft: 'auto', fontWeight: 650 }}>{d.share}%</span>
            </span>
          ))}
        </div>
      </div>
    </>
  )
}

/** Retention by monthly cohort: the cells light up in a diagonal sweep. */
function Cohorts() {
  const cells = useRef<(HTMLSpanElement | null)[]>([])
  useRise(
    (p) =>
      cells.current.forEach((c) => {
        if (!c) return
        const k = Number(c.dataset.k)
        c.style.opacity = String(Math.max(0, Math.min(1, p * 2.2 - k * 0.12)))
      }),
    TIMING.draw + 0.2,
    0.08,
    'power1.out',
  )
  let n = 0
  return (
    <>
      <Head title="Retention by cohort" note="Share still active, by month after joining" />
      <div style={{ display: 'grid', gridTemplateColumns: '58px repeat(6, 1fr)', gap: 3, marginTop: 8, fontSize: 10 }}>
        <span />
        {[0, 1, 2, 3, 4, 5].map((m) => (
          <span key={m} className="ga-muted" style={{ textAlign: 'center', fontWeight: 600, lineHeight: '13px' }}>
            M{m}
          </span>
        ))}
        {COHORTS.map((c, r) => (
          <Fragment key={r}>
            <span className="ga-soft" style={{ lineHeight: '14px' }}>
              {c.label}
            </span>
            {[0, 1, 2, 3, 4, 5].map((m) => {
              const v = c.cells[m]
              const i = n++
              return (
                <span
                  key={`c${r}-${m}`}
                  ref={(el) => {
                    cells.current[i] = el
                  }}
                  data-k={r + m}
                  style={{
                    height: 14,
                    borderRadius: 4,
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 600,
                    color: v != null && v > 60 ? '#fff' : 'var(--ga-ink2)',
                    background: v == null ? 'transparent' : `color-mix(in srgb, var(--ga-accent) ${Math.round(12 + v * 0.8)}%, transparent)`,
                    opacity: 0,
                  }}
                >
                  {v != null ? v : ''}
                </span>
              )
            })}
          </Fragment>
        ))}
      </div>
    </>
  )
}

export function userCards() {
  return [
    <Tile key="mau" icon={<IconUsers size={16} />} label="Active users" value={KPI.users.value} format={fmt.int} delta={KPI.users.delta} spark={SPARK.users} note="monthly active" />,
    <Tile key="dau" icon={<IconSpark size={16} />} label="Daily active" value={KPI.dau.value} format={fmt.int} delta={KPI.dau.delta} spark={SPARK.dau} color="var(--ga-accent2)" note={`${((KPI.dau.value / KPI.users.value) * 100).toFixed(1)}% of monthly`} />,
    <Tile key="new" icon={<IconCalendar size={16} />} label="New sign-ups" value={KPI.signups.value} format={fmt.int} delta={KPI.signups.delta} spark={SPARK.signups} color="var(--ga-accent3)" note="last 30 days" />,
    <Tile key="ret" icon={<IconUsers size={16} />} label="Retention (D30)" value={KPI.retention.value} format={(v) => `${v.toFixed(1)}%`} delta={KPI.retention.delta} deltaSuffix=" pt" spark={SPARK.retention} color="var(--ga-up)" note="still active after 30 days" />,
    <World key="map" />,
    <Countries key="countries" />,
    <Signups key="signups" />,
    <Devices key="devices" />,
    <Cohorts key="cohorts" />,
  ]
}
