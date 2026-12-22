# NEXORA — Design System Specification

> **Product:** NEXORA — Intelligent Data Analytics & Engineering Platform  
> **Theme:** Light-first Enterprise SaaS  
> **Version:** 1.0 (Phase 0 Baseline)

---

## 1. Design Principles

1. **Clarity Over Decoration:** Crisp light surfaces (`#F4F7F9` canvas, `#FFFFFF` cards) and `1px` structural borders replace heavy drop shadows and ornamental glassmorphism.
2. **Focal Restraint:** At most **one** dark-anchor card (`--surface-hero`) appears per dashboard view to establish hierarchy; all other cards remain neutral light surfaces.
3. **Engineered Precision:** All KPIs, table metrics, timestamps, and chart axes use `tabular-nums` for vertical alignment. Identifiers, SQL snippets, and pipeline IDs use monospace typography.
4. **Tactile Data Craft:** Visualizations use intentional textures (diagonal hatch on active bars, dot-matrix distributions, segmented capsule bars, segmented arc gauges) rather than generic flat defaults.

---

## 2. Color Tokens

### 2.1 Surface & Canvas Tokens
| Token | HEX | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F4F7F9` | Primary application background canvas |
| `--bg-surface` | `#FFFFFF` | Standard cards, modals, topbar, sidebar, table containers |
| `--bg-surface-subtle` | `#F8FAFC` | Table headers, secondary panels, inset metric wells |
| `--bg-surface-tinted` | `#EBF3F5` | Tinted KPI/sparkline card surface (`ref1.jpg` pattern) |
| `--bg-surface-hover` | `#F1F5F9` | Row hover, ghost button hover, inactive pill track |
| `--bg-hero-start` | `#0B3B49` | Dark petrol-navy gradient start (Hero band / Featured card) |
| `--bg-hero-end` | `#165E73` | Dark petrol-navy gradient end |
| `--bg-tooltip` | `#0F172A` | Floating chart tooltips & dark popovers |

### 2.2 Text Tokens
| Token | HEX | Usage |
| :--- | :--- | :--- |
| `--text-primary` | `#0F172A` | Headings, KPI values, primary table cells |
| `--text-secondary` | `#475569` | Card subtitles, body copy, secondary labels |
| `--text-muted` | `#64748B` | Captions, axis labels, timestamps, metadata |
| `--text-placeholder` | `#94A3B8` | Input placeholders, disabled states |
| `--text-inverse` | `#FFFFFF` | Text on dark hero cards, primary buttons, dark tooltips |
| `--text-inverse-muted` | `#CBD5E1` | Subtitles inside dark hero header / featured card |

### 2.3 Brand & Interactive Accent Tokens
| Token | HEX | Usage |
| :--- | :--- | :--- |
| `--brand-primary` | `#0D3B52` | Primary brand dark navy-petrol (active nav pill, primary CTA) |
| `--brand-primary-hover` | `#0A2E40` | Hover state for `--brand-primary` |
| `--brand-accent` | `#1B8EC2` | Interactive cyan accent (Filter CTA, focus rings, active links) |
| `--brand-accent-hover` | `#1577A3` | Hover state for `--brand-accent` |
| `--brand-accent-soft` | `#E0F2FE` | Soft cyan tint for selected rows, active badges |

### 2.4 Border Tokens
| Token | HEX | Usage |
| :--- | :--- | :--- |
| `--border-default` | `#E2E8F0` | Standard card, container, and input borders (`1px`) |
| `--border-strong` | `#CBD5E1` | Hover borders, outline buttons, active inputs |
| `--border-subtle` | `#F1F5F9` | Internal table row dividers and card section rules |

