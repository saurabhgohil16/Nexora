# NEXORA – Unified Theme & Design System

**Theme Direction:** Public Pages Dark Enterprise + Emerald Identity (`#070B14` / `#0B111E` / `#10B981`)  
**Scope:** Public Website, Authentication Flows, Status & 404 Pages, and All Authenticated Workspace Modules  

---

## 1. Unified Color Palette & CSS Tokens

Centralized in [index.css](file:///D:/Coding/Nexora/frontend/src/index.css) under `:root` with `color-scheme: dark`:

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#070B14` | Primary page & viewport background |
| `--bg-surface` | `#0B111E` | Cards, sidebar, dropdowns, modals, tables |
| `--bg-surface-subtle` | `#111827` | Inputs, secondary buttons, segmented controls, nested panels |
| `--bg-surface-elevated` | `#0F172A` | Chart tooltips, native select option menus |
| `--bg-surface-tinted` | `rgba(16, 185, 129, 0.12)` | Active/unread highlights & subtle emerald callouts |
| `--brand-primary` | `#10B981` | Primary CTA buttons, active sidebar items, notification badges |
| `--brand-primary-hover` | `#34D399` | Hover state for primary buttons & active links |
| `--brand-primary-fg` | `#042F1E` | High-contrast text on `#10B981` buttons/badges |
| `--brand-accent` | `#14B8A6` | Secondary teal accents & chart series |
| `--text-primary` | `#F8FAFC` | Headings and primary body copy |
| `--text-secondary` | `#CBD5E1` | Descriptions, table cells, secondary labels |
| `--text-muted` | `#94A3B8` | Metadata, helper text, chart axis ticks |
| `--border-default` | `rgba(255, 255, 255, 0.10)` | Card, header, sidebar, and divider borders |
| `--border-strong` | `rgba(255, 255, 255, 0.18)` | Input fields and interactive control borders |

### Semantic Status Tokens
- **Success:** `#34D399` foreground on `rgba(16, 185, 129, 0.16)` with `border-emerald-500/30`
- **Danger:** `#FDA4AF` / `#FB7185` foreground on `rgba(244, 63, 94, 0.16)` with `border-rose-500/30`
- **Warning:** `#FCD34D` foreground on `rgba(245, 158, 11, 0.16)` with `border-amber-500/30`
- **Info:** `#38BDF8` foreground on `rgba(56, 189, 248, 0.16)` with `border-sky-500/30`

---

## 2. Typography System

- **Sans-Serif (`--font-sans`):** `'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif`
- **Monospace (`--font-mono`):** `'JetBrains Mono', 'Fira Code', monospace`
- **Numeric Alignment:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) across KPI cards, tables, pagination, and notification badges.

---

## 3. Shared Component Standards

- **Buttons ([Button.tsx](file:///D:/Coding/Nexora/frontend/src/components/ui/Button.tsx)):** Standardized `rounded-lg` radius, `primary` (`#10B981` / `#042F1E`), `accent` (`#0B3B49` / `emerald-300`), `outline` (`#111827` / `border-white/15`), and `ghost` variants with `focus:ring-2 focus:ring-emerald-400/40`.
- **Cards ([Card.tsx](file:///D:/Coding/Nexora/frontend/src/components/ui/Card.tsx)):** `rounded-2xl`, `border-white/10 bg-[#0B111E]`, and `hero` variant (`from-[#0B191E] via-[#0B2D39] to-[#0F172A] border-emerald-500/30`).
- **Badges ([Badge.tsx](file:///D:/Coding/Nexora/frontend/src/components/ui/Badge.tsx)):** Translucent dark semantic pills (`success`, `danger`, `warning`, `info`, `neutral`).
- **Global Loader ([GlobalLoader.tsx](file:///D:/Coding/Nexora/frontend/src/components/ui/GlobalLoader.tsx), [GlobalLoader.css](file:///D:/Coding/Nexora/frontend/src/components/ui/GlobalLoader.css)):** Preserves Uiverse.io (`aryamitra06/silent-lion-21`) three-bar animation, updated to emerald rest/peak (`rgba(16, 185, 129, 0.45)` → `#34D399`) and dark `#070B14/90` fullscreen overlay.
- **Charts & Visual Flows ([index.css](file:///D:/Coding/Nexora/frontend/src/index.css)):** Dark Recharts tooltips (`.recharts-default-tooltip`), subtle `rgba(255,255,255,0.08)` gridlines, `#94A3B8` axis ticks, emerald (`#10B981`) & sky (`#38BDF8`) series colors, and dark React Flow controls/minimap styling.

---

## 4. Pages & Layouts Unified

- **Layouts:** [AuthenticatedLayout.tsx](file:///D:/Coding/Nexora/frontend/src/layouts/AuthenticatedLayout.tsx), [AppLayout.tsx](file:///D:/Coding/Nexora/frontend/src/layouts/AppLayout.tsx) (matching [LandingLayout.tsx](file:///D:/Coding/Nexora/frontend/src/layouts/LandingLayout.tsx))
- **Public & Fallback:** `/` (Landing), `/pricing`, `/about`, `/docs`, `/status` ([HomePage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/HomePage.tsx)), `*` ([NotFoundPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/public/NotFoundPage.tsx))
- **Auth:** [LoginPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/auth/LoginPage.tsx), [RegisterPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/auth/RegisterPage.tsx), [ForgotPasswordPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/auth/ForgotPasswordPage.tsx), [ResetPasswordPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/auth/ResetPasswordPage.tsx)
- **Workspace Modules:** `WorkspaceHomePage`, `DatasetsPage`, `DatasetDetailPage`, `CleaningStudioPage`, `QualityDashboardPage`, `EdaPage`, `VisualizationStudioPage`, `PipelineBuilderPage`, `PredictiveAnalyticsPage`, `ReportsPage`, `NotificationsPage`, and all 7 files under `pages/app/settings/`.

---

## 5. Verification & Remaining Notes

- **TypeScript & Production Build:** Verified via `npm run typecheck` and `npm run build` (`vite build`).
- **Linting:** `frontend/package.json` does not define an `eslint` script; TypeScript strict checking (`tsc --noEmit` and `tsc -b`) was run instead.
- **Preserved Functionality:** No backend APIs, database schemas, authentication logic, or business workflows were altered.
