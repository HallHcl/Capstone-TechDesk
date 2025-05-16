# Frontend Guidelines — Capstone-TechDesk

Project-specific UI standard for **TechDesk IT Support Portal**. This file takes precedence over global defaults for all frontend work in this repository.

---

## 1. Stack & Build Constraints

| Area | Current Stack |
|---|---|
| Framework | React 19 (`react-scripts` 5 / CRA), JavaScript (`.jsx` / `.js`) |
| Routing | `react-router-dom` v7 |
| Styling | Tailwind CSS v4 via `postcss-cli` (`frontend/src/styles/tailwind.input.css` → `frontend/src/styles/tailwind.generated.css`) |
| HTTP & Auth | `axios` + `jwt-decode` (`localStorage.authToken`) |
| E-book Reader | `react-pageflip`, `html2canvas`, `jspdf` |
| Tests | Jest via `react-scripts test` |

### Critical Build Rules
1. **Explicit Tailwind `@source` registration**: `frontend/src/styles/tailwind.input.css` uses `@import "tailwindcss/utilities.css" source(none);`. Every new `.jsx` file that uses Tailwind utilities **must** be added as `@source "../pages/..."` or `@source "../components/..."` in `frontend/src/styles/tailwind.input.css`, and deleted files must be removed.
2. **Never use `rounded-full`**: Tailwind v4 compiles `rounded-full` to `calc(infinity * 1px)`, which fails CRA 5's CSS Minimizer (`postcss-calc` lexical error) during `npm run build`. Always use `rounded-[9999px]` (pills/dots) or `rounded-[50%]` (circles/spinners).
3. **No unapproved packages**: Reuse installed dependencies before proposing any new library. Never use `--force` or `--legacy-peer-deps`.

---

## 2. Design Tokens & Visual Identity

Light-first corporate IT portal (Pink fascia + Deep Navy accents on neutral off-white canvas). Defined in `frontend/src/styles/tailwind.input.css`:

| Token | Value | Usage |
|---|---|---|
| `bg-canvas` | `#f5f6fa` | Page background, subtle wells, table header rows |
| `bg-surface` | `#ffffff` | Cards, forms, panels, inputs |
| `border-line` | `#e2e5ee` | 1px container borders and dividers |
| `brand` / `brand-hover` / `brand-soft` | `#d8006c` / `#b5005b` / `#fdf2f8` | Primary CTA buttons, active category pills, focus rings |
| `navy` / `navy-hover` / `navy-soft` | `#2d266b` / `#211c52` / `#eef0fa` | Page headings (`h1`, `h2`), secondary primary actions, neutral active tabs |
| `ink` / `ink-muted` | `#181826` / `#5c6073` | Body copy, labels / helper text, metadata |
| Header Fascia | `#fa4786` + `#002f6c` wedge | Top navigation shell in `Layout.jsx` and `NavbarAdmin.jsx` |

### Typography & Spacing
- Font stack: `"Noto Sans Thai", "Inter", "Segoe UI", system-ui, sans-serif` (from `frontend/src/styles/index.css`).
- Page title (`h1`): `text-2xl font-bold tracking-tight text-navy` (or `sm:text-3xl`).
- Section title (`h2`): `text-base font-bold text-navy` (inside cards) or `text-xl font-bold text-navy`.
- Body & inputs: `text-sm text-ink`. Labels & badges: `text-xs font-semibold`.
- Counts, dates, and page numbers: add `tabular-nums`.
- Standard container card: `rounded-xl border border-line bg-surface p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]`.
- Standard input/textarea: `w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20`.

---

## 3. Layout Shells & Page Widths

- **Public & User Pages** (`/`, `/ebooks`, `/ebooks/:id`, `/news`, `/user-dashboard`): wrap in `Layout.jsx` (`frontend/src/components/layout/Layout.jsx`).
- **Admin Pages** (`/admin-dashboard`, `/admin/ebooks`): wrap route in `ProtectedRoute` (`allowedRoles={['admin']}`) and page content in `NavbarAdmin.jsx` (`frontend/src/components/layout/NavbarAdmin.jsx`).
- **Page widths**:
  - Standard list / dashboard / catalog: `mx-auto max-w-[1200px] px-4 py-8 sm:px-6`.
  - Forms & editors: center with `mx-auto max-w-4xl` (or `max-w-3xl`).
  - Flipbook Reader: `mx-auto max-w-[1440px]` (owned by `ManualFlipbookReader.jsx`).
- **Responsive**: No horizontal page overflow at `360px`; wrap wide tables in `overflow-x-auto`.

---

## 4. Shared Components & Helpers

Reuse existing components instead of duplicating logic:

| File | Responsibility |
|---|---|
| `frontend/src/components/layout/Layout.jsx` | Public/User header, marquee ticker, mobile drawer |
| `frontend/src/components/layout/NavbarAdmin.jsx` | Admin header (`Home`, `Dashboard`, `จัดการ E-book`) and mobile drawer |
| `frontend/src/components/auth/ProtectedRoute.jsx` | JWT expiry and role guard for `/user-dashboard`, `/admin-dashboard`, `/admin/ebooks` |
| `frontend/src/components/common/StatusBadge.jsx` | Ticket status pill colors (`WAIT FOR ASSET`, `WORK IN PROGRESS`, etc.) |
| `frontend/src/components/common/ManualFlipbookReader.jsx` | Interactive flipbook, searchable TOC, PDF export |
| `frontend/src/services/api.js` | Shared `API_BASE` URL |
| `frontend/src/services/ebookApi.js` | `resolveMediaUrl()` and all E-book public/admin API calls |

---

## 5. UI Copy, Interactions & Accessibility

- **Language**: Thai for user-facing labels, messages, and headings; keep standard technical terms in English (`Ticket`, `E-book`, `Category`, `Branch Code`, `AnyDesk`, `PDF`, `Admin Dashboard`).
- **No emojis** in new UI components, buttons, or headings. Use inline monochrome SVGs (`aria-hidden="true"` when decorative).
- **No `window.confirm()` or `window.alert()`**: Use inline two-step confirmation (`ลบ` → `ยืนยันลบ? [ลบเลย] [ยกเลิก]`) and dismissible status/error banners (`role="status"` / `role="alert"`).
- **All 3 async states**: Every API-driven view must render explicit **Loading**, **Empty** (with next action or clear-filter button), and **Error** (with retry action) states.
- **Accessibility**:
  - Associate every `<label htmlFor="...">` with its input `id`.
  - Icon-only or short directional buttons (`ขึ้น`, `ลง`, close `×`) must include descriptive `aria-label`.
  - Keep visible focus rings (`focus:ring-2 focus:ring-brand/20` or `focus-visible:ring-2`).
  - Mark required fields in the label (`*`), never by color alone.
- **Auth handling**: On HTTP `401` from protected endpoints, clear `authToken` and `decodedToken` from `localStorage` and redirect to `/login`.

---

## 6. Verification Checklist (Before Done)

Run from `frontend/`:
1. `CI=true npm test` — all Jest test suites pass (also rebuilds `tailwind.generated.css` via `pretest`).
2. `CI=true npm run build` — production build succeeds with zero CSS minimizer or ESLint errors.
3. Confirm every new `.jsx` file is registered in `frontend/src/styles/tailwind.input.css` and uses `rounded-[9999px]` instead of `rounded-full`.
