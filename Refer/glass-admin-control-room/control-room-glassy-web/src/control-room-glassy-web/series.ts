/**
 * One year of one business, day by day.
 *
 * Everything the page shows is derived from a few daily series (sign-ups, customers per plan, cancellations,
 * active users, money collected), so the figures always agree: MRR is customers × price, ARR is MRR × 12, ARPU is
 * MRR ÷ paying customers, and so on. `metricsAt(day)` answers for any moment, also between two days, which is what
 * lets the timeline be dragged smoothly.
 *
 * Replace `build()` with your own history (one entry per day, oldest first) and the page follows.
 */
export const DAYS = 365
/** Index of today, the last day of the series. */
export const TODAY = DAYS - 1
/** Days the timeline covers. */
export const SPAN = 90
/** First day on the timeline. */
export const FIRST = DAYS - SPAN

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** The calendar date of a day of the series (today is Wed, Dec 16, 2026). */
export const dateOf = (day: number) => new Date(2026, 11, 16 - (TODAY - Math.round(day)))
/** "Nov 27" */
export function shortDate(day: number) {
  const d = dateOf(day)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}
/** "Fri, Nov 27, 2026" */
export function longDate(day: number) {
  const d = dateOf(day)
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

export type PlanId = 'pro' | 'team' | 'ent'
export const PRICE: Record<PlanId, number> = { pro: 29, team: 99, ent: 499 }

/** Days that mattered: they are flagged on the timeline and on the growth chart. */
export interface Moment {
  id: string
  day: number
  label: string
  /** The name on the chart, where there is little room. */
  short: string
  note: string
  tone: 'launch' | 'incident' | 'promo' | 'release'
}
const ago = (days: number) => TODAY - days
export const MOMENTS: Moment[] = [
  { id: 'team', day: ago(67), label: 'Team plan launch', short: 'Team plan', note: 'A third paid plan goes on sale', tone: 'launch' },
  { id: 'outage', day: ago(42), label: 'Checkout outage', short: 'Outage', note: '3 h 12 min · payments failed', tone: 'incident' },
  { id: 'promo', day: ago(19), label: 'Black Friday', short: 'Black Friday', note: '40% off annual plans', tone: 'promo' },
  { id: 'v3', day: ago(5), label: 'v3.0 release', short: 'v3.0', note: 'The new editor ships', tone: 'release' },
]
const [TEAM, OUTAGE, PROMO, V3] = MOMENTS.map((m) => m.day)

export interface Region {
  id: string
  label: string
  code: string
  /** Share of revenue today. */
  share: number
  /** How much that share changed over the timeline (0.2 = it was 20 % smaller 90 days ago). */
  drift: number
  /** Longitude, latitude of its place on the map. */
  at: [number, number] | null
}
export const REGIONS: Region[] = [
  { id: 'us', label: 'United States', code: 'US', share: 0.36, drift: -0.06, at: [-97, 39] },
  { id: 'in', label: 'India', code: 'IN', share: 0.17, drift: 0.3, at: [78, 21] },
  { id: 'gb', label: 'United Kingdom', code: 'GB', share: 0.11, drift: 0, at: [-2, 53] },
  { id: 'de', label: 'Germany', code: 'DE', share: 0.09, drift: 0.05, at: [10, 50] },
  { id: 'br', label: 'Brazil', code: 'BR', share: 0.07, drift: 0.2, at: [-49, -14] },
  { id: 'jp', label: 'Japan', code: 'JP', share: 0.06, drift: -0.1, at: [138, 36] },
  { id: 'au', label: 'Australia', code: 'AU', share: 0.05, drift: 0.04, at: [134, -25] },
  { id: 'row', label: 'Rest of world', code: '··', share: 0.09, drift: 0, at: null },
]

export const PRODUCTS = [
  { id: 'editor', label: 'Editor', share: 0.57, drift: -0.08 },
  { id: 'motion', label: 'Motion Kit', share: 0.28, drift: 0.24 },
  { id: 'render', label: 'Cloud Render', share: 0.15, drift: 0.1 },
]

export const SEGMENTS = [
  { id: 'power', label: 'Power users', share: 0.09, drift: 0.16 },
  { id: 'core', label: 'Core', share: 0.23, drift: 0.07 },
  { id: 'casual', label: 'Casual', share: 0.31, drift: 0 },
  { id: 'risk', label: 'At risk', share: 0.13, drift: -0.12 },
  { id: 'dormant', label: 'Dormant', share: 0.24, drift: -0.05 },
]

/** Revenue of the two years before this one (the Yearly bars). */
export const PAST_YEARS = [
  { label: '2024', revenue: 318400 },
  { label: '2025', revenue: 596800 },
]

// ---- the daily series ------------------------------------------------------------------------------

/** A small seeded generator, so the sample looks the same on every load. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Running totals: `sums[i]` is the sum of days 0…i. */
const running = (list: number[]) => {
  let s = 0
  return list.map((v) => (s += v))
}

function build() {
  const random = seeded(11)
  const noise = (amount: number) => 1 - amount / 2 + random() * amount
  /** A lift that starts on a day and fades. */
  const swell = (i: number, at: number, gain: number, decay: number) => (i < at ? 0 : gain * Math.exp(-(i - at) / decay))
  const days = Array.from({ length: DAYS }, (_, i) => i)
  const weekday = days.map((i) => dateOf(i).getDay())

  const signups = days.map((i) => {
    const season = [0.74, 1.04, 1.1, 1.08, 1.03, 0.97, 0.78][weekday[i]]
    const lift = 1 + swell(i, TEAM, 0.45, 4) + swell(i, PROMO, 1.7, 3.2) + swell(i, V3, 0.55, 3) - (i === OUTAGE ? 0.42 : 0)
    return Math.round((58 + 96 * (i / TODAY) ** 1.35) * season * lift * noise(0.14))
  })
  const total = new Array<number>(DAYS)
  total[TODAY] = 48230
  for (let i = TODAY; i > 0; i--) total[i - 1] = total[i] - signups[i]

  /** A count that goes from `from` to `to`, gaining each day in proportion to `weight`. */
  const grow = (from: number, to: number, weight: (i: number) => number) => {
    const sums = running(days.map(weight))
    return sums.map((s) => from + ((to - from) * s) / sums[TODAY])
  }
  const pro = grow(1180, 2140, (i) => signups[i] * (1 + swell(i, PROMO, 1.6, 4)) - (i > OUTAGE && i <= OUTAGE + 3 ? 420 : 0))
  const team = grow(0, 412, (i) => (i < TEAM ? 0 : 1 + 3.2 * Math.exp(-(i - TEAM) / 6) + swell(i, PROMO, 2.4, 4)))
  const ent = days.map((i) => 21 + 17 * (i / TODAY) ** 1.1)
  const paid = days.map((i) => pro[i] + team[i] + ent[i])
  const mrr = days.map((i) => pro[i] * PRICE.pro + team[i] * PRICE.team + ent[i] * PRICE.ent)

  const cancelled = days.map((i) => paid[i] * 0.00078 * (1 + swell(i, OUTAGE + 1, 3.2, 2.5)) * noise(0.3))
  const revenue = days.map((i) => {
    const season = [0.93, 1.03, 1.04, 1.02, 1.01, 1, 0.94][weekday[i]]
    return (mrr[i] / 30.42) * season * noise(0.1) * (1 + swell(i, PROMO, 0.95, 2.6)) * (i === OUTAGE ? 0.52 : 1)
  })
  const refunds = days.map((i) => revenue[i] * (0.011 + swell(i, PROMO + 2, 0.02, 4)))
  const failed = days.map((i) => paid[i] * 0.0011 * noise(0.6) * (1 + (i === OUTAGE ? 9 : 0) + (i === OUTAGE + 1 ? 2.5 : 0)))
  const active = days.map((i) => {
    const season = [0.93, 1.01, 1.03, 1.02, 1.02, 1, 0.92][weekday[i]]
    const lift = 1 - (i === OUTAGE ? 0.27 : 0) + swell(i, V3, 0.13, 5) + swell(i, PROMO, 0.07, 3)
    return total[i] * 0.204 * season * lift * noise(0.03)
  })
  /** How well the people who joined around a day stay (1 = the usual curve). */
  const quality = days.map((i) => 1 + 0.045 * Math.sin(i / 9) - 0.1 * Math.exp(-(((i - OUTAGE + 6) / 7) ** 2)) + 0.07 * Math.min(1, Math.max(0, (i - (V3 - 24)) / 24)))

  // the growth chart draws money with the day-to-day jitter taken out
  const smooth = (list: number[]) => list.map((v, i) => (list[Math.max(0, i - 1)] + v + list[Math.min(TODAY, i + 1)]) / 3)

  return { signups, total, pro, team, ent, paid, mrr, cancelled, revenue, refunds, failed, active, quality, revenueSmooth: smooth(revenue), activeSmooth: smooth(active) }
}

export const SERIES = build()
const SUMS = {
  signups: running(SERIES.signups),
  revenue: running(SERIES.revenue),
  cancelled: running(SERIES.cancelled),
  refunds: running(SERIES.refunds),
  failed: running(SERIES.failed),
  active: running(SERIES.active),
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

/** The value of a daily series at any moment (linear between two days). */
export function sample(list: number[], day: number) {
  const d = clamp(day, 0, TODAY)
  const i = Math.floor(d)
  const next = list[Math.min(TODAY, i + 1)]
  return list[i] + (next - list[i]) * (d - i)
}
/** Sum of the `span` days that end at `day`. */
const over = (sums: number[], day: number, span: number) => sample(sums, day) - (day - span < 0 ? 0 : sample(sums, day - span))

/** Day index of the first day of each month of this year, and of the year itself. */
export const MONTH_STARTS = MONTHS.map((_, m) => TODAY - Math.round((dateOf(TODAY).getTime() - new Date(2026, m, 1).getTime()) / 86400000))
const YEAR_START = MONTH_STARTS[0]

/** Money collected from `from` (a day index) up to the moment `day`. */
export function collected(from: number, to: number, day: number) {
  const end = Math.min(day, to)
  if (end < from - 1) return 0
  return Math.max(0, sample(SUMS.revenue, end) - (from > 0 ? SUMS.revenue[from - 1] : 0))
}

/** Shares of a list (regions, products, segments) at a moment: today's share, walked back by its drift. */
function shares<T extends { share: number; drift: number }>(list: T[], day: number) {
  const back = (TODAY - day) / SPAN
  const raw = list.map((x) => x.share * (1 - x.drift * back))
  const sum = raw.reduce((a, b) => a + b, 0)
  return raw.map((v) => v / sum)
}

/** The usual share of a week's new users still active w weeks later. */
export const RETENTION_CURVE = [1, 0.64, 0.53, 0.47, 0.432, 0.41, 0.395, 0.384]
/** Retention of the people who joined on `start`, `week` weeks later (0–1). */
export const cohort = (start: number, week: number) => (week === 0 ? 1 : RETENTION_CURVE[week] * sample(SERIES.quality, start))

/**
 * What has happened since the page was opened (new sign-ups, upgrades, payments…), on top of the series.
 * It belongs to today: it fades out as the playhead leaves the last day.
 */
export interface Live {
  signups: number
  free: number
  pro: number
  team: number
  ent: number
  revenue: number
  refunds: number
  failed: number
  active: number
  suspended: number
}
export const noLive = (): Live => ({ signups: 0, free: 0, pro: 0, team: 0, ent: 0, revenue: 0, refunds: 0, failed: 0, active: 0, suspended: 0 })

export interface Metrics {
  /** The moment these figures are for (a day index, may be between two days). */
  day: number
  total: number
  free: number
  pro: number
  team: number
  ent: number
  paid: number
  /** Change of total users over 30 days, in percent. */
  userGrowth: number
  signupsToday: number
  signupsWeek: number
  /** Paying share of all users, in percent. */
  conversion: number
  /** Share of new users still active four weeks later, in percent. */
  retention: number
  dau: number
  wau: number
  mau: number
  /** People using the product right now. */
  online: number
  suspended: number
  mrr: number
  mrrGrowth: number
  arr: number
  arpu: number
  /** Paying customers lost in 30 days, in percent. */
  churn: number
  /** Money collected in the last 30 days, and its change against the 30 days before, in percent. */
  revenue30: number
  revenueGrowth: number
  revenueToday: number
  refunds30: number
  /** Failed payments still waiting for a retry. */
  failedOpen: number
  /** MRR by plan: pro, team, enterprise. */
  byPlan: [number, number, number]
  /** MRR gained and lost over 30 days. new + expansion − contraction − churned = net. */
  movement: { fresh: number; expansion: number; contraction: number; churned: number; net: number }
}

export function metricsAt(day: number, live: Live = noLive()): Metrics {
  const d = clamp(day, 0, TODAY)
  // live figures belong to today
  const k = clamp(d - (TODAY - 1))
  const pro = sample(SERIES.pro, d) + live.pro * k
  const team = sample(SERIES.team, d) + live.team * k
  const ent = sample(SERIES.ent, d) + live.ent * k
  const paid = pro + team + ent
  const total = sample(SERIES.total, d) + (live.free + live.pro + live.team + live.ent) * k
  const byPlan: [number, number, number] = [pro * PRICE.pro, team * PRICE.team, ent * PRICE.ent]
  const mrr = byPlan[0] + byPlan[1] + byPlan[2]
  const mrrBefore = sample(SERIES.mrr, d - 30)
  const paidBefore = sample(SERIES.paid, d - 30)

  const revenue30 = over(SUMS.revenue, d, 30) + live.revenue * k
  const revenueBefore = over(SUMS.revenue, d - 30, 30)
  const week = over(SUMS.active, d, 7) / 7
  const dau = sample(SERIES.active, d) + live.active * k
  const mau = Math.min(total * 0.82, week * 3.26)

  const lost = over(SUMS.cancelled, d, 30)
  const net = mrr - mrrBefore
  const churned = lost * (mrr / paid)
  const contraction = churned * 0.24
  const expansion = (net + churned + contraction) * 0.31
  const fresh = net + churned + contraction - expansion

  let retention = 0
  for (let j = 0; j < 4; j++) retention += cohort(d - 28 - 7 * j, 4) * 25

  return {
    day: d,
    total,
    free: total - paid,
    pro,
    team,
    ent,
    paid,
    userGrowth: (total / sample(SERIES.total, d - 30) - 1) * 100,
    signupsToday: sample(SERIES.signups, d) + live.signups * k,
    signupsWeek: over(SUMS.signups, d, 7) + live.signups * k,
    conversion: (paid / total) * 100,
    retention,
    dau,
    wau: week * 2.17,
    mau,
    online: dau * 0.118,
    suspended: total * 0.0027 + live.suspended * k,
    mrr,
    mrrGrowth: (mrr / mrrBefore - 1) * 100,
    arr: mrr * 12,
    arpu: mrr / paid,
    churn: (lost / paidBefore) * 100,
    revenue30,
    revenueGrowth: (revenue30 / revenueBefore - 1) * 100,
    revenueToday: sample(SERIES.revenue, d) + live.revenue * k,
    refunds30: over(SUMS.refunds, d, 30) + live.refunds * k,
    failedOpen: Math.max(0, over(SUMS.failed, d, 5) * 0.4 + live.failed * k),
    byPlan,
    movement: { fresh, expansion, contraction, churned, net },
  }
}

export const regionShares = (day: number) => shares(REGIONS, day)
export const productShares = (day: number) => shares(PRODUCTS, day)
export const segmentShares = (day: number) => shares(SEGMENTS, day)

/** This year's money so far, at a moment. */
export const yearToDate = (day: number) => collected(YEAR_START, TODAY, day)

// ---- formatting ------------------------------------------------------------------------------------

const group = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
/** "$121,810" */
export const usd = (n: number) => `${n < 0 ? '−' : ''}$${group(Math.abs(n))}`
/** "48,230" */
export const count = (n: number) => group(n)
/** "121.8k", "1.46M" */
export function compact(n: number) {
  const a = Math.abs(n)
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (a >= 1e4) return `${(n / 1e3).toFixed(1)}k`
  if (a >= 1e3) return `${(n / 1e3).toFixed(2)}k`
  return String(Math.round(n))
}
/** A label for an axis: "$75k", "$1.5M". */
export function tick(n: number) {
  if (n >= 1e6) return `$${+(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `$${+(n / 1e3).toFixed(1)}k`
  return `$${Math.round(n)}`
}
/** "+18.4%" */
export const signed = (percent: number) => `${percent >= 0 ? '+' : '−'}${Math.abs(percent).toFixed(1)}%`
