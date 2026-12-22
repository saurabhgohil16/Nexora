# Glass Admin Control Room

> Downloaded from **Starloom**: https://starloom-in.netlify.app
> Follow us on Instagram for more animated components: [@starloom.in](https://instagram.com/starloom.in)

```bash
npm install
npm run dev
```

## Use it in your own project
Copy the `src/control-room-glassy-web/` folder (it is self-contained), install the packages below, then:

```tsx
import { ControlRoomGlassyWeb } from './control-room-glassy-web'

<ControlRoomGlassyWeb />
```

## How it works
The whole page shows one moment, and that moment can be moved. Every surface is glass over one wallpaper, and the
light behind it moves with that moment.

Under the page is a timeline: the last 90 days as a strip of daily revenue, with a flag on each day that mattered.
Drag its playhead (or drag on the growth chart, or use the arrow keys on the timeline) and every figure, chart, list
and the map show that day. Press **Back to live** and they run forward to now.

- **One number drives everything.** `playhead.ts` holds the day under the playhead. Each piece of the page subscribes
  with a `draw(metrics, rise)` function and writes straight to the DOM, so dragging the timeline, a live event and the
  opening all go through the same code and nothing can fall out of step.
- **Every figure is derived.** `series.ts` keeps a few daily series (sign-ups, customers per plan, cancellations,
  active users, money collected). MRR is customers × price, ARR is MRR × 12, ARPU is MRR ÷ paying customers; churn,
  conversion, retention, DAU / WAU / MAU and the MRR movement come from the same series, so they always agree.
- **The counters are wheels.** `Wheels.tsx` is a mechanical counter: the units wheel turns with the value, each wheel
  above turns only while the one below passes 9 → 0, and fast wheels blur. It works on its own: `ref.set(121810)`.
- **Live events** (sign-ups, upgrades, payments) arrive on top of today: the map lights up where they came from, the
  feed takes a row and the figures roll.
- **Two looks.** The palette button beside the theme switch changes what the page is made of: *ambient* is glass over
  a lit wallpaper, *minimal* is a flat page with solid cards, soft shadows and one quiet accent. Both are only
  variables on the root in the stylesheet, and each works in the light and the dark theme.
- **The sidebar folds** to a rail of icons from the button in the top bar. One number (`--fold`, 0 → 1) narrows it and
  fades its labels in the stylesheet, and the growth chart, the revenue bars and the timeline take the width it
  gives back. Press again while it moves and it turns round from where it is.

Three sections share this: **Overview** (revenue, users, registrations, conversion, retention, growth chart, DAU / WAU /
MAU, MRR by plan, live map, recent activity), **Users** (directory with search and filters, an account panel with its
activity and Suspend / Restrict, free vs paid, segments, retention by cohort) and **Revenue** (MRR, ARR, ARPU, churn,
revenue per day / month / year, MRR movement, a breakdown by plan / product / region, transactions with a failed
payment you can retry). The theme button changes the theme as a circle that spreads from it.

## Connect your data
- **History:** replace `build()` in `series.ts` with your own daily figures (one entry per day, oldest first), and
  `MOMENTS` with the days you want flagged.
- **People and payments:** `data.ts` holds the sample accounts, payments and past activity.
- **Live:** replace `connectActivity` in `service.ts` with your source. It only has to call `onEvent`:

```ts
export function connectActivity(onEvent: (activity: Activity) => void) {
  const socket = new WebSocket('wss://example.com/admin/events')
  socket.onmessage = (message) => onEvent(JSON.parse(message.data))
  return () => socket.close()
}
```

An event says what happened and what it changes in today's figures:

```ts
{ id: 'e1', kind: 'upgrade', who: 'Rafael Costa', text: 'upgraded to Team', detail: 'São Paulo · Pro → Team',
  amount: 70, at: [-46.6, -23.5], day: TODAY, time: 'now', effect: { pro: -1, team: 1, revenue: 99 } }
```

Or turn the sample off with `live={false}` and drive it through the ref:

```tsx
const room = useRef<ControlRoomGlassyHandle>(null)

room.current?.receive(event) // something happened
room.current?.scrubTo(345) // show a day of the series (364 is today)
room.current?.goLive() // run back to now
room.current?.navigate('revenue') // 'overview' | 'users' | 'revenue'
room.current?.setStatus('marcus', 'Suspended') // null gives the account its own status back
room.current?.retry('TX-90411') // try a failed payment again
room.current?.setTheme('light')
room.current?.setTint('minimal') // flat, solid surfaces; 'ambient' brings the glass and its colour back
room.current?.setSidebar(false) // fold the sidebar to its icons; true opens it
```

## Props
| Prop | Default | |
| --- | --- | --- |
| `theme` | `'dark'` | `'light'` or `'dark'`. |
| `tint` | `'ambient'` | `'ambient'`: glass over a lit wallpaper. `'minimal'`: flat, solid surfaces, soft shadows and one quiet accent (the button beside the theme switch changes it). |
| `accent` | `#0A84FF` | The colour of money: the revenue line, bars, the active controls. |
| `pings` | `true` | Rings go out from a place on the map when something arrives from there. |
| `live` | `true` | Connect `connectActivity` on mount. |

## Where things are
| File | |
| --- | --- |
| `series.ts` | The business, day by day, and `metricsAt(day)`: every figure at any moment. |
| `playhead.ts` | The moment on show, and `useDraw` to keep a piece of the page drawn. |
| `Scrubber.tsx` | The timeline under the page. |
| `Wheels.tsx` | The rolling counter. |
| `GrowthChart.tsx`, `PeriodBars.tsx`, `WorldMap.tsx`, `charts.tsx` | The charts. |
| `FlowList.tsx` | Lists whose rows glide, arrive and leave (feed, directory, payments). |
| `Overview.tsx`, `Users.tsx`, `Revenue.tsx` | The three sections. |

Motion is GSAP only. `prefers-reduced-motion` is respected: nothing draws itself in and figures change in place.

## Packages
- `gsap` ^3.15.1
- `react` ^19.3.1
- `react-dom` ^19.3.1
- No CSS framework: base styles (Tailwind CSS preflight, MIT) are inlined in `src/index.css`

## Files
- `src/control-room-glassy-web/ControlRoomGlassyWeb.tsx`
- `src/control-room-glassy-web/FlowList.tsx`
- `src/control-room-glassy-web/GrowthChart.tsx`
- `src/control-room-glassy-web/Overview.tsx`
- `src/control-room-glassy-web/PeriodBars.tsx`
- `src/control-room-glassy-web/Revenue.tsx`
- `src/control-room-glassy-web/Scrubber.tsx`
- `src/control-room-glassy-web/Shell.tsx`
- `src/control-room-glassy-web/Users.tsx`
- `src/control-room-glassy-web/Wheels.tsx`
- `src/control-room-glassy-web/WorldMap.tsx`
- `src/control-room-glassy-web/assets/portrait-aarav.webp`
- `src/control-room-glassy-web/assets/portrait-aisha.webp`
- `src/control-room-glassy-web/assets/portrait-grace.webp`
- `src/control-room-glassy-web/assets/portrait-kenji.webp`
- `src/control-room-glassy-web/assets/portrait-lena.webp`
- `src/control-room-glassy-web/assets/portrait-maya.webp`
- `src/control-room-glassy-web/assets/portrait-noah.webp`
- `src/control-room-glassy-web/assets/portrait-priya.webp`
- `src/control-room-glassy-web/assets/portrait-rafael.webp`
- `src/control-room-glassy-web/assets/portrait-zara.webp`
- `src/control-room-glassy-web/charts.tsx`
- `src/control-room-glassy-web/control-room-glassy-icons.tsx`
- `src/control-room-glassy-web/control-room-glassy.css`
- `src/control-room-glassy-web/data.ts`
- `src/control-room-glassy-web/index.ts`
- `src/control-room-glassy-web/lib/StarloomLogo.tsx`
- `src/control-room-glassy-web/lib/sl-mark-mask.png`
- `src/control-room-glassy-web/pieces.tsx`
- `src/control-room-glassy-web/playhead.ts`
- `src/control-room-glassy-web/series.ts`
- `src/control-room-glassy-web/service.ts`
- `src/control-room-glassy-web/theme-reveal.ts`
