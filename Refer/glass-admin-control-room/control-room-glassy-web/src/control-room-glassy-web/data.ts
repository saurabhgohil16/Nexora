import photoAarav from './assets/portrait-aarav.webp'
import photoGrace from './assets/portrait-grace.webp'
import photoKenji from './assets/portrait-kenji.webp'
import photoLena from './assets/portrait-lena.webp'
import photoRafael from './assets/portrait-rafael.webp'
import photoPriya from './assets/portrait-priya.webp'
import photoMaya from './assets/portrait-maya.webp'
import photoAisha from './assets/portrait-aisha.webp'
import photoNoah from './assets/portrait-noah.webp'
import photoZara from './assets/portrait-zara.webp'
import { MOMENTS, TODAY, type Live } from './series'

/** Sample content: the people, payments and events the page shows. Replace with your API. */

export const ADMIN = { name: 'Maya Chen', role: 'Owner', photo: photoMaya }

export type Plan = 'Free' | 'Pro' | 'Team' | 'Enterprise'
export type Status = 'Active' | 'Trial' | 'Past due' | 'Flagged' | 'Suspended' | 'Restricted'

export interface User {
  id: string
  name: string
  email: string
  photo?: string
  /** Hue of the initials when there is no photo. */
  hue: number
  plan: Plan
  status: Status
  city: string
  country: string
  /** Day of the series the account was created. */
  joined: number
  seen: string
  /** What the account pays per month, and has paid in all. */
  mrr: number
  paid: number
  /** Why the account is flagged or suspended. */
  note?: string
  /** Actions per day over the last four weeks. */
  history: number[]
  recent: { what: string; when: string }[]
}

const ago = (days: number) => TODAY - days

/** Four weeks of activity: a steady rhythm from a seed, or a quiet account that suddenly spikes. */
function activity(seed: number, level: number, spike = false) {
  return Array.from({ length: 28 }, (_, i) => {
    const wave = 0.62 + 0.38 * Math.sin(seed * 1.7 + i * 0.9) * Math.cos(seed + i * 0.37)
    const weekend = (i + seed) % 7 > 4 ? 0.45 : 1
    if (spike) return i > 24 ? level * (2.2 + (i - 24) * 1.3) : level * 0.8 * (0.6 + wave * 0.5)
    return Math.max(1, Math.round(level * wave * weekend))
  })
}

