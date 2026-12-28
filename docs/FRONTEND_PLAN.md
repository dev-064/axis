# Axis — Frontend Build Plan

| Field | Value |
|---|---|
| Product | Axis — single-user 2027 goals dashboard (PWA) |
| Document | Frontend + interface design plan (v1) |
| Date | 2026-12-27 (revised 2026-12-28) |
| Source of truth | `docs/PRD.md` (v1.2) |
| Companion | `docs/BACKEND_PLAN.md` |
| Design skills applied | `better-interface`, `better-layout`, `better-colors`, `better-ui`, `better-motion`, `better-typography`, `better-accessibility`, `frontend-design` |
| Aesthetic | **Night Instrument** — dark-first, hairline-precise, warm amber signal, mono numerals, zero decoration |
| Status | Implemented 2026-12-28; see `README.md` |

The interface has one job: answer "what matters today" in under ten seconds, at 23:00, one-handed, in a dark room. Everything below serves that. If a detail does not help the nightly loop or the Sunday review, it is cut.

---

## 1. Design thesis

Axis is an instrument panel, not an app. It should feel calibrated: a small number of surfaces, one accent, real data, no ornament. The user is the only user, so there is no onboarding voice, no empty marketing, no avatars, no celebratory confetti. Confidence comes from alignment and typography, not from cards and gradients.

**What it is**

- Warm near-black canvas, one amber signal, off-white text.
- Hairline rules and space do the grouping; boxes are rare and always tappable.
- Numerals are monospaced and tabular, so values sit on a grid and can be compared at a glance.
- A single editorial serif italic appears only on the date line and empty-state headlines — the one warm human note in an otherwise clinical surface.
- Motion confirms a change and then disappears.

**What it is not**

- No glassmorphism, gradients, glows, neon, purple, or "AI dashboard" cards.
- No card inside a card inside a card; no shadow-driven depth.
- No chart library, no component kit, no icon pack beyond one tree-shaken set.
- No count-up numbers, scroll reveals, parallax, confetti, skeleton shimmer or page-load choreography.
- No light-mode-afterthought: light is tuned, but dark is the primary design.

**The signature detail.** On desktop, a 1px vertical rule runs down the left gutter of the home content, with a short tick at each block boundary and one 4px amber dot marking "now". It costs one pseudo-element, reads as an instrument scale, and is the thing the interface is remembered by. Hidden below 1024px.

### 1.1 Reference translation (2026-12-28)

Two references were reviewed. Neither is copied; each contributes one thing.

**Apple.com at 1440px.** 44px global nav, 56px/600 hero heading, 40px section headings, full-bleed product bands alternating light and dark, enormous whitespace, one focal object per section, one filled CTA and one outline CTA. What transfers is **scale and restraint**: one oversized statement per screen, full-bleed bands instead of boxes, and hierarchy from size and space rather than decoration. A 56px hero is wrong for a daily instrument; 32px is the app's equivalent of that scale.

**`docs/2026-12-28-201416_hyprshot.png` (sales dashboard).** A 56px icon rail, top search, four KPI cards with the first highlighted, sparklines and donut charts, neon lime and purple, soft glows, nested rounded cards. What transfers is **the command-center rhythm**: compact icon rail, a KPI row you can scan in one pass, big numerals, sparklines, a clear active nav state. What is rejected: neon lime/purple, glows, gradients, rainbow charts, a search bar as the loudest element, and a card around every idea.

**What changes in this plan because of the references**

- The pulse area becomes a **flat four-cell rail with hairline dividers**, not four floating cards. Same data, one less layer of chrome.
- Tonight becomes a **full-bleed band** on mobile and a hairline-bounded band on desktop, with a 32px title. It is the only place on Home with a filled primary button.
- Page title rises to 32/36; section titles stay 17; metrics stay 40. One large statement, not five medium ones.
- The icon-only sidebar at 1024–1279 is confirmed by the reference's 56px rail.
- The amber accent stays. The reference's lime is a different product's identity, and lime would collide with the success hue.

The result is Apple's spacing discipline applied to an instrument panel, with the reference's scanability and none of its neon.

---

## 2. Stack

| Concern | Choice | Bloat control |
|---|---|---|
| Framework | Next.js App Router (same version as backend) | RSC; no client router state |
| Styling | Tailwind CSS 4 with CSS custom-property tokens | Tokens in one file; no styled-components runtime |
| Primitives | Base UI (Dialog, Popover, Tooltip, Tabs, Switch) — only the parts used | Unstyled, accessible, tree-shaken |
| Icons | `lucide-react`, stroke 1.5, 16/20px | Import per icon; no sprite sheet |
| Animation | CSS transitions first; `motion/react` only for the bottom sheet and queue swap | `LazyMotion` + `m` if Motion is installed |
| Charts | Hand-written SVG and CSS bars | Zero chart dependency |
| CSV | PapaParse inside a web worker | No server upload, no main-thread jank |
| PWA | Serwist service worker + web manifest | Shell-only caching; no offline write queue |
| Fonts | Self-hosted WOFF2 via `next/font/local` | 3 files, latin subset, `display: swap` |
| Forms | Native form + server actions + `useOptimistic` | No form library |
| Dates | `Intl` only | No date library in the client |

**Not installed:** shadcn/ui, Radix Themes, Framer component packs, Recharts, Chart.js, d3, date-fns, lodash, classnames-plus, toast libraries, state managers, TanStack Query, icon fonts.

**Bundle budgets (gzip, first load):** route JS ≤ 180 KB, shared CSS ≤ 30 KB, fonts ≤ 110 KB total. CI fails a route that exceeds the JS budget by more than 10%.

---

## 3. Design tokens

All tokens live in `app/tokens.css` as CSS custom properties, aliased into Tailwind's `@theme`. Components reference semantic tokens only — never a primitive ramp step, never a hex.

### 3.1 Color — primitives and semantic roles

