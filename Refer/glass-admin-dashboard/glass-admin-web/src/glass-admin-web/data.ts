/**
 * Every figure on the dashboard, from one place so they agree: revenue = subscriptions + devices, cost per user =
 * expenses / active users, the four products' units × prices = device revenue, and so on.
 */
import buds from './assets/product-buds.webp'
import ring from './assets/product-ring.webp'
import orb from './assets/product-orb.webp'
import lens from './assets/product-lens.webp'
import maya from './assets/portrait-maya.webp'
import aisha from './assets/portrait-aisha.webp'
import noah from './assets/portrait-noah.webp'
import aarav from './assets/portrait-aarav.webp'
import lena from './assets/portrait-lena.webp'
import rafael from './assets/portrait-rafael.webp'
import kenji from './assets/portrait-kenji.webp'
import priya from './assets/portrait-priya.webp'
import grace from './assets/portrait-grace.webp'
import zara from './assets/portrait-zara.webp'
import boss from './assets/portrait-boss.webp'

export type PageId = 'home' | 'users' | 'finance' | 'products'

/* ───────────── money, by month (thousands of dollars) ───────────── */

export const MONTHS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']
export const MONTH_YEARS = MONTHS.map((m, i) => `${m} ${i < 7 ? 2025 : 2026}`)
export const REVENUE = [520, 600, 700, 820, 1000, 1190, 1060, 960, 1000, 1150, 1260, 1380, 1540, 1720, 1860, 1980, 2164, 2412]
export const EXPENSE = [860, 900, 880, 840, 800, 830, 900, 1140, 1280, 1330, 1560, 1620, 1420, 1430, 1520, 1560, 1622, 1706]

const last = REVENUE.length - 1
export const REV = REVENUE[last]
export const EXP = EXPENSE[last]
export const NET = REV - EXP
const pct = (a: number, b: number) => ((a - b) / b) * 100

/** Where the money went last month, thousands (adds up to EXP). */
export const SPEND = [
  { label: 'Payroll', value: 702 },
  { label: 'AI inference', value: 418 },
  { label: 'Cloud', value: 236 },
  { label: 'Marketing', value: 214 },
  { label: 'Manufacturing', value: 96 },
  { label: 'Other', value: 40 },
]

/* ───────────── people ───────────── */

export const MAU = 284_600
export const DAU = 96_240
export const SIGNUPS_30 = 31_480
export const RETENTION_D30 = 46.2

export const AI_COST = SPEND[1].value
export const AI_PER_USER = (AI_COST * 1000) / MAU
export const COST_PER_USER = (EXP * 1000) / MAU
export const ARPU = (REV * 1000) / MAU

/** New sign-ups per week, thousands (the last four add up to SIGNUPS_30). */
export const WEEKLY_SIGNUPS = [5.21, 5.62, 5.94, 6.1, 6.02, 6.58, 7.06, 6.98, 7.42, 7.86, 7.71, 8.49]
export const WEEK_LABELS = ['Sep 29', 'Oct 6', 'Oct 13', 'Oct 20', 'Oct 27', 'Nov 3', 'Nov 10', 'Nov 17', 'Nov 24', 'Dec 1', 'Dec 8', 'Dec 15']

export const COUNTRIES = [
  { code: 'US', name: 'United States', users: 72_410 },
  { code: 'IN', name: 'India', users: 48_920 },
  { code: 'GB', name: 'United Kingdom', users: 26_310 },
  { code: 'DE', name: 'Germany', users: 21_780 },
  { code: 'BR', name: 'Brazil', users: 18_240 },
  { code: 'JP', name: 'Japan', users: 16_920 },
]