export const USERS: User[] = [
  {
    id: 'hannah',
    name: 'Hannah Schmidt',
    email: 'hannah@nordlicht.de',
    hue: 196,
    plan: 'Free',
    status: 'Active',
    city: 'Munich',
    country: 'DE',
    joined: ago(2),
    seen: 'Just now',
    mrr: 0,
    paid: 0,
    history: activity(3, 14),
    recent: [
      { what: 'Created the project “Landing v2”', when: '4 min ago' },
      { what: 'Invited 2 teammates', when: 'Yesterday' },
      { what: 'Signed up with Google', when: 'Dec 14' },
    ],
  },
  {
    id: 'aarav',
    name: 'Aarav Mehta',
    email: 'aarav@northwind.io',
    photo: photoAarav,
    hue: 24,
    plan: 'Team',
    status: 'Active',
    city: 'Bengaluru',
    country: 'IN',
    joined: ago(212),
    seen: '2 min ago',
    mrr: 99,
    paid: 594,
    history: activity(5, 46),
    recent: [
      { what: 'Exported 14 renders', when: '2 min ago' },
      { what: 'Added a seat for Ishaan', when: '3 h ago' },
      { what: 'Paid $99.00 · UPI', when: 'Dec 13' },
    ],
  },
  {
    id: 'lena',
    name: 'Lena Fischer',
    email: 'lena@kollektiv.de',
    photo: photoLena,
    hue: 12,
    plan: 'Pro',
    status: 'Active',
    city: 'Berlin',
    country: 'DE',
    joined: ago(131),
    seen: '6 min ago',
    mrr: 29,
    paid: 145,
    history: activity(8, 31),
    recent: [
      { what: 'Published “Autumn lookbook”', when: '6 min ago' },
      { what: 'Paid $29.00 · SEPA', when: 'Today' },
      { what: 'Changed the workspace name', when: 'Dec 9' },
    ],
  },
  {
    id: 'marcus',
    name: 'Marcus Hale',
    email: 'm.hale@quickmail.cc',
    hue: 38,
    plan: 'Free',
    status: 'Flagged',
    city: 'Reno',
    country: 'US',
    joined: ago(9),
    seen: '11 min ago',
    mrr: 0,
    paid: 0,
    note: '214 failed sign-ins and 9,400 API calls in 24 hours',
    history: activity(2, 60, true),
    recent: [
      { what: '9,400 API calls from 31 addresses', when: 'Last 24 h' },
      { what: '214 failed sign-ins', when: 'Last 24 h' },
      { what: 'Signed up with email', when: 'Dec 7' },
    ],
  },
  {
    id: 'noah',
    name: 'Noah Williams',
    email: 'noah@brightside.co',
    photo: photoNoah,
    hue: 44,
    plan: 'Enterprise',
    status: 'Active',
    city: 'Austin',
    country: 'US',
    joined: ago(301),
    seen: '18 min ago',
    mrr: 499,
    paid: 4990,
    history: activity(13, 72),
    recent: [
      { what: 'Paid $499.00 · Visa', when: '2 min ago' },
      { what: 'Enabled single sign-on', when: 'Dec 10' },
      { what: 'Added 6 seats', when: 'Dec 2' },
    ],
  },
  {
    id: 'priya',
    name: 'Priya Sharma',
    email: 'priya@tessel.in',
    photo: photoPriya,
    hue: 330,
    plan: 'Team',
    status: 'Past due',
    city: 'Mumbai',
    country: 'IN',
    joined: ago(19),
    seen: '25 min ago',
    mrr: 99,
    paid: 59,
    note: 'Card declined on Dec 16',
    history: activity(21, 38),
    recent: [
      { what: 'Payment failed · card declined', when: '14 min ago' },
      { what: 'Shared a board with 4 people', when: 'Yesterday' },
      { what: 'Joined on the Black Friday offer', when: 'Nov 27' },
    ],
  },
  {
    id: 'kenji',
    name: 'Kenji Tanaka',
    email: 'kenji@hoshi.jp',
    photo: photoKenji,
    hue: 210,
    plan: 'Enterprise',
    status: 'Active',
    city: 'Tokyo',
    country: 'JP',
    joined: ago(188),
    seen: '40 min ago',
    mrr: 499,
    paid: 2994,
    history: activity(17, 55),
    recent: [
      { what: 'Rendered 212 frames in the cloud', when: '40 min ago' },
      { what: 'Paid $499.00 · Amex', when: 'Today' },
      { what: 'Created an API key', when: 'Dec 8' },
    ],
  },
  {
    id: 'grace',
    name: 'Grace Okafor',
    email: 'grace@openledger.org',
    photo: photoGrace,
    hue: 150,
    plan: 'Pro',
    status: 'Active',
    city: 'London',
    country: 'GB',
    joined: ago(96),
    seen: '1 h ago',
    mrr: 29,
    paid: 87,
    history: activity(9, 22),
    recent: [
      { what: 'Opened “Q4 report”', when: '1 h ago' },
      { what: 'Paid $29.00 · Visa', when: 'Today' },
      { what: 'Turned on two-step sign-in', when: 'Nov 30' },
    ],
  },
  {
    id: 'zara',
    name: 'Zara Ali',
    email: 'zara@fieldnotes.app',
    photo: photoZara,
    hue: 280,
    plan: 'Pro',
    status: 'Trial',
    city: 'Dubai',
    country: 'AE',
    joined: ago(6),
    seen: '2 h ago',
    mrr: 0,
    paid: 0,
    history: activity(4, 27),
    recent: [
      { what: 'Tried Motion Kit', when: '2 h ago' },
      { what: 'Started a Pro trial · 8 days left', when: 'Dec 10' },
      { what: 'Signed up with Apple', when: 'Dec 10' },
    ],
  },
  {
    id: 'rafael',
    name: 'Rafael Costa',
    email: 'rafael@pixelforge.com.br',
    photo: photoRafael,
    hue: 100,
    plan: 'Team',
    status: 'Active',
    city: 'São Paulo',
    country: 'BR',
    joined: ago(64),
    seen: '3 h ago',
    mrr: 99,
    paid: 157,
    history: activity(11, 41),
    recent: [
      { what: 'Upgraded from Pro to Team', when: 'Today' },
      { what: 'Invited 5 teammates', when: 'Today' },
      { what: 'Paid $29.00 · Mastercard', when: 'Nov 16' },
    ],
  },
  {
    id: 'aisha',
    name: 'Aisha Rahman',
    email: 'aisha@lumen.works',
    photo: photoAisha,
    hue: 172,
    plan: 'Pro',
    status: 'Active',
    city: 'Kuala Lumpur',
    country: 'MY',
    joined: ago(44),
    seen: '5 h ago',
    mrr: 29,
    paid: 58,
    history: activity(6, 19),
    recent: [
      { what: 'Uploaded 38 assets', when: '5 h ago' },
      { what: 'Paid $29.00 · Visa', when: 'Dec 3' },
      { what: 'Upgraded from Free to Pro', when: 'Nov 3' },
    ],
  },
  {
    id: 'oliver',
    name: 'Oliver Brown',
    email: 'oliver@tidewater.au',
    hue: 232,
    plan: 'Free',
    status: 'Active',
    city: 'Sydney',
    country: 'AU',
    joined: ago(4),
    seen: '6 h ago',
    mrr: 0,
    paid: 0,
    history: activity(15, 9),
    recent: [
      { what: 'Finished the welcome tour', when: '6 h ago' },
      { what: 'Signed up with email', when: 'Dec 12' },
    ],
  },
  {
    id: 'camila',
    name: 'Camila Torres',
    email: 'camila@solara.mx',
    hue: 348,
    plan: 'Pro',
    status: 'Active',
    city: 'Mexico City',
    country: 'MX',
    joined: ago(12),
    seen: '8 h ago',
    mrr: 29,
    paid: 0,
    history: activity(19, 16),
    recent: [
      { what: 'Refund issued · $29.00', when: '1 h ago' },
      { what: 'Paid $29.00 twice by mistake', when: 'Today' },
      { what: 'Signed up with Google', when: 'Dec 4' },
    ],
  },
  {
    id: 'daniel',
    name: 'Daniel Kim',
    email: 'daniel@harbor.kr',
    hue: 262,
    plan: 'Free',
    status: 'Active',
    city: 'Seoul',
    country: 'KR',
    joined: ago(77),
    seen: 'Yesterday',
    mrr: 0,
    paid: 0,
    history: activity(23, 7),
    recent: [
      { what: 'Opened “Portfolio”', when: 'Yesterday' },
      { what: 'Reached the free export limit', when: 'Dec 11' },
    ],
  },
  {
    id: 'emma',
    name: 'Emma Clarke',
    email: 'emma@fernhill.uk',
    hue: 2,
    plan: 'Free',
    status: 'Suspended',
    city: 'Leeds',
    country: 'GB',
    joined: ago(120),
    seen: 'Dec 2',
    mrr: 0,
    paid: 87,
    note: 'Three disputed payments',
    history: activity(27, 3),
    recent: [
      { what: 'Suspended by Maya Chen', when: 'Dec 2' },
      { what: 'Third disputed payment', when: 'Dec 1' },
    ],
  },
  {
    id: 'tom',
    name: 'Tom Becker',
    email: 'tom@quartz.io',
    hue: 78,
    plan: 'Pro',
    status: 'Active',
    city: 'Toronto',
    country: 'CA',
    joined: ago(250),
    seen: '2 days ago',
    mrr: 29,
    paid: 232,
    history: activity(29, 12),
    recent: [
      { what: 'Exported 3 renders', when: '2 days ago' },
      { what: 'Paid $29.00 · Visa', when: 'Dec 1' },
    ],
  },
]