### 2.5 Semantic Status Tokens
| Token | Foreground | Background | Usage |
| :--- | :--- | :--- | :--- |
| `--status-success` | `#065F46` | `#D1FAE5` | Positive deltas (`+18.4%`), `Healthy` / `Completed` pipelines |
| `--status-success-ink` | `#108A58` | `transparent` | Positive inline currency/metric text |
| `--status-danger` | `#B91C1C` | `#FEE2E2` | Negative deltas, `Failed` / `SLA Breach` alerts |
| `--status-danger-ink` | `#D94E41` | `transparent` | Negative inline currency/metric text |
| `--status-warning` | `#92400E` | `#FEF3C7` | `Degraded` / `Retrying` / `Latency Warning` |
| `--status-info` | `#075985` | `#E0F2FE` | `Running` / `Syncing` / `Queued` states |

### 2.6 Chart Palette Tokens
| Token | HEX | Usage |
| :--- | :--- | :--- |
| `--chart-primary` | `#165E73` | Active/highlighted bar, primary trend line, top dot-matrix tier |
| `--chart-primary-light` | `#3A7D91` | Secondary series / mid dot-matrix tier |
| `--chart-secondary` | `#22C3E6` | Cyan-teal comparison series, arc gauge start |
| `--chart-mint` | `#5EEAD4` | Peak highlight bar (`2.jpg`), arc gauge end |
| `--chart-neutral` | `#E2E8F0` | Inactive bars, unfilled gauge/progress segments |
| `--chart-grid-dot` | `#E5EAED` | Background dot-matrix grid points |

---

## 3. Typography

### 3.1 Font Families
- **UI & Display Sans:** `'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif`
- **Monospace (IDs, SQL, Metrics Code):** `'JetBrains Mono', 'Fira Code', monospace`

### 3.2 Type Scale
| Role | Size | Line Height | Weight | Tracking | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Hero (Landing)** | `44px` (`2.75rem`) | `1.12` | `600` | `-0.03em` | Hero headlines |
| **Page Title (`H1`)** | `28px` (`1.75rem`) | `1.25` | `600` | `-0.02em` | Greeting / Page header |
| **KPI Hero Figure** | `32px` (`2rem`) | `1.15` | `600` | `-0.02em` | Always `tabular-nums` |
| **KPI Secondary Figure** | `24px` (`1.5rem`) | `1.2` | `600` | `-0.015em` | Always `tabular-nums` |
| **Section / Card Title (`H2`)** | `16px` (`1rem`) | `1.4` | `600` | `-0.01em` | Card headers |
| **Body Default** | `14px` (`0.875rem`) | `1.5` | `400` / `500` | `0` | Descriptions, table cells |
| **Body Compact / Subtitle** | `13px` (`0.8125rem`) | `1.45` | `400` | `0` | Card subtitles, metadata |
| **Micro / Badge / Axis** | `11px–12px` | `1.3` | `500` / `600` | `0.01em` | Pills, chart axes, timestamps |

---

## 4. Spacing System

Base unit: **`4px`** (`0.25rem`), primary rhythm: **`8px`**.

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--space-1` | `4px` | Tight icon-to-label gap, inline badge padding |
| `--space-2` | `8px` | Segmented control gaps, small element spacing |
| `--space-3` | `12px` | Table cell vertical padding, compact list item gap |
| `--space-4` | `16px` | Standard Bento grid gap (`gap-4`), input padding |
| `--space-5` | `20px` | Standard card internal padding (`p-5`), wide grid gap |
| `--space-6` | `24px` | Large card padding (`p-6`), section vertical spacing |
| `--space-8` | `32px` | Page container horizontal/top padding |

---

## 5. Layout Rules

### 5.1 Application Shell (Workspace Pages)
- **Left Sidebar:** Fixed collapsible rail (`240px` expanded, `68px` collapsed icon-only). Background `#FFFFFF`, right border `1px solid #E2E8F0`. Active route uses `--brand-primary` (`#0D3B52`) pill with `#FFFFFF` text/icon.
- **Top Bar:** `64px` height, `#FFFFFF` background, bottom border `1px solid #E2E8F0`. Left: breadcrumb/workspace switcher; Center/Right: global command search (`⌘K`), notification bell with unread dot, settings, and user avatar + role.
- **Main Content Area:** `--bg-canvas` (`#F4F7F9`), max-width `1440px` centered with `24px–32px` padding.