/** Cities on the heat map: longitude, latitude, active users. */
export const CITIES: { name: string; lon: number; lat: number; users: number }[] = [
  { name: 'San Francisco', lon: -122.4, lat: 37.8, users: 12_800 },
  { name: 'Los Angeles', lon: -118.2, lat: 34, users: 9_600 },
  { name: 'Chicago', lon: -87.6, lat: 41.9, users: 6_100 },
  { name: 'New York', lon: -74, lat: 40.7, users: 14_200 },
  { name: 'Toronto', lon: -79.4, lat: 43.7, users: 5_200 },
  { name: 'Mexico City', lon: -99.1, lat: 19.4, users: 4_100 },
  { name: 'São Paulo', lon: -46.6, lat: -23.5, users: 9_800 },
  { name: 'Buenos Aires', lon: -58.4, lat: -34.6, users: 3_200 },
  { name: 'London', lon: -0.1, lat: 51.5, users: 15_600 },
  { name: 'Paris', lon: 2.35, lat: 48.9, users: 7_400 },
  { name: 'Berlin', lon: 13.4, lat: 52.5, users: 8_900 },
  { name: 'Madrid', lon: -3.7, lat: 40.4, users: 4_300 },
  { name: 'Stockholm', lon: 18, lat: 59.3, users: 2_900 },
  { name: 'Lagos', lon: 3.4, lat: 6.5, users: 3_600 },
  { name: 'Nairobi', lon: 36.8, lat: -1.3, users: 2_100 },
  { name: 'Cape Town', lon: 18.4, lat: -33.9, users: 1_900 },
  { name: 'Dubai', lon: 55.3, lat: 25.2, users: 5_400 },
  { name: 'Mumbai', lon: 72.9, lat: 19.1, users: 14_900 },
  { name: 'Delhi', lon: 77.2, lat: 28.6, users: 11_200 },
  { name: 'Bengaluru', lon: 77.6, lat: 13, users: 16_400 },
  { name: 'Singapore', lon: 103.8, lat: 1.35, users: 6_300 },
  { name: 'Jakarta', lon: 106.8, lat: -6.2, users: 4_400 },
  { name: 'Shanghai', lon: 121.5, lat: 31.2, users: 3_800 },
  { name: 'Seoul', lon: 127, lat: 37.6, users: 5_900 },
  { name: 'Tokyo', lon: 139.7, lat: 35.7, users: 10_800 },
  { name: 'Sydney', lon: 151.2, lat: -33.9, users: 6_700 },
]

export const DEVICES = [
  { label: 'iOS', share: 44 },
  { label: 'Android', share: 31 },
  { label: 'Web', share: 17 },
  { label: 'macOS', share: 8 },
]

/** Monthly cohorts: share still active n months after joining. */
export const COHORTS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].map((m, r) => ({
  label: `${m} '26`,
  size: [18_420, 21_060, 22_810, 24_390, 27_140, 30_880][r],
  cells: Array.from({ length: 6 - r }, (_, c) => (c === 0 ? 100 : Math.round(100 * (0.42 + 0.03 * r) * Math.pow(0.93, c - 1) + 6 - c))),
}))

/* ───────────── products ───────────── */

export interface Product {
  id: string
  name: string
  kind: string
  price: number
  sold: number
  stock: number
  reorder: number
  rating: number
  reviews: number
  returns: number
  image: string
  badge?: string
  /** Units sold per month, last six months. */
  monthly: number[]
}

export const PRODUCTS: Product[] = [
  { id: 'buds', name: 'Starloom Buds', kind: 'Audio', price: 199, sold: 2_410, stock: 4_820, reorder: 1_500, rating: 4.8, reviews: 2_914, returns: 2.1, image: buds, badge: 'Best seller', monthly: [1_420, 1_560, 1_690, 1_810, 2_060, 2_410] },
  { id: 'ring', name: 'Starloom Ring', kind: 'Health', price: 349, sold: 1_180, stock: 1_240, reorder: 1_100, rating: 4.7, reviews: 1_386, returns: 3.4, image: ring, monthly: [610, 690, 780, 860, 1_010, 1_180] },
  { id: 'orb', name: 'Starloom Orb', kind: 'Home', price: 279, sold: 960, stock: 3_060, reorder: 900, rating: 4.6, reviews: 1_102, returns: 1.8, image: orb, monthly: [720, 760, 790, 820, 880, 960] },
  { id: 'lens', name: 'Starloom Lens', kind: 'Vision', price: 449, sold: 640, stock: 690, reorder: 800, rating: 4.5, reviews: 418, returns: 4.6, image: lens, badge: 'New', monthly: [0, 0, 120, 280, 460, 640] },
]
export const SIX_MONTHS = MONTHS.slice(-6)
export const DEVICE_REVENUE = PRODUCTS.reduce((s, p) => s + p.sold * p.price, 0) / 1000
export const SUB_REVENUE = REV - DEVICE_REVENUE
export const UNITS = PRODUCTS.reduce((s, p) => s + p.sold, 0)
export const ORDERS = 4_986

/* ───────────── AI ───────────── */

export const AI_MODELS = ['Reasoning', 'Voice', 'Vision', 'Embeddings']
/** AI spend per week by model, thousands. */
export const AI_WEEKS = [
  [38, 18, 10, 5],
  [40, 19, 11, 5],
  [41, 19, 12, 6],
  [43, 21, 12, 6],
  [45, 22, 13, 6],
  [46, 23, 14, 7],
  [48, 24, 15, 7],
  [50, 26, 16, 8],
]
export const AI_WEEK_LABELS = ['Oct 27', 'Nov 3', 'Nov 10', 'Nov 17', 'Nov 24', 'Dec 1', 'Dec 8', 'Dec 15']