Warm neutral ramp (hue 70, chroma ≤ 0.008) plus one amber accent (hue 72), one green (150), one red (25), one blue (245). No warning ramp: amber is the accent and also carries caution, so the palette has exactly the hues the product renders.

| Semantic token | Dark value | Hex | Light value | Hex | Role |
|---|---|---|---|---|---|
| `--bg` | `oklch(0.155 0.006 70)` | `#0e0c09` | `oklch(0.985 0.003 75)` | `#fbfaf8` | Page canvas |
| `--surface` | `oklch(0.195 0.007 70)` | `#171412` | `oklch(0.998 0.002 75)` | `#fffefd` | Tappable tile, card, dialog |
| `--raised` | `oklch(0.235 0.008 70)` | `#211d1a` | `oklch(0.965 0.004 75)` | `#f5f3f0` | Input fill, bar track, hover |
| `--border` | `oklch(0.320 0.008 70)` | `#36322e` | `oklch(0.900 0.006 75)` | `#e0ddda` | Decorative hairline, divider |
| `--border-strong` | `oklch(0.520 0.008 70)` | `#6c6864` | `oklch(0.620 0.008 75)` | `#898581` | Input boundary (3:1 non-text) |
| `--text` | `oklch(0.965 0.004 70)` | `#f5f3f1` | `oklch(0.220 0.008 70)` | `#1d1a17` | Body, values |
| `--text-2` | `oklch(0.745 0.006 70)` | `#afaca8` | `oklch(0.460 0.008 70)` | `#5b5753` | Secondary, labels |
| `--muted` | `oklch(0.630 0.006 70)` | `#8b8985` | `oklch(0.520 0.008 70)` | `#6c6864` | Metadata, placeholders |
| `--accent` | `oklch(0.800 0.145 72)` | `#f7ad44` | `oklch(0.560 0.135 65)` | `#a96000` | Primary fill, focus, active, progress |
| `--accent-fg` | `oklch(0.190 0.020 70)` | `#1a120a` | `oklch(0.990 0.002 75)` | `#fcfcfa` | Text/icon on accent |
| `--success` | `oklch(0.735 0.115 150)` | `#71be82` | `oklch(0.520 0.120 150)` | `#287c42` | Done, on pace, positive delta |
| `--danger` | `oklch(0.675 0.170 25)` | `#ed655f` | `oklch(0.550 0.180 25)` | `#c53637` | Missed, over ceiling, errors |
| `--info` | `oklch(0.720 0.100 245)` | `#6dabdf` | `oklch(0.520 0.140 250)` | `#116bb5` | Synced confirmation, neutral notices |

Measured contrast (OKLCH → sRGB, Rec.709 luminance; rerun with the same script at build):

| Pair | Ratio | Requirement |
|---|---|---|
| dark text / bg | 17.66:1 | ≥ 4.5 |
| dark text-2 / bg | 8.62:1 | ≥ 4.5 |
| dark muted / bg | 5.58:1 | ≥ 4.5 |
| dark muted / raised | 4.76:1 | ≥ 4.5 |
| dark accent / bg | 10.23:1 | ≥ 4.5 (text), ≥ 3 (non-text) |
| dark accent-fg / accent | 9.68:1 | ≥ 4.5 |
| dark success / bg | 8.72:1 | ≥ 4.5 |
| dark danger / bg | 6.16:1 | ≥ 4.5 |
| dark border-strong / surface | 3.32:1 | ≥ 3 (input boundary) |
| light text / bg | 16.59:1 | ≥ 4.5 |
| light text-2 / bg | 6.83:1 | ≥ 4.5 |
| light muted / bg | 5.28:1 | ≥ 4.5 |
| light accent / bg | 4.61:1 | ≥ 4.5 |
| light accent-fg / accent | 4.68:1 | ≥ 4.5 |
| light success / bg | 4.99:1 | ≥ 4.5 |
| light danger / bg | 5.09:1 | ≥ 4.5 |
| light border-strong / surface | 3.62:1 | ≥ 3 |

Rules:

- Accent is a **fill** and a **focus ring**, never body text on a large surface. Its one text use is a link inside a sentence, where it measures 10.2:1 (dark) / 4.6:1 (light).
- Success/danger never carry meaning alone: each is paired with an icon and a word (`Done`, `Missed`, `Over by ₹4,200`).
- Categorical tints (asset classes, domains) use **lightness and a dot icon**, not four new hues. One accent, one neutral ramp is the whole system.
- Theme switching follows `prefers-color-scheme` with an explicit 3-way override in More → Appearance. Only the `.dark` class toggles; no dual mechanism.

### 3.2 Typography

| Role | Family | Size / line | Weight | Tracking |
|---|---|---|---|---|
| Date line (signature) | Instrument Serif Italic | 28 / 30 | 400 | -0.01em |
| Page title | Instrument Sans | 32 / 36 | 550 | -0.02em |
| Section title | Instrument Sans | 17 / 22 | 550 | -0.01em |
| Body | Instrument Sans | 15 / 22 | 420 | 0 |
| Label (buttons, fields) | Instrument Sans | 13 / 18 | 550 | 0.01em |
| Meta / caption | Instrument Sans | 12 / 16 | 420 | 0.01em |
| Eyebrow (block label) | Instrument Sans | 11 / 14 | 600 | 0.08em, uppercase |
| Metric XL | IBM Plex Mono | 40 / 44 | 500 | -0.02em, tabular |
| Metric L | IBM Plex Mono | 28 / 32 | 500 | -0.02em, tabular |
| Metric M | IBM Plex Mono | 18 / 24 | 500 | 0, tabular |
| Numeric table cell | IBM Plex Mono | 14 / 20 | 400 | 0, tabular |