export const userById = (id: string) => USERS.find((u) => u.id === id)!

export type PaymentStatus = 'Succeeded' | 'Failed' | 'Refunded' | 'Retrying'
export interface Payment {
  id: string
  user: string
  amount: number
  method: string
  status: PaymentStatus
  when: string
  note?: string
}

export const PAYMENTS: Payment[] = [
  { id: 'TX-90412', user: 'noah', amount: 499, method: 'Visa ·· 4242', status: 'Succeeded', when: '2 min ago' },
  { id: 'TX-90411', user: 'priya', amount: 99, method: 'Mastercard ·· 5521', status: 'Failed', when: '14 min ago', note: 'Card declined' },
  { id: 'TX-90410', user: 'lena', amount: 29, method: 'SEPA Direct Debit', status: 'Succeeded', when: '31 min ago' },
  { id: 'TX-90409', user: 'camila', amount: 29, method: 'Visa ·· 1881', status: 'Refunded', when: '1 h ago', note: 'Charged twice' },
  { id: 'TX-90408', user: 'kenji', amount: 499, method: 'Amex ·· 0005', status: 'Succeeded', when: '2 h ago' },
  { id: 'TX-90407', user: 'aarav', amount: 99, method: 'UPI', status: 'Succeeded', when: '3 h ago' },
  { id: 'TX-90406', user: 'grace', amount: 29, method: 'Visa ·· 7730', status: 'Succeeded', when: '4 h ago' },
]