### 5.2 Landing & Executive Overview Shell
- **Top Bar:** Floating centered pill navigation (`Overview`, `Platform`, `Pipelines`, `Analytics`) over `--bg-hero-start` (`#0B3B49`) hero band or crisp `#FFFFFF` bar.
- **Bento Grid System:** 12-column CSS Grid (`grid-template-columns: repeat(12, minmax(0, 1fr))`) with `16px` or `20px` gutters:
  - 3-up KPI/Chart row: `4 + 4 + 4` columns.
  - Asymmetric Analytics row: `7 + 5` or `8 + 4` columns.

---

## 6. Component Specifications

### 6.1 Buttons
- **Border Radius:** `9999px` (pill) for primary/toolbar actions; `10px` for compact form/inline actions.
- **Heights:** `32px` (sm), `38px` (md, default), `44px` (lg, landing hero).
- **Variants:**
  - `Primary`: `--brand-primary` (`#0D3B52`) fill, `#FFFFFF` text.
  - `Accent`: `--brand-accent` (`#1B8EC2`) fill, `#FFFFFF` text (e.g., `Filter`, `Run Pipeline`).
  - `Secondary Outline`: `#FFFFFF` fill, `1px solid #CBD5E1`, `#0F172A` text.
  - `Ghost`: Transparent fill, `#475569` text, hover `#F1F5F9`.
  - `Hero Inverse`: `#FFFFFF` fill, `#0F172A` text (only inside dark hero bands/cards).

### 6.2 Inputs, Selects & Segmented Controls
- **Text Inputs / Selects:** Height `38px`, `#FFFFFF` fill, `1px solid #CBD5E1`, `10px` radius (`9999px` for search bars). Focus state: `border-color: #1B8EC2` + `box-shadow: 0 0 0 3px rgba(27, 142, 194, 0.14)`.
- **Segmented Timeframe Switchers:** Track `#F1F5F9` (`9999px` radius, `3px` padding); active segment `#0D3B52` pill with `#FFFFFF` text (`12px` Medium).

### 6.3 Cards
- **Standard Card:** `#FFFFFF` fill, `1px solid #E2E8F0`, `18px` radius, `20px–24px` padding, shadow `0 1px 3px rgba(15, 23, 42, 0.04)`.
- **Hero / Featured Insight Card:** Linear gradient `135deg, #0B3B49 0%, #165E73 100%`, `18px` radius, `#FFFFFF` text, zero border. Limit to **1 per view**.
- **Card Header Anatomy:** Left: Title (`16px` SemiBold) + optional 1-line subtitle (`13px` muted). Right: Pill dropdown (`Last 30d ⌄`), pill badge, or `•••` menu button.

### 6.4 Badges & Delta Pills
- **Shape:** `9999px` radius, `2px 8px` padding, `12px` SemiBold, `tabular-nums`.
- **Delta Badges:** `↑ 22%` (`#065F46` on `#D1FAE5`) or `↓ 4.2%` (`#B91C1C` on `#FEE2E2`), paired with muted `"vs last period"` text.

### 6.5 Data Tables & Pagination
- **Container:** Standard `#FFFFFF` card (`18px` radius, `1px solid #E2E8F0`), overflow-x auto.
- **Header Row:** `#F8FAFC` background, `12px` SemiBold `#64748B`, uppercase/sentence-case with sort chevrons.
- **Body Rows:** `48px–56px` height, `1px solid #F1F5F9` bottom border, hover `#F8FAFC`. Left-aligned entity icon + name/subtitle; monospace IDs; semantic status pills; right-aligned numeric columns (`tabular-nums`).
- **Pagination:** Footer bar with `"Showing 1–10 of 248"` on left and pill page buttons (`< 1 2 3 ... 25 >`) on right (active page in `#0D3B52` with `#FFFFFF` text).