- Fallbacks: `Instrument Sans, ui-sans-serif, system-ui`; `IBM Plex Mono, ui-monospace, SFMono-Regular`.
- Body text never below 15px on mobile; 12px is metadata only.
- Measure capped at 68ch for prose, 78ch for notes; tables and tiles are not text columns.
- `font-variant-numeric: tabular-nums` on every numeric context, including inputs.
- No text shadows, no gradient text, no letter-spaced lowercase body copy.
- Long values (₹, URLs, repo SHAs) use `overflow-wrap: anywhere` and never truncate a copyable value without a way to reveal/copy it.

Font files: `InstrumentSans[wdth,wght].woff2` (~42 KB), `InstrumentSerif-Italic.woff2` (~14 KB), `IBMPlexMono-Regular/Medium.woff2` (~2 × 22 KB). Total ≈ 100 KB.

### 3.3 Space, radius, border, elevation

- Spacing scale: `4, 8, 12, 16, 24, 32, 48, 64`. Group gap ≥ 2× internal gap (8 inside → 16+ between).
- Page gutters: 16 mobile, 24 tablet, 32 desktop.
- Radius: `2` (bar track, heatmap cell), `6` (small input, tag), `10` (button, input), `14` (tile, card), `20` (sheet top), `999` (pill).
- Nested surfaces: outer radius = inner radius + padding (e.g. tile 14 with 8 padding wrapping an input 6).
- Borders: `1px` hairline `--border`; inputs use `--border-strong`; focus is a 2px ring, not a border change.
- Shadows: **none** on cards/tiles in either theme. Only overlays: sheet/dialog `0 24px 64px -16px oklch(0 0 0 / 0.70)` dark, `0 24px 64px -24px oklch(0.22 0.008 70 / 0.25)` light. Add `border: 1px solid transparent` beside any shadow ring so forced-colors mode keeps an edge.
- Z-index scale: base 0, sticky 10, nav 20, sheet 40, dialog 50, toast 60, tooltip 70.
- Hover only under `@media (hover: hover)`; set `-webkit-tap-highlight-color: transparent` on controls with their own pressed state.

### 3.4 Motion tokens

| Token | Value | Used for |
|---|---|---|
| `--dur-press` | 150ms | Press scale, chip state, hover color |
| `--dur-fast` | 150ms | Exits, tooltips, icon cross-fade |
| `--dur-base` | 250ms | Toasts, menus |
| `--dur-slow` | 350ms | Sheets, dialogs |
| `--dur-data` | 400ms | Bar fill on data change |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | Everything entering or changing |
| `--ease-linear` | `linear` | Spinners only |

No spring is required in CSS; if Motion is installed, the sheet uses `{ type: "spring", duration: 0.45, bounce: 0 }` and the queue swap `{ type: "spring", duration: 0.3, bounce: 0 }`.

---

## 4. Layout system

**Breakpoints follow content.** Effective widths: 360, 390, 414, 768, 1024, 1280, 1536; stress at 320 and 200% zoom.

| Range | Navigation | Content |
|---|---|---|
| < 1024 | Bottom tab bar, 4 items, 56px + `env(safe-area-inset-bottom)` | Single column, 16px gutters, content bleeds edge-to-edge behind nav |
| 1024–1279 | Sidebar 64px icon-only, expandable to 232px | 12-col grid, 24px gutters, max 1360 |
| ≥ 1280 | Sidebar 232px, collapsible to 64px | 12-col grid, 32px gutters, max 1360; forms capped at 720 |

**Shell**

- Mobile top bar 48px: date (serif italic, 20px) on the left, sync dot + Settings icon on the right. Sticky; `scroll-padding-block-start: 48px` on the scroller.
- Desktop top bar 56px: page title left, sync status + actions right; sidebar below it or full height beside it (sidebar full height, top bar inset).
- Bottom nav items: **Home**, **Log** (habits + run quick-add), **Plans** (training planner), **More** (Finance, CP, Skills, Archive, Settings). Each 44px min target, icon 20 + 11px label, active = accent icon + label plus a 3px dot; `aria-current="page"`.
- Page scrolls under sticky chrome; content never sits under the nav (`padding-block-end: calc(56px + env(safe-area-inset-bottom) + 24px)`).
- No horizontal scroll at any width. Grid tracks holding text use `minmax(0, 1fr)`; flex children holding text get `min-width: 0`; icons/avatars `flex-shrink: 0`.

**Home composition**

Mobile (top to bottom, matching F0):

1. Training strip — full-bleed, 64px, no radius, hairline bottom.
2. Tonight's build — full-bleed band, 180–220px, 32px title, one filled `Open`.
3. Habit strip — wrapped chips.
4. Pulse rail — 2×2 flat cells divided by hairlines (4-up only ≥ 768).
5. Footer meta: last sync, date.

Desktop 12-col:

```
┌──────────────────────────────────────────────────────────────┐
│ Today · Sun 27 Dec                            synced 06:31   │  top bar
├──────────────────────────────────────────────────────────────┤
│ TRAINING   Gym Upper · synced match ✅                        │  full-bleed strip, 64px
├───────────────────────────────────┬──────────────────────────┤
│ TONIGHT'S BUILD (7 cols)          │ HABITS (5 cols)          │  hairline-bounded bands
│ 32px title, chips, Open · Swap    │ chips + streaks          │
├───────────────────────────────────┴──────────────────────────┤
│ SBD        │ RUNNING      │ SPEND       │ CSES              │  flat pulse rail
└──────────────────────────────────────────────────────────────┘
```

The vertical axis rule sits at the left gutter: 1px `--border`, ticks 8px wide at each block start, one 4px `--accent` dot aligned to the training strip. The pulse rail is one surface split by vertical hairlines, not four cards; on mobile it becomes 2×2 with one horizontal hairline.

