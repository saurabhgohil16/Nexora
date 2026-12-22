import { useRef, useState } from 'react'
import { Bar, Head, Num, Seg, fmt, useRise, TIMING } from '../kit'
import { Ring, TrendChart } from '../charts'
import { DAYS, KPI, ORDERS_RECENT, PRODUCTS, REGIONS, SPARK, TODAY, AI_MODELS, AI_WEEKS } from '../data'
import { IconFinance, IconOrders, IconSpark, IconUsers } from '../icons'
import { Tile } from './Tiles'

function Trend() {
  const [measure, setMeasure] = useState<'revenue' | 'users'>('revenue')
  const bf = DAYS.findIndex((d) => d.label === 'Nov 27')
  return (
    <>
      <Head
        title={measure === 'revenue' ? 'Revenue' : 'Daily active users'}
        note="Last 30 days · by day"
        right={
          <Seg
            value={measure}
            name="trend"
            onChange={setMeasure}
            options={[
              { id: 'revenue', label: 'Revenue' },
              { id: 'users', label: 'Users' },
            ]}
          />
        }
      />
      <div style={{ marginTop: 14 }}>
        <TrendChart
          width={704}
          height={222}
          active={measure}
          labels={DAYS.map((d) => d.label)}
          mark={{ index: bf, text: 'Black Friday' }}
          series={[
            { id: 'revenue', values: DAYS.map((d) => d.revenue), format: (v) => fmt.money(v * 1000), tick: (v) => `$${Math.round(v)}K`, color: 'var(--ga-accent)' },
            { id: 'users', values: DAYS.map((d) => d.users), format: (v) => fmt.int(v), tick: (v) => `${Math.round(v / 1000)}K`, color: 'var(--ga-accent2)' },
          ]}
        />
      </div>
    </>
  )
}

/** Today: progress to the daily goal, three figures and the hours so far. */
function Today() {
  const hours = [2.1, 1.6, 1.2, 1, 1.1, 1.6, 2.6, 3.8, 5.1, 6.2, 6.8, 7.4, 7.9, 8.6, 8.1, 7.2]
  const bars = useRef<(HTMLSpanElement | null)[]>([])
  useRise((p) => bars.current.forEach((b, i) => b && (b.style.transform = `scaleY(${Math.max(0, Math.min(1, p * 1.5 - i * 0.03))})`)), TIMING.draw, 0.1)
  return (
    <>
      <Head
        title="Today"
        note="Friday, 19 December"
        right={
          <span className="ga-pill" style={{ color: 'var(--ga-up)', background: 'color-mix(in srgb, var(--ga-up) 14%, transparent)' }}>
            <span className="ga-dot" style={{ background: 'var(--ga-up)' }} />
            Live
          </span>
        }
      />
      <div className="ga-row" style={{ gap: 22, marginTop: 14 }}>
        <Ring share={TODAY.revenue / TODAY.goal} size={128} thickness={13}>
          <div>
            <Num value={(TODAY.revenue / TODAY.goal) * 100} format={(v) => `${Math.round(v)}%`} size="mid" />
            <div className="ga-note">of daily goal</div>
          </div>
        </Ring>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 11 }}>
          {[
            { label: 'Revenue', v: TODAY.revenue * 1000, f: (v: number) => fmt.money(v), c: 'var(--ga-accent)' },
            { label: 'Orders', v: TODAY.orders, f: fmt.int, c: 'var(--ga-accent2)' },
            { label: 'Sign-ups', v: TODAY.signups, f: fmt.int, c: 'var(--ga-accent3)' },
            { label: 'AI requests', v: TODAY.requests * 1e6, f: (v: number) => fmt.k(v), c: 'var(--ga-accent4)' },
          ].map((s, i) => (
            <div key={s.label} className="ga-row" style={{ justifyContent: 'space-between' }}>
              <span className="ga-row" style={{ gap: 8 }}>
                <span className="ga-dot" style={{ background: s.c }} />
                <span className="ga-soft">{s.label}</span>
              </span>
              <Num value={s.v} format={s.f} extra={0.03 * i} size="title" />
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 'auto' }}>
        <div className="ga-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
          <span className="ga-note">Revenue by hour</span>
          <span className="ga-note">00:00 – now</span>
        </div>
        <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 52 }}>
          {Array.from({ length: 24 }, (_, i) => (
            <span
              key={i}
              ref={(el) => {
                bars.current[i] = el
              }}
              style={{
                flex: 1,
                height: i < hours.length ? `${(hours[i] / 8.6) * 100}%` : '12%',
                borderRadius: 4,
                transformOrigin: 'bottom',
                background: i < hours.length ? (i === hours.length - 1 ? 'var(--ga-accent)' : 'color-mix(in srgb, var(--ga-accent) 55%, transparent)') : 'var(--ga-well)',
              }}
            />
          ))}
        </div>
      </div>
    </>
  )
}

const STATUS: Record<string, string> = { Paid: 'var(--ga-up)', Shipped: 'var(--ga-accent2)', Refunded: 'var(--ga-down)' }