export type ActivityKind = 'signup' | 'upgrade' | 'payment' | 'failed' | 'refund' | 'cancel' | 'system'
export interface Activity {
  id: string
  kind: ActivityKind
  who: string
  photo?: string
  hue?: number
  /** "upgraded to Team" */
  text: string
  /** "São Paulo · Pro → Team" */
  detail: string
  /** Money in (positive) or out, if any. */
  amount?: number
  /** Longitude, latitude: where it lights up on the map. */
  at?: [number, number]
  /** Day of the series it happened on, and the time shown for it. */
  day: number
  time: string
  /** What it changes in today's figures. */
  effect?: Partial<Live>
}

const moment = (id: string) => MOMENTS.find((m) => m.id === id)!.day

/** What the feed shows when the playhead is on a past day (oldest first). */
export const PAST_ACTIVITY: Activity[] = [
  { id: 'h1', kind: 'payment', who: 'Noah Williams', photo: photoNoah, text: 'renewed Enterprise', detail: 'Austin · yearly review passed', amount: 499, day: ago(88), time: 'Sep 19' },
  { id: 'h2', kind: 'signup', who: 'Tom Becker', hue: 78, text: 'invited 3 teammates', detail: 'Toronto · Pro', day: ago(80), time: 'Sep 27' },
  { id: 'h3', kind: 'system', who: 'Team plan', text: 'went on sale', detail: '$99 per month · 5 seats', day: moment('team'), time: 'Oct 10' },
  { id: 'h4', kind: 'upgrade', who: 'Aarav Mehta', photo: photoAarav, text: 'upgraded to Team', detail: 'Bengaluru · the first Team customer', amount: 70, day: moment('team'), time: 'Oct 10' },
  { id: 'h5', kind: 'upgrade', who: '61 workspaces', text: 'moved to Team', detail: 'In the first five days', amount: 4270, day: moment('team') + 5, time: 'Oct 15' },
  { id: 'h6', kind: 'signup', who: 'Rafael Costa', photo: photoRafael, text: 'signed up', detail: 'São Paulo · Pro', day: ago(64), time: 'Oct 13' },
  { id: 'h7', kind: 'payment', who: 'Kenji Tanaka', photo: photoKenji, text: 'paid Enterprise', detail: 'Tokyo · Amex', amount: 499, day: ago(54), time: 'Oct 23' },
  { id: 'h8', kind: 'system', who: 'Checkout', text: 'stopped taking payments', detail: 'Payment provider error · 3 h 12 min', day: moment('outage'), time: 'Nov 4' },
  { id: 'h9', kind: 'failed', who: '212 payments', text: 'failed during the outage', detail: 'Retried automatically the next day', amount: -9870, day: moment('outage'), time: 'Nov 4' },
  { id: 'h10', kind: 'cancel', who: '31 customers', text: 'cancelled after the outage', detail: 'Mostly Pro, monthly', amount: -899, day: moment('outage') + 3, time: 'Nov 7' },
  { id: 'h11', kind: 'upgrade', who: 'Aisha Rahman', photo: photoAisha, text: 'upgraded to Pro', detail: 'Kuala Lumpur · Free → Pro', amount: 29, day: ago(43), time: 'Nov 3' },
  { id: 'h12', kind: 'payment', who: 'Grace Okafor', photo: photoGrace, text: 'paid Pro', detail: 'London · Visa', amount: 29, day: ago(30), time: 'Nov 16' },
  { id: 'h13', kind: 'system', who: 'Black Friday', text: 'offer went live', detail: '40% off annual plans · 4 days', day: moment('promo'), time: 'Nov 27' },
  { id: 'h14', kind: 'signup', who: 'Priya Sharma', photo: photoPriya, text: 'joined on the offer', detail: 'Mumbai · Team', amount: 59, day: moment('promo'), time: 'Nov 27' },
  { id: 'h15', kind: 'upgrade', who: '418 upgrades', text: 'in one day', detail: 'The best day so far', amount: 7650, day: moment('promo'), time: 'Nov 27' },
  { id: 'h16', kind: 'refund', who: '22 refunds', text: 'after the offer', detail: 'Annual plans bought twice', amount: -1310, day: moment('promo') + 3, time: 'Nov 30' },
  { id: 'h17', kind: 'cancel', who: 'Emma Clarke', hue: 2, text: 'was suspended', detail: 'Leeds · three disputed payments', day: ago(14), time: 'Dec 2' },
  { id: 'h18', kind: 'system', who: 'v3.0', text: 'was released', detail: 'The new editor · 100% rollout', day: moment('v3'), time: 'Dec 11' },
  { id: 'h19', kind: 'signup', who: 'Oliver Brown', hue: 232, text: 'signed up', detail: 'Sydney · Free', day: ago(4), time: 'Dec 12' },
  { id: 'h20', kind: 'signup', who: 'Hannah Schmidt', hue: 196, text: 'signed up', detail: 'Munich · Free', day: ago(2), time: 'Dec 14' },
  { id: 'h21', kind: 'refund', who: 'Camila Torres', hue: 348, text: 'was refunded', detail: 'Mexico City · charged twice', amount: -29, day: TODAY, time: '1 h' },
  { id: 'h22', kind: 'failed', who: 'Priya Sharma', photo: photoPriya, text: 'payment failed', detail: 'Mumbai · card declined', amount: -99, day: TODAY, time: '14 min' },
  { id: 'h23', kind: 'payment', who: 'Noah Williams', photo: photoNoah, text: 'paid Enterprise', detail: 'Austin · Visa', amount: 499, day: TODAY, time: '2 min' },
]

