import { memo, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { RefreshCw } from './control-room-glassy-icons'
import { useRoom } from './playhead'
import { RankBars, Ring, Spark, Waterfall, type RankRow } from './charts'
import { FlowList } from './FlowList'
import { PERIODS, PeriodBars, type Period } from './PeriodBars'
import { Avatar, Card, Delta, Figure, Pill, Reading, Segmented, Tile } from './pieces'
import { userById, type Payment } from './data'
import { PRODUCTS, REGIONS, SERIES, count, productShares, regionShares, usd, type Metrics } from './series'

export type Breakdown = 'plan' | 'product' | 'region'
export const BREAKDOWNS: { id: Breakdown; label: string }[] = [
  { id: 'plan', label: 'Plan' },
  { id: 'product', label: 'Product' },
  { id: 'region', label: 'Region' },
]
/** Payments the list shows at once. */
export const PAYMENT_ROWS = 3

const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--ink-3)']
/** The five largest regions by name; the rest together. */
const TOP_REGIONS = 5
const GROUPS: Record<Breakdown, { rows: RankRow[]; shares(m: Metrics): number[] }> = {
  plan: {
    rows: ['Pro', 'Team', 'Enterprise'].map((label, i) => ({ id: label, label, color: COLORS[i] })),
    shares: (m) => m.byPlan.map((v) => v / m.mrr),
  },
  product: {
    rows: PRODUCTS.map((p, i) => ({ id: p.id, label: p.label, color: COLORS[i] })),
    shares: (m) => productShares(m.day),
  },
  region: {
    rows: [...REGIONS.slice(0, TOP_REGIONS).map((r, i) => ({ id: r.id, label: r.label, tag: r.code, color: COLORS[i] })), { id: 'rest', label: 'Rest of world', tag: '··', color: COLORS[5] }],
    shares: (m) => {
      const all = regionShares(m.day)
      return [...all.slice(0, TOP_REGIONS), all.slice(TOP_REGIONS).reduce((a, b) => a + b, 0)]
    },
  },
}

function PaymentRow({ payment, onRetry }: { payment: Payment; onRetry(id: string): void }) {
  const { reduce } = useRoom()
  const user = userById(payment.user)
  const spin = useRef<HTMLSpanElement>(null)
  const retrying = payment.status === 'Retrying'
  // the only thing that turns by itself: the spinner, while the bank is being asked again
  useLayoutEffect(() => {
    if (!retrying || !spin.current || reduce) return
    const tween = gsap.to(spin.current, { rotation: 360, duration: 0.8, ease: 'none', repeat: -1 })
    return () => {
      tween.kill()
    }
  }, [retrying, reduce])
  return (
    <div className="crg-pay" data-status={payment.status.toLowerCase()}>
      <span className="crg-row__who">
        <Avatar name={user.name} photo={user.photo} hue={user.hue} size={30} />
        <span className="crg-row__names">
          <span className="crg-row__name">{user.name}</span>
          <span className="crg-row__mail">
            {payment.id} · {payment.method}
          </span>
        </span>
      </span>
      <span className="crg-pay__plan">{user.plan}</span>
      <span className="crg-pay__amount">
        {payment.status === 'Refunded' ? '−' : ''}
        {usd(payment.amount)}.00
      </span>
      <span>
        <Pill kind="payment" value={payment.status} reduce={reduce} />
      </span>
      <span className="crg-pay__end">
        {payment.status === 'Failed' || retrying ? (
          <button type="button" className="crg-btn" data-kind="small" disabled={retrying} onClick={() => onRetry(payment.id)}>
            <span ref={spin} className="crg-pay__spin">
              <RefreshCw size={12} strokeWidth={2.4} />
            </span>
            {retrying ? 'Retrying' : 'Retry'}
          </button>
        ) : (
          <span className="crg-pay__when">{payment.status === 'Refunded' ? (payment.note ?? payment.when) : payment.note ? 'Recovered' : payment.when}</span>
        )}
      </span>
    </div>
  )
}

interface Props {
  period: Period
  onPeriod(period: Period): void
  breakdown: Breakdown
  onBreakdown(group: Breakdown): void
  payments: Payment[]
  onRetry(id: string): void
}

/** Revenue: what comes in, where it comes from, and what went wrong on the way. */
export const Revenue = memo(function Revenue({ period, onPeriod, breakdown, onBreakdown, payments, onRetry }: Props) {
  const { reduce } = useRoom()
  const group = GROUPS[breakdown]
  return (
    <div className="crg-revenue">
      <div className="crg-tiles" data-count="4">
        <Tile label="MRR" figure={<Figure value={(m) => m.mrr} digits={6} prefix="$" />} under={<Delta value={(m) => m.mrrGrowth} note="in 30 days" />} chart={<Spark series={SERIES.mrr} color="var(--c1)" delay={0.2} width={70} />} />
        <Tile label="ARR" figure={<Figure value={(m) => m.arr} digits={7} prefix="$" delay={0.06} />} under={<span className="crg-tile__note">MRR × 12</span>} chart={<Spark series={SERIES.paid} color="var(--c2)" delay={0.26} width={56} />} />
        <Tile
          label="ARPU"
          figure={<Figure value={(m) => m.arpu} digits={3} decimals={2} prefix="$" delay={0.12} />}
          under={<Reading look="note" text={(m) => `across ${count(m.paid)} customers`} />}
          chart={<Ring value={(m) => m.arpu} full={60} color="var(--c3)" delay={0.32} />}
        />
        <Tile
          label="Churn rate"
          figure={<Figure value={(m) => m.churn} digits={2} decimals={1} suffix="%" delay={0.18} />}
          under={<span className="crg-tile__note">Customers lost in 30 days</span>}
          chart={<Ring value={(m) => m.churn} full={6} color="var(--down)" delay={0.38} />}
        />
      </div>

      <Card title="Revenue" aside={<Segmented value={period} options={PERIODS} onChange={onPeriod} name="Period" />}>
        <PeriodBars period={period} delay={0.15} />
      </Card>

      <Card title="MRR movement" aside={<span className="crg-card__range">30 days</span>}>
        <Waterfall width={388} delay={0.3} />
      </Card>

      <Card
        area="pay"
        title="Transactions"
        aside={
          <span className="crg-keys">
            <span className="crg-stat" data-tone="plain">
              Refunds <Reading text={(m) => usd(m.refunds30)} />
            </span>
            <span className="crg-stat" data-tone="down">
              Failed <Reading text={(m) => count(m.failedOpen)} />
            </span>
          </span>
        }
      >
        <FlowList items={payments} keyOf={(p) => p.id} row={46} rows={PAYMENT_ROWS} reduce={reduce} stagger={0.07}>
          {(payment) => <PaymentRow payment={payment} onRetry={onRetry} />}
        </FlowList>
      </Card>

      <Card title="Revenue by" aside={<Segmented value={breakdown} options={BREAKDOWNS} onChange={onBreakdown} name="Breakdown" />}>
        <RankBars key={breakdown} rows={group.rows} shares={group.shares} total={(m) => m.revenue30} delay={0.12} dense={group.rows.length > 3} />
      </Card>
    </div>
  )
})