/* ───────────── the last 30 days, by day ───────────── */

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Daily revenue (thousands) for the last 30 days, with weekends, Black Friday and Cyber Monday; sums to REV. */
export const DAYS = (() => {
  const rnd = seeded(7)
  const start = new Date(2026, 10, 20)
  const raw = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const dow = d.getDay()
    let v = 1 + i * 0.012 + (dow === 0 || dow === 6 ? -0.14 : 0.04) + (rnd() - 0.5) * 0.12
    if (d.getMonth() === 10 && d.getDate() === 27) v *= 2.05 // Black Friday
    if (d.getMonth() === 10 && d.getDate() === 30) v *= 1.6 // Cyber Monday
    return { label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), v }
  })
  const sum = raw.reduce((s, d) => s + d.v, 0)
  return raw.map((d) => ({ label: d.label, revenue: (d.v / sum) * REV, users: 0 }))
})()
// active users per day follow revenue loosely, around the DAU
DAYS.forEach((d, i) => (d.users = Math.round(DAU * (0.86 + 0.14 * (i / 29)) * (0.94 + (d.revenue / (REV / 30)) * 0.06))))

export const TODAY = { revenue: 86.2, goal: 100, orders: 642, signups: 1_084, requests: 2.41 }

export const REGIONS = [
  { label: 'North America', share: 38 },
  { label: 'Europe', share: 27 },
  { label: 'Asia Pacific', share: 26 },
  { label: 'Latin America', share: 6 },
  { label: 'Africa & ME', share: 3 },
]

export const ORDERS_RECENT = [
  { id: '#48213', who: 'Maya Chen', photo: maya, product: 0, qty: 2, status: 'Paid', ago: '2 min' },
  { id: '#48212', who: 'Aarav Shah', photo: aarav, product: 3, qty: 1, status: 'Shipped', ago: '9 min' },
  { id: '#48211', who: 'Lena Fischer', photo: lena, product: 1, qty: 1, status: 'Paid', ago: '14 min' },
  { id: '#48210', who: 'Rafael Costa', photo: rafael, product: 2, qty: 1, status: 'Refunded', ago: '22 min' },
  { id: '#48209', who: 'Grace Kim', photo: grace, product: 0, qty: 1, status: 'Shipped', ago: '31 min' },
] as const

export const PEOPLE = { maya, aisha, noah, aarav, lena, rafael, kenji, priya, grace, zara, boss }

export const KPI = {
  revenue: { value: REV * 1000, delta: pct(REV, REVENUE[last - 1]) },
  expense: { value: EXP * 1000, delta: pct(EXP, EXPENSE[last - 1]) },
  net: { value: NET * 1000, delta: pct(NET, REVENUE[last - 1] - EXPENSE[last - 1]) },
  users: { value: MAU, delta: 8.4 },
  dau: { value: DAU, delta: 5.9 },
  signups: { value: SIGNUPS_30, delta: 12.1 },
  retention: { value: RETENTION_D30, delta: 1.8 },
  orders: { value: ORDERS, delta: 14.2 },
  ai: { value: AI_COST * 1000, delta: 9.6 },
  cpu: { value: COST_PER_USER, delta: -2.9 },
}

/** Little trend lines for the tiles (any scale; only the shape is drawn). */
export const SPARK = {
  revenue: REVENUE.slice(-10),
  expense: EXPENSE.slice(-10),
  net: REVENUE.slice(-10).map((r, i) => r - EXPENSE.slice(-10)[i]),
  users: [201, 212, 220, 231, 238, 247, 255, 263, 274, 284.6],
  dau: [70, 72, 75, 77, 80, 83, 86, 89, 92, 96.2],
  signups: WEEKLY_SIGNUPS.slice(-10),
  retention: [42.1, 42.8, 43.0, 43.9, 44.2, 44.0, 44.9, 45.3, 44.4, 46.2],
  orders: [3.1, 3.3, 3.2, 3.6, 3.8, 3.9, 4.1, 4.3, 4.4, 4.99],
  ai: AI_WEEKS.map((w) => w.reduce((a, b) => a + b, 0)),
  cpu: [6.42, 6.38, 6.31, 6.36, 6.24, 6.2, 6.17, 6.09, 6.17, COST_PER_USER],
}
