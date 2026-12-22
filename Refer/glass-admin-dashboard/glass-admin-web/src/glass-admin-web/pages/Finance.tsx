import { useRef, useState } from 'react'
import { Head, Num, Seg, fmt, useRise, TIMING } from '../kit'
import { Columns, CrossChart, Donut } from '../charts'
import { AI_MODELS, AI_PER_USER, AI_WEEKS, AI_WEEK_LABELS, ARPU, COST_PER_USER, EXPENSE, KPI, MONTH_YEARS, MONTHS, NET, REV, REVENUE, SPARK, SPEND, EXP } from '../data'
import { IconFinance, IconSpark, IconUsers, IconOrders } from '../icons'
import { TallTile } from './Tiles'

type Range = '6m' | '1y' | 'all'
const SLICE: Record<Range, number> = { '6m': 6, '1y': 12, all: 18 }

const k = (v: number) => (Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(2)}M` : `$${Math.round(v)}K`)

function Legend({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <span className="ga-row" style={{ gap: 6, fontSize: 11.5 }}>
      {swatch}
      <span className="ga-soft">{label}</span>
    </span>
  )
}

/** The signature chart: green where revenue is above expenses, red where it is below. */
function Cross() {
  const [range, setRange] = useState<Range>('all')
  const n = SLICE[range]
  const months = (range === 'all' ? MONTH_YEARS.map((m, i) => (i % 2 ? MONTHS[i] : m.replace(' 20', " '"))) : MONTHS).slice(-n)
  const profitable = REVENUE.slice(-6).every((r, i) => r > EXPENSE.slice(-6)[i])
  return (
    <>
      <div className="ga-head">
        <div>
          <div className="ga-title">Revenue vs expenses</div>
          <div className="ga-row" style={{ gap: 10, marginTop: 6 }}>
            <Num value={NET * 1000} format={(v) => `+${fmt.money(v)}`} size="mid" />
            <span className="ga-soft" style={{ fontSize: 12.5 }}>
              net profit in November
            </span>
            {profitable && (
              <span className="ga-pill" style={{ color: 'var(--ga-up)', background: 'color-mix(in srgb, var(--ga-up) 14%, transparent)' }}>
                Profitable 6 months running
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
          <Seg
            value={range}
            name="range"
            onChange={setRange}
            options={[
              { id: '6m', label: '6M' },
              { id: '1y', label: '1Y' },
              { id: 'all', label: 'All' },
            ]}
          />
          <div className="ga-row" style={{ gap: 14 }}>
            <Legend label="Revenue" swatch={<span style={{ width: 16, height: 2.4, borderRadius: 2, background: 'var(--ga-accent2)' }} />} />
            <Legend label="Expenses" swatch={<span style={{ width: 16, height: 2.4, borderRadius: 2, background: 'var(--ga-accent4)' }} />} />
            <Legend label="Profit" swatch={<span style={{ width: 10, height: 10, borderRadius: 3, background: 'color-mix(in srgb, var(--ga-up) 55%, transparent)' }} />} />
            <Legend label="Loss" swatch={<span style={{ width: 10, height: 10, borderRadius: 3, background: 'color-mix(in srgb, var(--ga-down) 55%, transparent)' }} />} />
          </div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <CrossChart width={764} height={286} months={months} revenue={REVENUE.slice(-n)} expense={EXPENSE.slice(-n)} money={k} />
      </div>
    </>
  )
}

/** Where a user's dollar goes: AI, everything else, and what is left. */
function Unit() {
  const parts = [
    { label: 'AI per user', v: AI_PER_USER, c: 'var(--ga-accent3)' },
    { label: 'Other cost', v: COST_PER_USER - AI_PER_USER, c: 'var(--ga-accent2)' },
    { label: 'Margin', v: ARPU - COST_PER_USER, c: 'var(--ga-up)' },
  ]
  const segs = useRef<(HTMLSpanElement | null)[]>([])
  useRise((p) => segs.current.forEach((s, i) => s && (s.style.flexGrow = String(Math.max(0.0001, parts[i].v * p)))), TIMING.draw, 0.1)
  const rows = [
    { label: 'Revenue per user', v: ARPU, f: (v: number) => `$${v.toFixed(2)}` },
    { label: 'Cost per user', v: COST_PER_USER, f: (v: number) => `$${v.toFixed(2)}` },
    { label: 'AI cost per user', v: AI_PER_USER, f: (v: number) => `$${v.toFixed(2)}` },
    { label: 'Operating margin', v: (NET / REV) * 100, f: (v: number) => `${v.toFixed(1)}%` },
    { label: 'LTV : CAC', v: 4.2, f: (v: number) => `${v.toFixed(1)}×` },
    { label: 'Payback', v: 5.1, f: (v: number) => `${v.toFixed(1)} mo` },
  ]
  return (
    <>
      <Head title="Unit economics" note="Per active user, monthly" right={<span className="ga-title">${ARPU.toFixed(2)} / user</span>} />
      <div style={{ display: 'flex', gap: 3, height: 12, marginTop: 14 }}>
        {parts.map((p, i) => (
          <span
            key={p.label}
            ref={(el) => {
              segs.current[i] = el
            }}
            style={{ flexGrow: 0.0001, flexBasis: 0, background: p.c, borderRadius: 4 }}
          />
        ))}
        <span style={{ flexGrow: 0.0001 }} />
      </div>
      <div className="ga-row" style={{ gap: 12, marginTop: 8 }}>
        {parts.map((p) => (
          <span key={p.label} className="ga-row" style={{ gap: 5, fontSize: 11 }}>
            <span className="ga-dot" style={{ background: p.c }} />
            <span className="ga-soft">{p.label}</span>
          </span>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 'auto' }}>
        {rows.map((r, i) => (
          <div key={r.label} style={{ padding: '7px 10px', borderRadius: 11, background: 'var(--ga-well)', lineHeight: 1.25 }}>
            <div className="ga-note" style={{ marginTop: 0 }}>
              {r.label}
            </div>
            <Num value={r.v} format={r.f} extra={i * 0.025} size="title" />
          </div>
        ))}
      </div>
    </>
  )
}

const SPEND_COLORS = ['var(--ga-accent)', 'var(--ga-accent3)', 'var(--ga-accent2)', 'var(--ga-accent4)', 'var(--ga-up)', 'var(--ga-ink3)']

function Spend() {
  return (
    <>
      <Head title="Where the money goes" note="Expenses in November" />
      <div className="ga-row" style={{ gap: 18, marginTop: 'auto', marginBottom: 'auto' }}>
        <Donut size={146} thickness={17} parts={SPEND.map((s, i) => ({ value: s.value, color: SPEND_COLORS[i] }))}>
          <div>
            <div className="ga-note" style={{ marginTop: 0 }}>
              Total
            </div>
            <Num value={EXP * 1000} format={(v) => fmt.money(v)} size="mid" />
          </div>
        </Donut>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9 }}>
          {SPEND.map((s, i) => (
            <span key={s.label} className="ga-row" style={{ gap: 7, fontSize: 12 }}>
              <span className="ga-dot" style={{ background: SPEND_COLORS[i] }} />
              <span className="ga-soft">{s.label}</span>
              <span style={{ marginLeft: 'auto', fontWeight: 650 }}>${s.value}K</span>
              <span className="ga-muted" style={{ width: 30, textAlign: 'right' }}>
                {Math.round((s.value / EXP) * 100)}%
              </span>
            </span>
          ))}
        </div>
      </div>
    </>
  )
}

function AiCost() {
  const colors = ['var(--ga-accent)', 'var(--ga-accent2)', 'var(--ga-accent3)', 'var(--ga-accent4)']
  const lastWeek = AI_WEEKS[AI_WEEKS.length - 1].reduce((a, b) => a + b, 0)
  return (
    <>
      <Head title="AI cost by model" note="Per week, last 8 weeks" right={<span className="ga-title">${lastWeek}K / week</span>} />
      <div className="ga-row" style={{ gap: 14, marginTop: 10 }}>
        {AI_MODELS.map((m, i) => (
          <span key={m} className="ga-row" style={{ gap: 6, fontSize: 11.5 }}>
            <span className="ga-dot" style={{ background: colors[i] }} />
            <span className="ga-soft">{m}</span>
          </span>
        ))}
      </div>
      <div style={{ marginTop: 'auto' }}>
        <Columns width={384} height={186} data={AI_WEEKS} colors={colors} labels={AI_WEEK_LABELS} format={(v) => `$${Math.round(v)}K`} />
      </div>
    </>
  )
}

export function financeCards() {
  return [
    <TallTile key="rev" icon={<IconFinance size={16} />} label="Revenue" value={KPI.revenue.value} format={(v) => fmt.money(v)} delta={KPI.revenue.delta} spark={SPARK.revenue} color="var(--ga-up)" />,
    <TallTile key="exp" icon={<IconOrders size={16} />} label="Expenses" value={KPI.expense.value} format={(v) => fmt.money(v)} delta={KPI.expense.delta} good="down" spark={SPARK.expense} color="var(--ga-down)" />,
    <TallTile key="ai" icon={<IconSpark size={16} />} label="AI cost" value={KPI.ai.value} format={(v) => fmt.money(v)} delta={KPI.ai.delta} good="down" spark={SPARK.ai} color="var(--ga-accent3)" note="inference, 30 days" />,
    <TallTile key="cpu" icon={<IconUsers size={16} />} label="Cost per user" value={KPI.cpu.value} format={(v) => `$${v.toFixed(2)}`} delta={KPI.cpu.delta} good="down" spark={SPARK.cpu} color="var(--ga-accent2)" note="all costs ÷ users" />,
    <Cross key="cross" />,
    <Unit key="unit" />,
    <Spend key="spend" />,
    <AiCost key="aicost" />,
  ]
}