/** What arrives while the page is open. */
export const LIVE_ACTIVITY = {
  signup: { id: 'l1', kind: 'signup', who: 'Mateo Alvarez', hue: 18, text: 'signed up', detail: 'Madrid · Free', at: [-3.7, 40.4], day: TODAY, time: 'now', effect: { signups: 1, free: 1, active: 1 } },
  upgrade: { id: 'l2', kind: 'upgrade', who: 'Rafael Costa', photo: photoRafael, text: 'upgraded to Team', detail: 'São Paulo · Pro → Team', amount: 70, at: [-46.6, -23.5], day: TODAY, time: 'now', effect: { pro: -1, team: 1, revenue: 99 } },
  payment: { id: 'l3', kind: 'payment', who: 'Kenji Tanaka', photo: photoKenji, text: 'paid Enterprise', detail: 'Tokyo · Amex', amount: 499, at: [139.7, 35.7], day: TODAY, time: 'now', effect: { revenue: 499 } },
  second: { id: 'l4', kind: 'signup', who: 'Ines Dubois', hue: 300, text: 'signed up', detail: 'Paris · Free', at: [2.3, 48.9], day: TODAY, time: 'now', effect: { signups: 1, free: 1, active: 1 } },
  pro: { id: 'l5', kind: 'upgrade', who: 'Daniel Kim', hue: 262, text: 'upgraded to Pro', detail: 'Seoul · Free → Pro', amount: 29, at: [127, 37.5], day: TODAY, time: 'now', effect: { free: -1, pro: 1, revenue: 29 } },
  third: { id: 'l6', kind: 'signup', who: 'Liam Walsh', hue: 140, text: 'signed up', detail: 'Dublin · Free', at: [-6.3, 53.3], day: TODAY, time: 'now', effect: { signups: 1, free: 1, active: 1 } },
  renewal: { id: 'l7', kind: 'payment', who: 'Lena Fischer', photo: photoLena, text: 'paid Pro', detail: 'Berlin · SEPA', amount: 29, at: [13.4, 52.5], day: TODAY, time: 'now', effect: { revenue: 29 } },
  fourth: { id: 'l8', kind: 'signup', who: 'Yuki Sato', hue: 212, text: 'signed up', detail: 'Osaka · Free', at: [135.5, 34.7], day: TODAY, time: 'now', effect: { signups: 1, free: 1, active: 1 } },
} satisfies Record<string, Activity>

/** Initials for an account without a photo. */
export const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
