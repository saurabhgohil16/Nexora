# NEXORA Squash & Stretch Motion System

Centralized, subtle, GPU-accelerated Squash & Stretch animation architecture for the **NEXORA Control Room** (authenticated application).

## 1. Architecture & Files

| File | Responsibility |
|---|---|
| `frontend/src/styles/motion-tokens.css` | Centralized CSS custom properties for durations, spring easings, hover/press squash scales, modal/dropdown entrance transforms, and `prefers-reduced-motion` overrides. |
| `frontend/src/styles/motion-utilities.css` | Reusable utility classes (`.sq-btn`, `.sq-icon-btn`, `.sq-card-interactive`, `.sq-icon`, `.sq-input`, `.sq-choice`) and scoped `.nexora-control-room` rules covering all authenticated routes. |
| `frontend/src/hooks/useSquashMotion.ts` | Shared `motion/react` spring configuration hook (`button`, `iconButton`, `card`, `icon`, `control`) with automatic reduced-motion disabling. |
| `frontend/src/components/motion/AnimatedButton.tsx` | Motion-backed button wrapper that sets `data-motion-managed="true"` to prevent stacked transforms. |
| `frontend/src/components/motion/AnimatedCard.tsx` | Optional interactive card wrapper (`interactive={false}` by default so static containers never feel clickable). |
| `frontend/src/components/motion/AnimatedIcon.tsx` | Subtle spring wrapper for Lucide / SVG icons. |

## 2. Motion Tokens

| Interaction | Hover | Press (Squash) | Duration / Curve |
|---|---|---|---|
| Standard button | `scale(1.02)` | `scaleX(1.04) scaleY(0.92)` | `120ms` press / `260ms` spring release |
| Icon button | `scale(1.06)` | `scaleX(1.07) scaleY(0.90)` | `120ms` press / `260ms` spring release |
| Interactive card | `translateY(-2px) scale(1.01)` | `scaleX(1.015) scaleY(0.985)` | `120ms` press / `260ms` spring release |
| Standalone / nested icon | `scale(1.09)` | `scale(0.92)` | `120ms` press / `260ms` spring release |
| Checkbox / radio / switch | — | `scaleX(1.12) scaleY(0.86)` | `120ms` press / `260ms` spring release |
| Modal entrance | — | `scale(0.96) translateY(10px)` → `1` | `240ms` spring |
| Dropdown / popover entrance | — | `scaleX(0.97) scaleY(0.94)` → `1` | `190ms` spring / `130ms` exit |

## 3. Core Primitives Updated

- **`src/index.css`** — Imports `motion-tokens.css` and `motion-utilities.css` before glass/reveal layers.
- **`src/components/ui/Button.tsx`** — Uses `.sq-btn` + `data-motion-managed="true"`; disabled and `aria-busy` loading buttons suppress press animations while preserving spinner and click-point ripple behavior.
- **`src/components/ui/Card.tsx`** — Added optional `interactive?: boolean` prop (applies `.sq-card-interactive` only to clickable cards).
- **`src/components/ui/Field.tsx`** — Added `.sq-input` focus/hover transitions without distorting text while typing.
- **`src/styles/reveal.css`** — Updated global button press rule to read `--sq-btn-press-sx`, `--sq-btn-press-sy`, `--sq-dur-press`, and `--sq-ease-press`, excluding `[data-motion-managed]` elements to prevent double transforms.
- **`src/layouts/AuthenticatedLayout.tsx`** — Applied `.nexora-control-room` root scope across the entire authenticated shell.

## 4. Control Room Coverage

Because `.nexora-control-room` wraps the authenticated shell and core UI primitives (`Button`, `Card`, `Input`, `GlassSelect`, `Sidebar001`, `UploadDatasetModal`, portals), the motion system covers all authenticated routes:

- Overview / Dashboard (`/app`)
- Datasets & Upload modal (`/app/datasets`)
- Dataset Detail & Preview (`/app/datasets/:id`)
- Cleaning Studio (`/app/cleaning`)
- Data Quality (`/app/quality`)
- EDA Explorer (`/app/eda`)
- Visualization Studio (`/app/visualizations`)
- Pipeline Builder (`/app/pipelines`)
- Predictive ML (`/app/ml`)
- Reports Center (`/app/reports`)
- Academy & Onboarding (`/app/academy`)
- Notifications (`/app/notifications`)
- Global Search (`Ctrl+K` / `/app/search`)
- Settings & Team (`/app/settings/*`)

## 5. Accessibility & Conflict Prevention

- **Reduced Motion:** All durations collapse to `0ms` and scales collapse to `1` under `@media (prefers-reduced-motion: reduce)`. Both CSS rules and `useSquashMotion` (`useReducedMotion`) honor this preference.
- **No Double Transforms:** `data-motion-managed="true"` prevents CSS squash rules from colliding with `Button`, `AnimatedButton`, `AnimatedCard`, and `Sidebar001Item`.
- **Typing Stability:** Text inputs, textareas, and search fields animate border/background/ring color only — never scale while typing.
- **Analytics Accuracy:** Charts, axes, and table rows do not bounce or shift; only tooltips, legend hover opacity, and pie active sectors respond smoothly.
