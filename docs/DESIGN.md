# Design System Reference

This document defines the visual tokens, layout structure, and component conventions for the Service Desk frontend. Keep all pages and new components aligned with these rules.

## Color Tokens

- **Canvas & Surfaces**
  - Page background: `bg-slate-50`
  - Primary card / sidebar / topbar background: `bg-white` (`bg-white/85 backdrop-blur` on sticky header)
  - Subtle table / empty-icon surface: `bg-slate-50` or `bg-slate-50/60`
  - Borders: `border-slate-200` (cards, shell dividers), `border-slate-100` (row dividers), `border-slate-300` (form controls and secondary buttons)
- **Brand & Interactive Accent**
  - Primary CTA & brand mark: `bg-indigo-600 hover:bg-indigo-700 text-white`
  - Active nav state & avatar badge: `bg-indigo-50 text-indigo-700 ring-indigo-200`
  - Focus ring: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white`
- **Text Hierarchy**
  - Primary heading / value: `text-slate-900`
  - Body / secondary labels: `text-slate-700` / `text-slate-600`
  - Muted metadata / section captions: `text-slate-500`

## Status, Priority, and Category Badges

- **Status (`StatusBadge`, pill with 6px indicator dot)**
  - `open`: `bg-sky-50 text-sky-800 ring-sky-200` (dot / `STATUS_BAR`: `bg-sky-500`)
  - `in_progress`: `bg-amber-50 text-amber-800 ring-amber-200` (dot / `STATUS_BAR`: `bg-amber-500`)
  - `resolved`: `bg-emerald-50 text-emerald-800 ring-emerald-200` (dot / `STATUS_BAR`: `bg-emerald-500`)
  - `closed`: `bg-slate-100 text-slate-700 ring-slate-200` (dot / `STATUS_BAR`: `bg-slate-400`)
- **Priority (`PriorityBadge` + 3px left row accent bar)**
  - `low`: pill `bg-slate-100 text-slate-700 ring-slate-200`, row bar `bg-slate-300` (dashboard breakdown bar `bg-slate-400`), 1 active level bar
  - `medium`: pill `bg-blue-50 text-blue-800 ring-blue-200`, bar `bg-blue-500`, 2 active level bars
  - `high`: pill `bg-orange-50 text-orange-800 ring-orange-200`, bar `bg-orange-500`, 3 active level bars
  - `urgent`: pill `bg-red-100 text-red-800 ring-red-300 font-semibold`, bar `bg-red-600`, 3 active level bars
- **Category (`CategoryTag`)**
  - `rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600` with a 12px inline category SVG icon

## Dashboard Cards & 14-Day Trend Chart

- **KPI Cards (`KpiCard`):** 4-column grid (`@container`, `@lg:grid-cols-2 @3xl:grid-cols-4`), `tabular-nums` metric value (`text-3xl font-semibold`), optional status accent dot, and muted sentence styling (`text-sm text-slate-500`) when `avg_resolution_hours` is `null` (`"No resolved requests yet"`).
- **Breakdown Cards (`BreakdownCard`):** 3-column grid (`@3xl:grid-cols-3`) using `STATUS_BAR`, priority fills (`bg-slate-400` for `low`), and `bg-slate-600` with category icons for category rows.
- **14-Day Trend Chart (`RequestsTrendChart`):** Pure HTML + Tailwind bars (`h-[160px]` plot area) inside an isolated `overflow-x-auto` wrapper so phone viewports scroll only the chart box instead of overflowing the page.
  - Today's bar (non-zero): `bg-indigo-600`
  - Past non-zero days: `bg-indigo-200` with `bg-indigo-300` hover/focus state
  - Zero-count days: thin `2px` bar (`bg-slate-200`) so empty days remain grounded on the baseline without tall blocks
  - Tooltip & keyboard focus: `tabIndex={0}` bar wrappers with `aria-label` summaries and dark tooltip (`bg-slate-900 text-white`) on hover/focus.

## Request Detail Page, Comments & Activity Timeline

- **Two-Column Layout:** Main column (header, description card, comments thread, reply box) on the left with a sticky right sidebar (`@3xl:grid-cols-[minmax(0,1fr)_19rem] @5xl:grid-cols-[minmax(0,1fr)_21rem]`, `@3xl:sticky @3xl:top-20`) containing **Details** (`RequestMetaPanel`) and **Activity** (`ActivityTimeline`).
- **Comment Thread (`CommentThread`):** Left avatar + role pill (`Admin` in `indigo-50`, `User` in `slate-100`). Admin reply bubbles use `border-indigo-100 bg-indigo-50/50`; requester reply bubbles use `border-slate-200 bg-white`.
- **Reply Composer (`ReplyBox`):** Embedded toolbar inside bordered textarea (`maxLength=2000`), `Ctrl/Cmd + Enter` shortcut, loading spinner while posting, and `role="alert"` error banner preserving user draft on failure.
- **Activity Timeline (`ActivityTimeline`):** Vertical `1px bg-slate-200` connector line with `11px` circular markers (`border-slate-300` for past events, `border-indigo-600` for the final marker) and human-readable event descriptions formatted from `details`.

## Authentication Pages (`LoginPage`, `RegisterPage`, `AuthBrandPanel`)

- **Split-Screen Layout:** On desktop (`lg:`), a 40% left brand panel (`AuthBrandPanel`, gradient `from-[#294bd8] via-[#315ce9] to-[#1580c8]`) pairs with a 60% right `bg-slate-50` stage housing a clean white form card (`rounded-2xl border border-slate-200 bg-white shadow-sm`). On mobile/tablet, the brand panel stacks compactly above the form.
- **Auth Inputs & Toggle:** Tall `h-12` (`48px`) rounded-xl inputs (`border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15`), paired with a `"Show password"` / `"Hide password"` (`aria-pressed`) toggle and an inline eye icon.
- **Primary Auth CTA & Links:** High-contrast dark submit button (`bg-slate-900 hover:bg-slate-800 text-white rounded-xl h-12 font-semibold`) and `indigo-700` underlined `<Link>` switches between `/login` and `/register`. Never include hardcoded or pre-filled demo credentials.

## New Request & AI Assist Panel (`NewRequestPage`)

- **Two-Column Workspace Grid:** Left form card (`lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.75fr)]`) and right `AI assist` side card (`rounded-xl border border-slate-200 bg-white p-6 shadow-sm`).
- **Form Controls & Validation:** Live character counters (`120` title, `5000` description), red error border + inline `role="alert"` message on validation error, and a segmented priority `role="radiogroup"` (`bg-slate-50 border border-slate-300 p-1 rounded-lg`) with white elevated active tab (`text-indigo-800 shadow-sm`).
- **AI Assist States:** `idle` (CTA `"Suggest category & summary"`), `loading` (pulse skeleton), `success` (`border-emerald-200` card with individual `Apply` buttons + `"Apply all suggestions"` — fields never overwrite until clicked), and `unavailable` (`"Suggestion unavailable, please fill in manually"` + `"Retry"` button).

## Users Management Table & Confirmation Modal (`AdminUsersPage`)

- **Filter Toolbar:** White card (`rounded-xl border border-slate-200 p-4`) with 3 server-backed controls (`Search`, `Role`, `Account status`).
- **User Table & Mobile Layout:** Desktop table (`bg-slate-50` uppercase `text-[11px]` header) with shared `<Avatar>`, `You` pill (`bg-slate-100 text-slate-600`), inline role `<select>`, active/deactivated status pills (`bg-emerald-50 text-emerald-700 ring-emerald-200` vs `bg-slate-100 text-slate-600 ring-slate-200`), and shared `<Pagination>`. On phone widths (`< md`), rows stack cleanly into bordered cards so no horizontal overflow occurs.
- **Self-Row Protection & Confirmation Dialog:** The signed-in admin's own role select and action button stay disabled (`disabled:opacity-55`). Deactivating another user opens a modal dialog (`role="dialog"`, `aria-modal="true"`, `bg-slate-900/40` backdrop) with `Cancel` and a red `Deactivate account` confirmation button (`bg-red-700 hover:bg-red-800`).

## Typography & Spacing

- Font stack: Tailwind default sans-serif (`ui-sans-serif, system-ui, sans-serif`) with `antialiased`; monospace (`font-mono`) for request IDs (`#XXXXXX`).
- Page title: `text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px] sm:leading-9`
- Subtitle: `text-sm leading-relaxed text-slate-600`
- Form labels: `text-xs font-medium text-slate-600`
- Control height: `h-9 rounded-lg` across inputs, selects, and primary/secondary toolbar buttons.
- Card containers: `rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03]`

## Layout & Accessibility

- **App Shell:** Fixed `w-60` left sidebar on desktop (`lg:`), collapsible focus-trapped slide-over drawer on mobile/tablet, sticky `h-14` top header with theme toggle (`ThemeToggle`) and account dropdown (`UserMenu`), and `max-w-6xl` main content area (`px-4 py-6 sm:px-6 sm:py-8 lg:px-8`).
- **Keyboard & Screen Readers:** Include a `#main-content` skip link, `aria-current="page"` on active navigation links, `inert` + `aria-hidden` on closed mobile drawers, `Escape` dismissal for menus/drawers, `role="alert"` on error panels, and `aria-live="polite"` on loading and pagination summaries.
- **Icons:** Use lightweight inline SVGs (`src/components/icons.tsx`) rather than external icon packages.

## Night Mode & Ambient Canvas

- **Class-Based Theme Variant:** Tailwind v4 uses `@custom-variant dark (&:where(.dark, .dark *));` in `frontend/src/index.css`, toggled on `<html>` via `useTheme` (defaulting to `prefers-color-scheme: dark`, persisted under `localStorage` key `service_desk_theme`, and applied pre-render in `index.html` to prevent light-mode flash).
- **Dark Surfaces & Borders:** Canvas `dark:bg-slate-950`, primary cards/sidebar/header `dark:bg-slate-900` (`dark:bg-slate-900/85` on sticky header), input wells `dark:bg-slate-950/70`, borders `dark:border-slate-800` / `dark:border-slate-700`, and subtle midnight radial glow.
- **Dark Text & Badges:** Primary text `dark:text-slate-100` / `dark:text-white`, muted labels `dark:text-slate-400`, and low-glare translucent badge fills (`dark:bg-*-950/60 dark:text-*-300 dark:ring-*-800/80`).
- **Daylight Sky vs Night Starfield:** Decorative `<AmbientStars />` (`aria-hidden="true"`, `pointer-events-none`) adapts to the active mode: in Day/Light mode (`dark:hidden`), it renders warm sunlight halos and drifting soft sky wisps (`sky-float`) with zero stars; in Night mode (`hidden dark:block`), it switches to drifting and twinkling stars (`star-drift`, `star-twinkle` in `frontend/src/index.css`) paired with `backdrop-blur` glass surfaces. All decorative motion is disabled when `@media (prefers-reduced-motion: reduce)` matches.