### 6.6 Modals & Drawers
- **Backdrop:** `rgba(15, 23, 42, 0.35)` (no heavy blur).
- **Modal Surface:** `#FFFFFF`, `20px` radius, `1px solid #E2E8F0`, shadow `0 20px 40px rgba(15, 23, 42, 0.12)`.
- **Structure:** Header (`18px` SemiBold + close `×` button) → Scrollable body (`24px` padding) → Sticky footer with right-aligned pill `Cancel` (outline) and `Confirm` (primary) buttons.

---

## 7. Chart Styling

- **Axes & Gridlines:** No heavy solid box frames. Use subtle horizontal dashed lines (`#E2E8F0`, `stroke-dasharray: 3 3`) or pale dot grids (`#E5EAED`). Axis labels in `11px` `#64748B` (`tabular-nums`).
- **Bar Charts:** Top corners rounded (`8px`). Inactive bars `#EDF2F4` or `#D3E0E5`; active/selected bar uses **diagonal 45° hatch pattern** (`#165E73` / `#2A7B91`) or `#22C3E6`→`#5EEAD4` highlight.
- **Dot-Matrix / Forecast Charts:** `4px–5px` circular dots arranged in vertical columns; inactive background dots `#E5EAED`; active stacks shaded from `#0B3B49` (top) to `#B8D4DD` (bottom).
- **Segmented Arc Gauge:** `180°` semi-circle composed of `20–24` discrete rounded blocks (`4px` gap), transitioning `#22C3E6` → `#5EEAD4` → `#E2E8F0`, with centered `32px–36px` KPI and subtitle.
- **Segmented Progress Bars:** `10–12` discrete vertical capsules (`4px` width, `16px` height, `9999px` radius) filled with `#0E5A70` vs `#E2E8F0` for category shares.
- **Tooltips:** Dark `#0F172A` pill/rounded box (`8px` radius), `#FFFFFF` text (`12px` Medium, `tabular-nums`), subtle shadow `0 4px 12px rgba(15, 23, 42, 0.18)`.

---

## 8. Responsive Breakpoints

| Breakpoint | Width | Sidebar | Bento Grid | Tables |
| :--- | :--- | :--- | :--- | :--- |
| **`2xl`** | `≥1536px` | Expanded (`240px`) | 12-col (`1440px` max container) | Full columns |
| **`xl`** | `1280px–1535px` | Expanded (`240px`) | 12-col (3-up KPIs, 2-up charts) | Full columns |
| **`lg`** | `1024px–1279px` | Collapsed icon rail (`68px`) | 12-col (3-up or 2-up wrapping) | Full / compact padding |
| **`md`** | `768px–1023px` | Collapsed rail / drawer toggle | 2-column grid (`6 + 6`) | Horizontal scroll + sticky col 1 |
| **`sm`** | `<768px` | Slide-over drawer | 1-column stack (`12`) | Card-list fallback or horizontal scroll |

---

## 9. Animation & Motion Guidelines

- **Easing Curve:** `cubic-bezier(0.16, 1, 0.3, 1)` (crisp ease-out, zero bounce).
- **Durations:**
  - Micro-interactions (button hover, pill toggle, border shift): `150ms`
  - Tooltips, dropdowns, popovers: `160ms` (opacity `0 → 1` + `translateY(4px → 0)`)
  - Modals, drawers, sidebar collapse: `220ms`
  - Chart initial mount / series transitions: `350ms–450ms`
- **Restraint Rules:**
  - Never animate layout dimensions (`width`/`height`) on hover.
  - Card hover uses subtle border darkening (`#CBD5E1`) and shadow step-up only.
  - Respect `@media (prefers-reduced-motion: reduce)` by disabling transforms and shortening transitions to `0.01ms`.