**One primary action per view.** Home: `Open` (tonight's task). Fitness planner: `Plan next week`. Import wizard: `Commit`. Skills proof: `Complete`. Everything else is secondary or ghost.

---

## 5. Component inventory

Build primitives first, then domain components. Each has one owner file; no variant sprawl.

### 5.1 Primitives

| Component | Spec |
|---|---|
| `Button` | Heights 32/40/48; radius 10; label 13/18 550; padding inline 14; icon 16 with 8 gap. Variants: primary (accent fill, accent-fg), secondary (raised fill + 1px border), ghost (transparent, text-2), danger (danger text, filled only in confirm). Press 0.96, disabled no scale/no opacity below 0.45. Loading keeps width, swaps label for a 16px spinner. |
| `IconButton` | 44×44 hit area, 20px icon, radius 10, ghost by default; `aria-label` mandatory. |
| `Chip` | Height 32, radius 999, 13/18 550; optional 6px dot; selected = accent 14% fill + accent text + 1px accent 35% border. Not color-only: selected also shows a check. |
| `Field` | Label 13/18 550 above; input 44px tall, radius 10, `--raised` fill, `--border-strong` 1px; focus 2px accent ring offset 2; error text 12/16 danger with icon; helper 12/16 muted. Error is wired by `aria-describedby` and `aria-invalid`. |
| `Select` | Native `<select>` styled; 44px; chevron 16. No custom listbox until a real need appears. |
| `Dialog` | Desktop 520px (confirm) / 880px (import), radius 14, scale 0.98→1, 350ms; mobile becomes a full-height sheet. Focus trap, Escape, backdrop click closes only non-destructive dialogs. |
| `Sheet` | Mobile bottom, radius top 20, max 90dvh, drag handle 36×4, `overscroll-behavior: contain`; enters `translateY(16px)` + opacity over 350ms, exits 150ms. |
| `Tooltip` | 150ms fade + 4px rise, 12/16, surface, border, max 240px; keyboard-reachable. |
| `Toast` | Bottom above nav / top-right desktop; 250ms in, 150ms out, 8px Y; 4s; one action max; `role="status"`; never the only confirmation for a destructive action. |
| `Tabs` | Underline 2px accent, indicator travels with a 0.4 spring if Motion is present; content swaps instantly, no cross-fade. |
| `Switch` | 44×24 track, 20px thumb; accent when on; label beside. |
| `Skeleton` | Static `--raised` block, radius 10; no shimmer; only for a block's first paint. |
| `EmptyState` | Serif italic 20px headline + one 13/18 sentence + one action; a 1px axis glyph, no illustration. |
| `InlineError` | Danger icon 16 + message 13/18 + `Retry` ghost button. Names the failure and the data state. |

### 5.2 Domain components

| Component | Notes |
|---|---|
| `TrainingStrip` | Eyebrow `TODAY`, slot name 17/22 550, status with icon + word (`Match`, `Planned`, `Unplanned`, `Rest`, `Not planned`), link to planner. |
| `TonightBand` | The hero, a full-bleed band with hairline top/bottom (no radius on mobile; hairline-bounded band on desktop). Domain dot + chip, tier `T2`, minutes `90 min`, title 32/36 550, `implementation_goal` 15/22 text-2 (2-line clamp with "more"), actions Open (the page's only filled primary) + Swap 45m (secondary). Swapped count `swapped 2×` in meta, mono. |
| `HabitChip` | min-height 44, radius 12, padding 12; emoji 16 + name 13/18 + streak mono 12. States: `unset` (surface, hairline, ○), `done` (success 12% fill, success icon ✓), `missed` (danger 10% fill, ✕), `skipped` (transparent, dashed border, →). Single tap cycles; optimistic; `aria-live="polite"` announces `Water marked done, streak 6`. |
| `PulseRail` / `PulseTile` | One surface split by 1px dividers, no gaps, no individual card radii; 4 cells ≥ 768, 2×2 below. Each cell pads 16 (mobile) / 20 (desktop): eyebrow metric label, metric L value, target line `of 70 kg`, 4px bar with 1px expected-pace tick, delta line (`ahead 3 days`, `behind ₹4,200`), pen icon button. Missing target → `Set target` CTA, empty bar omitted (never a bar without a denominator). |
| `ProgressBar` | Height 4, radius 2, track `--raised`; fill accent; ceiling mode inverts and turns danger past 100%; expected marker 1×8px `--text-2`; `role="progressbar"` with values. |
| `Sparkline` | 12-week SVG polyline 1.5px accent, last point 3px dot; no axes; `aria-label` with first/last/best. |
| `StackedBar` | 100% horizontal, 8px height, 2px gap, segments alternate lightness + dot keys; legend below with name, value, %. |
| `LedgerCard` | Name, balance metric L, delta 12 with arrow, last updated meta, `Update balance` ghost; drift badge (`Drift ₹1,240` + tooltip) when reconciled values disagree. |
| `Table` | Header 36px uppercase 11/14 600 tracking .08; rows 44px; numeric right, mono; zebra none; hairline row separators; hover only hover-capable; sticky header inside a scroll container with `scroll-padding`. Mobile: each row becomes a 2-column label/value block, comparison number trailing. |
| `Heatmap` | 53×7 grid, 11px cells, 3px gap, radius 2. Unset outline; done success fill; missed danger 35% fill; skipped 45° hairline hatch. Each cell a button with `aria-label="3 Mar, done"`; legend always visible. Horizontally scrollable on mobile with a fade cue and `View last 20 weeks` default. |
| `SlotGrid` | 7 columns ≥ 768, day list below. Each cell a button with slot glyph + label; keyboard arrows move, `1–6` sets slot, `Backspace` clears. |
| `QuickRunForm` | Distance (km), duration (mm:ss), date (today), kind optional. Pace preview updates on input; submit disabled until valid; 10-second completion target. |
| `ProofForm` | Learning note first (autosize textarea, counter `86 / 120`), proof URL second, optional `go_deeper_tag`. Submit disabled until both valid; inline error from DB shown verbatim. |
| `SyncButton` | Idle `Sync` / running spinner + `Syncing` / result `47 solved · 2 new` for 6s / error inline. 10-minute guard reflected as disabled with `Synced just now`. |
| `TargetRow` | Metric label, unit, current value, editable target, direction glyph (↑ floor, ↓ ceiling), history disclosure, pen opens focused editor. |

---

## 6. Screen specifications

### 6.1 Home `/`

**Data blocks, independently rendered.** Each block has its own Suspense boundary and skeleton; one slow query never blocks the rest. No client fetch on mount.

1. **Training slot (F0.1).** Resolve `plan_slots` for the local week/day, join today's workouts and runs. States: `Match` (✅ + word), `Planned` (⏳ + `Planned, not done`), `Unplanned` (⚠ + `Unplanned session`), `Rest`, `Not planned` (`—` + `Plan this week` link). Match/Unplanned shows the session title; tap → `/fitness`.
2. **Tonight (F0.2).** One active task. If none: `Nothing active.` + first queued task preview + `Select` primary. If queue empty: `Queue empty` + `Refill` → `/skills/queue`. Swap demotes and promotes in one action; toast `Swapped to <title> · 1× tonight`. Do not show the queue here.
3. **Habits (F0.3).** All active habits as chips, wrapped, no scroll. Tap cycles `unset → done → missed → skipped → unset`; optimistic with revert + toast on failure. Streak inline. Link `All habits` in the block header. With zero habits: `No habits yet.` + `Add habit` (the nightly strip is the fastest creation path; the full editor lives at `/habits`).
4. **Pulse (F0.4).** One flat four-cell rail: SBD (three mini bars), Running (weekly km + 10K/HM proximity), Spend (month-to-date vs cap, elapsed-month pace line), CSES (solved / total + sections). Every denominator from `current_targets`; missing → `Set target`. Pen deep-links to Settings → Targets with that metric focused.

**Empty day 1:** all four blocks render with real empty states, no errors: `No plan this week`, `Nothing active`, `No habits yet` + `Add habit`, and `Set target` on every pulse cell. No placeholder habits, no invented numbers, no demo data.

**Interaction budget:** a habit tap is 1 gesture, 1 request, no navigation. Tonight → Open is 1 tap.

### 6.2 Finance `/finance`

- Three ledger cards across ≥ 1024, stacked below. `Update balance` opens a sheet: amount (numeric keypad), date (default today), note optional; on save the card updates optimistically and a snapshot row is written.
- Holdings: 100% stacked bar, then table (name, class dot, value, %), subtotals by class, sorted desc. Allocation is display-only, computed server-side.
- Category totals: top-5 horizontal bars + table for the selected month; month switcher is a segmented control (last 6 months).
- Import: a single primary `Import CSV` → full-screen mobile sheet / 880px dialog, 4 steps: **File → Map → Preview → Commit**.
  - File: drop zone + file picker, client parse in worker; show row count and detected delimiter.
  - Map: one select per required field, sample values from the first rows, saved per profile; `Remember this mapping` checked by default.
  - Preview: sentence summary `+₹42,180 across 63 transactions → Spends`; table with `New / Duplicate / Invalid` as icon + word + row reason; pagination 50 rows; commit disabled when 0 new.
  - Commit: atomic; result `63 new · 0 duplicate`; re-import of the same file shows `0 new · 63 duplicate` and is presented as success, not an error.
- Drift: badge on the ledger card, tooltip `opening + transactions ≠ latest snapshot`, action `Reconcile` opens the balance sheet. Never auto-fix.

### 6.3 Fitness `/fitness`, `/fitness/planner`, `/fitness/runs`

- Hub: SBD bars (Squat/Bench/Deadlift) with e1RM, % and remaining kg + 12-week sparkline; weekly km vs target band; pace trend and 10K/HM estimates; gym sessions/week. `Sync Now` in the header; last sync as text; stale (>48h) warning block above the bars with `Sync now`.
- Planner: week of Monday–Sunday; each cell cycles through the six slots; `Copy last week`, `Clear week`, `Plan next week`. Current day marked with the amber dot. Keyboard: arrows + number keys. Cell tap opens a small slot picker (not a cycle) so a mis-tap is one tap to fix.
- Planned vs actual: seven day rows with `Match / Missed / Unplanned / Rest`, each with the plan and the actual side by side; week summary `4 of 5 planned · 80%`.
- Runs: list (date, distance, duration, pace, kind), quick add in a sheet, edit/delete in a row menu. Pace computed and shown as `5:42 /km`.

### 6.4 Habits `/habits`, `/habits/[id]`

- Registry: starts empty. Empty state `No habits yet. Add the first one.` + `Add habit`. Editor: name (2–40 chars), any single emoji, sort order, state (`active` / `paused` / `archived`); reorder with up/down buttons (no drag), pause/archive with confirm, restore from the archive list. Archived habits keep their history and disappear from the strip.
- **Custom means no preset library**, not an infinite schema: free name, free emoji, free order, pause/archive. v1 deliberately keeps `cadence = daily`; weekly schedules, per-habit colors and reminders are out (the first adds recurrence math, the second breaks the one-accent system, the third adds a scheduler).
- Detail: 53-week heatmap, current/longest streak, adherence 30d, backfill calendar for the last 365 days (tap a day → status picker). Backfill recomputes streaks; the UI never caches a streak client-side.
- Home strip stays today-only. Backfill lives here, behind one link.

### 6.5 CP `/cp`

- Header: overall `47 / 400`, sections complete `2 / 6 core`, `Last synced 6 days ago` (plain text), `Sync CSES` button with in-flight spinner and inline result/error. No nag colour, no banner.
- Sections: accordion list with solved/total, 4px bar, `100%` badge. Expanding shows problem rows: title, tag select (4 outcomes), `solved` indicator, link to CSES, tag-change log disclosure.
- Tag select is a segmented control with text labels (`Independent`, `Hint`, `Editorial`, `Unsolved`) — never color-only; changing it appends an attempt.
- Contest log: table (date, contest, solved, upsolved, bottleneck tag, rating Δ), add/edit in a sheet. Bottleneck rollup as a ranked list of tags with counts.
- Stage 2 soft gate: a one-line notice above the contest log, `Core sections not complete — 3 of 6.` + `Start Stage 2 anyway`; never blocks entry.

### 6.6 Skills `/skills`, `/skills/queue`, `/skills/archive`

- Tonight view: active task, otherwise the first queued task with `Select tonight's build`. Completion opens the proof form: learning note first (2–3 sentences, ≥ 120 chars), proof URL second, optional `go_deeper_tag`. Counter and inline validation; DB error shown if it still rejects.
- Queue: per-track counts header (`HLD 3 · Linux 6 · Agents 2`), refill banner when any track < 5, list grouped by track with tier, minutes, title. `Copy refill prompt` (clipboard, user gesture) + `Import tasks`.
- Import: paste area, `Validate` → preview `12 new / 2 duplicate / 1 invalid` with per-row reasons → `Import 12`. Fences/prose tolerated by the parser; nothing inserts until preview passes.
- Archive: search field (debounced server search), domain/tier filters, cards showing title, proof link, note excerpt, completion date, `go_deeper_tag`. Empty search state names what was searched.

### 6.7 Settings `/settings`

- **Targets** first: table of all 13 metrics with current value, target, unit, direction, last changed; inline edit writes a dated row; expandable history (`₹40,000 from 2027-01-01 → ₹60,000 from 2027-04-01`). Deep-linked pen from every tile/chart focuses the row and flashes a 2px accent ring once (no animation under reduced motion).
- Integrations: Lyfta key last 4 + last sync + `Sync now`; CSES username + last sync + `Sync`; no secret values.
- CSV profiles and mappings; sync log (last 20 runs, status, counts, duration, error); export JSON; danger zone with typed confirm for reset.
- Appearance: System / Dark / Light; theme switch suppresses transitions for one frame.

### 6.8 Mobile mapping

| Tab | Destination |
|---|---|
| Home | `/` |
| Log | `/habits` with a persistent `Run` quick-add button; habit chips at top |
| Plans | `/fitness/planner` |
| More | Sheet: Finance, CP, Skills, Archive, Settings, Appearance |

---

## 7. States, feedback and data rules

| State | Rule |
|---|---|
| Loading | Per-block skeleton, static, no shimmer. Content never shifts after load (reserve heights: strip 64, tonight 180, pulse cell 128). |
| Empty | Real sentence + one action. No illustrations, no fake data. |
| Error | `InlineError` names what failed and what stayed intact: `Sync failed — CSES login was rejected. Nothing changed.` + Retry. |
| Offline | Slim banner under the header: `Offline — showing your last saved view.` Writes fail with a toast; no queue, no silent success. |
| Optimistic | Habit chips, balance update, slot change. Revert on failure and say `Not saved — check connection.` |
| Success | Toast, 4s, one line, optional single action (`View`). No confetti, no sound. |
| Destructive | Confirm dialog with the object named (`Delete run · 12 Dec · 8.2 km`), danger fill only on the confirm button, focus on Cancel by default. |
| Stale data | Lyfta > 48h: warning block with icon + word on Fitness; CSES age is plain metadata everywhere. |
| Number formatting | INR Indian grouping `₹1,50,000`; kg 1 decimal; km 2; pace `m:ss /km`; times `h:mm:ss`; percentages 0 decimals unless < 10 then 1. |
| Dates | Always local IST; `Sun 27 Dec`, `27 Dec 2026` in tables; never `12/27/2026`. Relative only for sync age (`6 days ago`). |

---

## 8. Motion specification

Motion is a confirmation layer, not a personality. No entrance choreography on Home: the nightly path must be instant.

| Interaction | Property | Duration | Easing | Notes |
|---|---|---|---|---|
| Button press | `scale 0.96` | 150ms | ease-out | `:not(:disabled)` only; opt-out on high-frequency chips |
| Habit chip state | background, border, color, icon opacity | 150ms | ease-out | Icon cross-fade 0.25→1 scale + opacity; static check/x/arrow left in place |
| Bar fill (data update) | `width` | 400ms | ease-out | Not on first render; no spring |
| Sheet enter | `translateY 16px→0`, opacity | 350ms | ease-out | Spring 0.45/bounce 0 if Motion; exits 150ms |
| Dialog enter | `scale 0.98→1`, opacity | 350ms | ease-out | Origin center; exit 150ms to 0.99 |
| Toast | `translateY 8px`, opacity | 250ms in / 150ms out | ease-out | Top-right desktop, above nav mobile |
| Tooltip | `translateY 4px`, opacity | 150ms | ease-out | Origin toward trigger |
| Sync icon (running) | rotate 360° | 900ms | linear, infinite | The only looping animation; replaced by static `Syncing…` under reduced motion |
| Sync result icon | cross-fade | 300ms | ease-out | Scale 0.25→1, blur 4→0 |
| Tab indicator | position | 400ms spring | bounce 0 | Only if a tabs indicator exists; nav stays instant |
| Theme switch | none | 0 | — | Transitions disabled for one frame, then restored |

**Never:** page transitions, scroll reveals, parallax, count-up numbers, skeleton shimmer, celebratory confetti, auto-playing anything, `transition: all`.

**Reduced motion.** A global `@media (prefers-reduced-motion: reduce)` sets durations to 0.01ms for CSS transitions/animations; Motion gets `MotionConfig reducedMotion="user"`; any remaining state change is an opacity cross-fade (≤ 150ms), never a transform. The sync spinner becomes the text `Syncing…` with `aria-busy`.

**Slow-motion check.** Before sign-off, replay the sheet, chip cycle and sync states at 0.1× and fix anything that jumps or double-fires.

---

## 9. Accessibility

Target: WCAG 2.2 AA, keyboard-complete on desktop.

- **Targets:** every interactive element ≥ 44×44 (visual control may be smaller; hit area is padded). Habit chips ≥ 8px apart. Bottom nav respects safe areas.
- **Focus:** 2px `--accent` ring, 2px offset, never removed. On accent-filled buttons the ring sits on the canvas (10.2:1 dark, 4.6:1 light).
- **Keyboard:** skip link → main; logical DOM order; dialog/sheet focus trap + Escape + return focus; planner arrows/1–6/Backspace; tables reachable; row menus open with Enter, items with arrows; no pointer-only action.
- **Names:** every icon button has `aria-label`; habit chip label includes current state and streak (`Water, done, streak 6. Tap to mark missed.`); heatmap cells labelled by date and state; progress bars expose `aria-valuenow/min/max` and a text alternative.
- **State:** never colour alone — icon + word for done/missed/skipped, sync, over-ceiling, drift. `aria-pressed` is not used for the 4-state chip; the label carries state and an `aria-live` region announces the result.
- **Forms:** label tied to control, `aria-invalid`, error `aria-describedby`, error summary at the top of long forms, required marked in text, autocomplete where relevant, numeric keypads on mobile (`inputmode`).
- **Zoom/reflow:** usable at 320px and 200% zoom; no clipped actions; sticky footer only on long forms with the last field and its error scrollable above it.
- **Contrast:** measured pairs in §3.1; graphical boundaries (inputs, checkbox edges) ≥ 3:1.
- **Motion:** reduced-motion gate; no auto-playing content; the sync spinner is the only loop.
- **Screen reader:** landmarks (`header`, `nav`, `main`), one `h1` per page, ordered headings, table captions, `aria-current` on nav, `role="status"` toasts.

---

## 10. Copy and voice

Terse, factual, second person, present tense. No exclamation marks, no "Oops", no "Let's", no motivational filler, no emoji in UI copy (habit emoji are user data).

| Situation | Copy |
|---|---|
| No task active | `Nothing active. Select tonight's build.` |
| Queue empty | `Queue empty. Refill the HLD track.` |
| No plan | `No plan for this week.` + `Plan this week` |
| Missing target | `Set target` (never "No data") |
| CSV re-import | `0 new · 63 duplicate — this file was already imported.` |
| CSV invalid row | `Invalid · amount "—" is not a number` |
| Proof note too short | `86 of 120 characters. Two or three sentences is enough.` |
| Lyfta stale | `Last sync 3 days ago. The daily job may have missed.` + `Sync now` |
| CSES failure | `Sync failed — CSES login was rejected. Nothing changed.` |
| CSES parse failure | `Sync failed — the page returned no tasks. Your progress is unchanged.` |
| Offline write | `Not saved — you're offline.` |
| Destructive | `Delete this run? 12 Dec, 8.2 km. This cannot be undone.` |
| Empty archive | `No completed builds match "raft".` |

Button labels are verbs: `Open`, `Swap 45m`, `Update balance`, `Commit 63`, `Copy prompt`, `Sync now`. Never `Submit`, `OK`, `Continue` when a verb exists.

---

## 11. Performance and PWA

**Rendering**

- Every page is a server component. Client islands: habit strip, CSV wizard, import modal, planner grid, quick-run form, proof form, tabs/accordions with client state, theme toggle.
- Home sends four parallel queries and streams four Suspense blocks; no client fetch waterfall, no `useEffect` fetching.
- No chart library; sparklines and bars are inline SVG/CSS.
- Icons imported individually; no barrel imports from `lucide-react`.
- Tables paginate at 50 rows; heatmap is 371 DOM nodes, plain CSS grid.
- Fonts preloaded, subset latin, `font-display: swap`; no layout shift from font swap (size-adjust fallback).
- Images: none in v1 except the app icon/favicon; no `next/image` cost.

**Service worker (Serwist)**

- Precache the shell, fonts, CSS/JS chunks, offline page.
- Navigations: network-first with a 3s timeout → cached last response → offline page. RSC payloads are not independently cached.
- Server actions and `/api/*`: never cached, never queued.
- New deploy: versioned cache + one `New version available — Reload` toast, not an auto-refresh mid-form.
- iOS: install via Share → Add to Home Screen; no background sync, no periodic sync; reads work offline (stale), writes fail visibly. Treat as read-mostly.

**Manifest:** `Axis`, short name `Axis`, `display: standalone`, `background_color`/`theme_color` `#0e0c09`, icons 192/512 + maskable, `start_url: /`, orientation `portrait-primary` (desktop still fine).

**Lighthouse targets:** PWA installable, Performance ≥ 90 on mobile, Accessibility 100, Best Practices ≥ 95. LCP < 1.5s on throttled 4G.

---

## 12. File map

```
app/
  layout.tsx                 # fonts, theme class, shell, SW registration
  globals.css                # tokens + base + reduced-motion reset
  (shell)/                   # route group with sidebar/topbar/bottom nav
  page.tsx                   # home
  finance/ · fitness/ · habits/ · cp/ · skills/ · settings/
components/
  primitives/  button, icon-button, field, select, dialog, sheet, toast,
               tabs, switch, chip, tooltip, skeleton, empty-state, table
  domain/      training-strip, tonight-band, habit-chip, pulse-rail,
               progress-bar, sparkline, stacked-bar, ledger-card, heatmap,
               slot-grid, quick-run-form, proof-form, sync-button, target-row
  charts/      bars.tsx, sparkline.tsx (SVG only)
lib/
  format.ts    inr, kg, km, pace, duration, date labels
  theme.ts     theme class + storage
  motion.ts    durations/easings as constants
  csv/         worker.ts, mapping.ts, client-preview.ts
  hooks/       use-optimistic-list, use-media-query
public/
  icons/, manifest.webmanifest, offline.html
```

No `components/ui` kit beyond the primitives above. A new variant requires deleting an old one.

---

## 13. Build order

| Step | Deliverable | Exit test |
|---|---|---|
| F0 (0.5 d) | Tokens, fonts, base styles, shell, nav, theme, empty pages | 360/1024/1440 render with no overflow; both themes; keyboard nav |
| F1 (0.5 d) | Primitives + formatters + reduced-motion reset | Contrast + focus pass; all controls 44px; no `transition: all` |
| F2 (1 d) | Home four blocks with real data + empty states | < 10s to act; one request; each block fails independently |
| F3 (0.5 d) | Habits strip/detail/heatmap/backfill | Chip cycle one tap; double tap one row; heatmap labels; streak correct |
| F4 (1 d) | Skills tonight/queue/archive/proof + refill import | Proof cannot submit invalid; import preview accurate; archive search |
| F5 (1 d) | Fitness hub, planner, runs, planned-vs-actual | Planner keyboard-complete; 10s run entry; stale warning real |
| F6 (1 d) | Finance cards, holdings, CSV wizard | Re-import shows 0 new; mapping step clear; atomic result |
| F7 (0.5 d) | CP sections, tags, contest log, sync button | Sync states correct; tag history visible; soft gate non-blocking |
| F8 (0.5 d) | Settings targets + integrations + sync log + export | Deep-link pen focuses metric; no secret visible |
| F9 (0.5 d) | PWA shell, offline, Lighthouse, a11y audit, polish | Installable; offline read; Lighthouse targets; no HIGH findings |

Frontend can build against typed DTO fixtures from day one, then swap the data layer when backend B1–B5 lands. The visual system and Home are not blocked by any integration.

---

## 14. QA matrix

| Dimension | Checks |
|---|---|
| Widths | 320 (stress), 360, 390, 414, 768, 1024, 1280, 1536; no horizontal scroll; tables reflow |
| Zoom | 200% on desktop, 320px equivalent on mobile |
| Themes | Dark (default), light, system switch without transition smear |
| Input | Touch (one-handed thumb zone), mouse, keyboard only, screen reader spot check |
| States | Empty, loading, error, offline, stale, optimistic revert, destructive confirm |
| Motion | Full, reduced; 0.1× replay of sheet/chip/sync |
| Data edge | 0 targets, 0 habits, 0 tasks, 400 CSES problems, 63-row CSV, 5000-row cap, long titles/URLs, ₹1,50,000 |
| Devices | Android Chrome (primary), laptop Chrome/Firefox/Safari; iPhone optional, not a test gate |
| A11y | Focus order, names, aria-live, contrast pairs, 44px targets, keyboard planner |
| Perf | Route JS budget, LCP, font swap CLS, Lighthouse |

**Definition of done (frontend)**

- All screens in §6 implemented at every width, in both themes, with empty/loading/error/offline states.
- No control below 44px; no focus ring removed; no colour-only status.
- Motion matches §8 exactly and respects reduced motion.
- Home actionable in < 10s and nightly check-in < 30s, measured with a stopwatch on a real phone.
- PWA installs on Android; offline read shows the last view.
- Bundle budgets met; Lighthouse targets met.
- Zero HIGH findings from a `better-interface` pass before launch.

---

## 15. Inputs — status

Last updated 2026-12-28.

### 15.1 Resolved

| Input | Status |
|---|---|
| Design direction | **Night Instrument retained**, refined with Apple's scale/whitespace and the reference's command-center rhythm (§1.1). |
| Fonts | Instrument Sans / IBM Plex Mono / Instrument Serif Italic approved by "keep the design". |
| Theme | Follow system; dark is the primary design. |
| Motion | Minimal, exactly as §8. |
| Density | Comfortable: 44px rows, 16px gutters, generous block spacing. |
| Email | `divyanshujha112@gmail.com` for the single magic-link identity. |
| Decisions | All PRD decisions resolved with the recommendations (§16 of the backend plan). |
| Targets | Start empty; set in **Settings → Targets**. Every tile renders `Set target` until then. |
| Opening balances / holdings | Start empty; recorded in-app. The three ledgers exist at ₹0. |
| Habit registry | Starts empty; custom name/emoji/order/state, no presets (§6.4). |
| Skill tasks | Starts empty; refill banner from day one. |
| References | Dashboard screenshot at `docs/2026-12-28-201416_hyprshot.png` and Apple.com reviewed; neither copied. No further screenshots needed. |

### 15.2 Still useful (non-blocking)

| # | Input | Default if absent |
|---|---|---|
| 1 | Primary phone model + browser | Test on Android Chrome 390px; iPhone is not a v1 test gate |
| 2 | App icon: approve the generated mark or supply an SVG | Generated mark: near-black square, 1px amber axis, one amber dot |
| 3 | Light mode: keep it or cut it | Kept, dark primary |
| 4 | Tone: 3 phrases you like / 3 you hate | Terse, factual, second person (§10) |
| 5 | One real bank CSV header per profile (anonymized) | Generic profile until import day |

### 15.3 Defaults that will be used unless you say otherwise

- Page title 32/36, Tonight title 32/36, metric XL 40/44, body 15/22.
- Pulse is a flat four-cell rail, not four cards.
- Tonight is a full-bleed band with the only filled primary action on Home.
- App icon is the generated axis mark; no illustration set.
- Theme follows the system, with an explicit System / Dark / Light override in More.
- Desktop density is comfortable, not compact.

### 15.4 What I will not ask for

- Figma files, a brand book, or a component library. The tokens above are the brand.
- Screenshots of secrets, bank credentials, or your CSES password.
- Copy approval line-by-line; the voice rules in §10 are the contract.
- More design references; the direction is settled.

---

## 16. Handoff to backend

- DTOs are serializable: dates are `YYYY-MM-DD` strings, numbers are raw, formatting happens in `lib/format.ts`.
- Actions return `ActionResult<T>`; the UI renders `message` inline and never invents its own error text for a failure.
- Empty states map to `null` target / no plan / no active task / no runs — not to thrown errors.
- Every date-bearing write sends the displayed `localDate`; the client never sends "today" implicitly.
- Sync age and status come from `sync_runs`; the UI never labels a day "synced" without rows.
