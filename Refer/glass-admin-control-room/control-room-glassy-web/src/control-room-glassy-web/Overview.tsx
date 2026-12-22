import { memo, useRef, type Ref } from 'react'
import { ArrowUpRight, CreditCard, RotateCcw, ShieldAlert, Sparkles, TriangleAlert, UserPlus } from './control-room-glassy-icons'
import { clamp, useDraw, useRoom } from './playhead'
import { PlanDonut, Ring, Spark, WeekBars, write } from './charts'
import { FlowList } from './FlowList'
import { GrowthChart } from './GrowthChart'
import { WorldMap, type WorldMapHandle } from './WorldMap'
import { Avatar, Card, Delta, Figure, Key, Reading, Tile } from './pieces'
import type { Activity, ActivityKind } from './data'
import { SERIES, count, usd } from './series'

const KIND_ICON: Record<ActivityKind, typeof UserPlus> = { signup: UserPlus, upgrade: ArrowUpRight, payment: CreditCard, failed: TriangleAlert, refund: RotateCcw, cancel: ShieldAlert, system: Sparkles }

/** DAU, WAU and MAU as three bars on one scale, so their ratio is seen. */
function ActiveBars() {
  const fills = useRef<(HTMLSpanElement | null)[]>([])
  const values = useRef<(HTMLSpanElement | null)[]>([])
  useDraw(
    (m, rise) => {
      ;[m.dau, m.wau, m.mau].forEach((v, i) => {
        const grown = clamp(rise * 1.6 - i * 0.18)
        const fill = fills.current[i]
        if (fill) fill.style.transform = `scaleX(${((v / m.mau) * grown).toFixed(4)})`
        write(values.current[i], count(v * grown))
      })
    },
    { delay: 0.3, duration: 1.2 },
  )
  return (
    <ul className="crg-active">
      {[
        ['DAU', 'Daily', 'var(--c2)'],
        ['WAU', 'Weekly', 'var(--c3)'],
        ['MAU', 'Monthly', 'var(--c1)'],
      ].map(([short, long, color], i) => (
        <li key={short} className="crg-active__row">
          <span className="crg-active__name">
            <b>{short}</b> {long}
          </span>
          <span
            className="crg-active__value"
            ref={(el) => {
              values.current[i] = el
            }}
          />
          <span className="crg-active__track">
            <span
              className="crg-active__fill"
              style={{ background: color }}
              ref={(el) => {
                fills.current[i] = el
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

function FeedRow({ item }: { item: Activity }) {
  const Icon = KIND_ICON[item.kind]
  return (
    <div className="crg-feed__row" data-kind={item.kind}>
      <span className="crg-feed__who">
        {item.photo || item.hue !== undefined ? <Avatar name={item.who} photo={item.photo} hue={item.hue} size={30} /> : <span className="crg-feed__system" />}
        <span className="crg-feed__badge">
          <Icon size={9} strokeWidth={2.6} />
        </span>
      </span>
      <span className="crg-feed__text">
        <span className="crg-feed__line">{item.who}</span>
        <span className="crg-feed__detail">
          {item.text[0].toUpperCase()}
          {item.text.slice(1)} · {item.detail}
        </span>
      </span>
      <span className="crg-feed__end">
        {item.amount !== undefined && (
          <span className="crg-feed__amount" data-tone={item.amount >= 0 ? 'up' : 'down'}>
            {item.amount >= 0 ? '+' : ''}
            {usd(item.amount)}
          </span>
        )}
        <span className="crg-feed__time">{item.time}</span>
      </span>
    </div>
  )
}

interface Props {
  /** The latest activity at the moment under the playhead, newest first. */
  feed: Activity[]
  map: Ref<WorldMapHandle>
  /** Rings go out from a place on the map when something arrives. */
  rings: boolean
}

/** Overview: the health of the business at a glance. */
export const Overview = memo(function Overview({ feed, map, rings }: Props) {
  const { reduce } = useRoom()
  return (
    <div className="crg-overview">
      <div className="crg-tiles" data-count="5">
        <Tile label="Revenue · 30 days" figure={<Figure value={(m) => m.revenue30} digits={6} prefix="$" />} under={<Delta value={(m) => m.revenueGrowth} note="vs prev. 30 d" />} chart={<Spark series={SERIES.revenueSmooth} color="var(--c1)" delay={0.2} />} />
        <Tile label="Total users" figure={<Figure value={(m) => m.total} digits={5} delay={0.06} />} under={<Delta value={(m) => m.userGrowth} note="in 30 days" />} chart={<Spark series={SERIES.total} color="var(--c2)" delay={0.26} />} />
        <Tile
          label="New registrations"
          figure={<Figure value={(m) => m.signupsToday} digits={3} delay={0.12} />}
          under={<Reading look="note" text={(m) => `${count(m.signupsWeek)} this week`} />}
          chart={<WeekBars series={SERIES.signups} color="var(--c3)" delay={0.3} />}
        />
        <Tile
          label="Conversion"
          figure={<Figure value={(m) => m.conversion} digits={2} decimals={1} suffix="%" delay={0.18} />}
          under={<Reading look="note" text={(m) => `${count(m.paid)} paying`} />}
          chart={<Ring value={(m) => m.conversion} full={8} color="var(--c4)" delay={0.36} />}
        />
        <Tile
          label="Retention"
          figure={<Figure value={(m) => m.retention} digits={2} decimals={1} suffix="%" delay={0.24} />}
          under={<span className="crg-tile__note">Still active in week 4</span>}
          chart={<Ring value={(m) => m.retention} full={100} color="var(--c5)" delay={0.42} />}
        />
      </div>

      <Card
        title="Revenue & user growth"
        aside={
          <span className="crg-keys">
            <Key color="var(--c1)">Revenue / day</Key>
            <Key color="var(--c2)">Active users</Key>
            <span className="crg-card__range">90 days</span>
          </span>
        }
      >
        <GrowthChart delay={0.1} />
      </Card>

      <div className="crg-overview__mid">
        <Card title="Active users" aside={<Reading look="stat" text={(m) => `${((m.dau / m.mau) * 100).toFixed(1)}% stickiness`} />}>
          <ActiveBars />
        </Card>
        <Card title="MRR by plan">
          <PlanDonut delay={0.35} />
        </Card>
      </div>

      <div className="crg-overview__side">
        <Card
          title="Live now"
          aside={
            <span className="crg-card__live">
              <Figure value={(m) => m.online} digits={4} delay={0.3} /> online
            </span>
          }
        >
          <WorldMap ref={map} delay={0.25} rings={rings} />
        </Card>
        <Card title="Recent activity" area="feed">
          <FlowList items={feed} keyOf={(a) => a.id} row={48} rows={4} reduce={reduce} stagger={0.07}>
            {(item) => <FeedRow item={item} />}
          </FlowList>
        </Card>
      </div>
    </div>
  )
})