function Orders() {
  return (
    <>
      <Head title="Recent orders" note="4,986 orders in the last 30 days" right={<span className="ga-label" style={{ color: 'var(--ga-accent)' }}>View all</span>} />
      <div className="ga-rows" style={{ marginTop: 8 }}>
        {ORDERS_RECENT.map((o) => {
          const p = PRODUCTS[o.product]
          return (
            <div key={o.id} className="ga-row" style={{ height: 34 }}>
              <img className="ga-thumb" src={p.image} alt="" style={{ width: 28, height: 28, borderRadius: 8 }} />
              <div style={{ width: 128 }}>
                <div style={{ fontWeight: 600, fontSize: 12.5, lineHeight: '15px' }}>{p.name}</div>
                <div className="ga-note" style={{ marginTop: 0, lineHeight: '14px', fontSize: 11 }}>
                  {o.id} · {o.qty} × ${p.price}
                </div>
              </div>
              <img className="ga-face" src={o.photo} alt="" />
              <span className="ga-soft" style={{ width: 92, fontSize: 12.5 }}>
                {o.who}
              </span>
              <span style={{ width: 60, fontWeight: 650, textAlign: 'right' }}>${(o.qty * p.price).toLocaleString('en-US')}</span>
              <span className="ga-pill" style={{ marginLeft: 'auto', color: STATUS[o.status], background: `color-mix(in srgb, ${STATUS[o.status]} 14%, transparent)` }}>
                {o.status}
              </span>
              <span className="ga-note" style={{ width: 40, textAlign: 'right', marginTop: 0 }}>
                {o.ago}
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Regions() {
  const colors = ['var(--ga-accent)', 'var(--ga-accent2)', 'var(--ga-accent3)', 'var(--ga-accent4)', 'var(--ga-ink3)']
  return (
    <>
      <Head title="Revenue by region" note="Last 30 days" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 11 }}>
        {REGIONS.map((r, i) => (
          <div key={r.label}>
            <div className="ga-row" style={{ justifyContent: 'space-between', marginBottom: 4, lineHeight: '17px' }}>
              <span className="ga-soft" style={{ fontSize: 12.5 }}>
                {r.label}
              </span>
              <Num value={r.share} format={(v) => `${Math.round(v)}%`} extra={i * 0.03} size="title" />
            </div>
            <Bar share={r.share / 40} color={colors[i]} extra={0.06 + i * 0.04} />
          </div>
        ))}
      </div>
    </>
  )
}

function AiUsage() {
  const week = AI_WEEKS[AI_WEEKS.length - 1]
  const total = week.reduce((a, b) => a + b, 0)
  const colors = ['var(--ga-accent)', 'var(--ga-accent2)', 'var(--ga-accent3)', 'var(--ga-accent4)']
  const segs = useRef<(HTMLSpanElement | null)[]>([])
  useRise((p) => segs.current.forEach((s, i) => s && (s.style.flexGrow = String(Math.max(0.0001, week[i] * p)))), TIMING.draw, 0.1)
  return (
    <>
      <Head
        title="AI assistant"
        note="Today"
        right={
          <span className="ga-ico" style={{ ['--c' as string]: 'var(--ga-accent3)' }}>
            <IconSpark size={16} />
          </span>
        }
      />
      <div style={{ marginTop: 12 }}>
        <Num value={TODAY.requests * 1e6} format={(v) => fmt.k(v)} size="big" />
        <span className="ga-soft" style={{ marginLeft: 8 }}>
          requests
        </span>
      </div>
      <div className="ga-row" style={{ gap: 18, marginTop: 12 }}>
        <div>
          <div className="ga-note">Latency p50</div>
          <Num value={412} format={(v) => `${Math.round(v)} ms`} size="title" />
        </div>
        <div>
          <div className="ga-note">Cost today</div>
          <Num value={13_940} format={(v) => fmt.money(v)} size="title" />
        </div>
        <div>
          <div className="ga-note">Success</div>
          <Num value={99.8} format={(v) => `${v.toFixed(1)}%`} size="title" />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, height: 9, marginTop: 'auto', borderRadius: 99, overflow: 'hidden' }}>
        {week.map((_, i) => (
          <span
            key={i}
            ref={(el) => {
              segs.current[i] = el
            }}
            style={{ flexGrow: 0.0001, flexBasis: 0, background: colors[i], borderRadius: 3 }}
          />
        ))}
        <span style={{ flexGrow: 0.0001 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', marginTop: 10 }}>
        {AI_MODELS.map((m, i) => (
          <span key={m} className="ga-row" style={{ gap: 7, fontSize: 12 }}>
            <span className="ga-dot" style={{ background: colors[i] }} />
            <span className="ga-soft">{m}</span>
            <span style={{ marginLeft: 'auto', fontWeight: 600 }}>{Math.round((week[i] / total) * 100)}%</span>
          </span>
        ))}
      </div>
    </>
  )
}

export function homeCards() {
  return [
    <Tile key="rev" icon={<IconFinance size={16} />} label="Revenue" value={KPI.revenue.value} format={(v) => fmt.money(v)} delta={KPI.revenue.delta} spark={SPARK.revenue} />,
    <Tile key="usr" icon={<IconUsers size={16} />} label="Active users" value={KPI.users.value} format={fmt.int} delta={KPI.users.delta} spark={SPARK.users} color="var(--ga-accent2)" />,
    <Tile key="ord" icon={<IconOrders size={16} />} label="Orders" value={KPI.orders.value} format={fmt.int} delta={KPI.orders.delta} spark={SPARK.orders} color="var(--ga-accent3)" />,
    <Tile key="net" icon={<IconSpark size={16} />} label="Net profit" value={KPI.net.value} format={(v) => fmt.money(v)} delta={KPI.net.delta} spark={SPARK.net} color="var(--ga-up)" />,
    <Trend key="trend" />,
    <Today key="today" />,
    <Orders key="orders" />,
    <Regions key="regions" />,
    <AiUsage key="ai" />,
  ]
}
