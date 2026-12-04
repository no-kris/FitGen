# Specification: Redesign Phase 1 — Visual Foundation (Tokens, Typography, Utility Fixes & Motion)

**Run ID:** `redesign-phase-1-2026-12-04`
**Source Plan:** `REDESIGN_PLAN.md` (lines 1–93, Phase 1)
**Scope:** Visual foundation only — matte obsidian tokens, bundled offline typography, crisp geometry, CSS utility fixes, subtle non-glow motion with reduced-motion fallbacks, and `index.html` metadata. No Phase 2–5 component refactors.

---

## 1. Cosmetic-Only & ADR-006 Declaration

- **Classification:** **Purely cosmetic / visual foundation.**
- **Zero behavioral impact:** No changes to React component logic, hooks, contexts, state management, persisted Firestore/`localStorage` data shapes, or `api/` endpoints.
- **Zero component JSX / copy / ARIA impact:** No files under `src/components/` or `src/features/` are modified in Phase 1. No visible text copy, button labels, `aria-*` attributes, or roles change.
- **Existing test suite impact:** **None.** No existing Vitest / React Testing Library tests assert `index.html` `<title>`, CSS token values, or `@fontsource/*` imports in `src/main.tsx`.
- **ADR-006 Verdict:** **Skip `tester` (Stages 3, 4, and 7)** per `.memory/projects/decisions/006-skip-tester-for-ui-theme-refactors.md`. Route as:
  `ui` → Human Gate → Prerequisite (`npm install` font packages) → `implementer` + `styler` → `verifier` (runs full `npm run typecheck`, `npx eslint src api tests`, `npm test`, `npm run build` + offline font asset check) → `reviewer` → Post-run doc sync (`.memory/knowledge/design-system.md`).

---

## 2. Bundled Local Fonts (Offline Capacitor iOS Support)

### Current State Audit
- `package.json`: No `@fontsource/*` packages are installed.
- `index.html`: No external `<link>` Google Fonts tags exist (do not add any).
- `public/`: Contains only `/vite.svg` (no `public/fonts/` directory).
- `tsconfig.json`: Already includes `"types": ["vite/client", "node"]`, which types `.css` side-effect imports cleanly for `tsc --noEmit`.

### Packages & Exact Weight Imports
Install these three runtime font packages (Vite bundles referenced `.woff2` files into `dist/assets/`, which `npx cap sync` copies into the iOS bundle for 100% offline rendering):

| Package | Font Family | Weights Imported (`src/main.tsx`) | Verified Available Weights |
|---|---|---|---|
| `@fontsource/space-grotesk` | `"Space Grotesk"` | `400`, `500`, `600`, `700` | `300`–`700` |
| `@fontsource/inter` | `"Inter"` | `400`, `500`, `600`, `700` | `100`–`900` |
| `@fontsource/jetbrains-mono` | `"JetBrains Mono"` | `400`, `500`, `600`, `700` | `100`–`800` |

> **Weight-200 note:** `.timer-hero` in `src/css/index.css` currently specifies `font-weight: 200`. It safely falls back to `400` in Phase 1 until Phase 4 upgrades the rest timer readout to `JetBrains Mono` (`600`/`700`). Do not import `200.css` to avoid unnecessary font asset bloat.

### Prerequisite (`npm install` — Human / Primary Agent)
Because subagents run in a network-isolated sandbox and should not hand-edit lockfiles, the **human or primary agent** must install the packages before Stage 5 (`implementer`) runs:

```bash
npm install @fontsource/space-grotesk @fontsource/inter @fontsource/jetbrains-mono
```

Confirm all 12 CSS entry files exist in `node_modules/@fontsource/{space-grotesk,inter,jetbrains-mono}/{400,500,600,700}.css` before dispatching `implementer`.

### `src/main.tsx` Changes (`implementer`)
Add the 12 `@fontsource/*` weight imports **above** `import "./css/index.css";` so `@font-face` rules register before global styles:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import "./css/index.css";
import App from "./App";
```

---

## 3. `:root` Design Tokens (`src/css/utils.css` — `styler`)

### Target `:root` Block
Replace the existing `:root` block in `src/css/utils.css` with the exact Locked Design Tokens from `REDESIGN_PLAN.md` while preserving Capacitor iOS safe-area tokens (`--safe-top`, `--safe-bottom`, `--nav-height`) and backwards-compatible `--bg-muted`:

```css
:root {
  /* Surfaces */
  --bg-app: #0a0a0b;
  --bg-card: #141416;
  --bg-elevated: #1c1c1f;
  --bg-input: #0d0d0f;
  --bg-nav: rgba(17, 17, 19, 0.92);
  --bg-muted: #1c1c1f;

  /* Borders */
  --border-color: #262629;
  --border-subtle: #1d1d20;
  --border-highlight: #f59e0b;

  /* Text */
  --text-main: #f4f4f5;
  --text-secondary: #d4d4d8;
  --text-muted: #9ca3af;
  --text-dark: #18181b;

  /* Accents & Tints */
  --primary: #f59e0b;
  --primary-hover: #d97706;
  --primary-rgb: 245, 158, 11;
  --primary-tint: rgba(245, 158, 11, 0.12);
  --success: #10b981;
  --success-tint: rgba(16, 185, 129, 0.12);
  --success-border: rgba(16, 185, 129, 0.28);
  --danger: #ef4444;
  --danger-tint: rgba(239, 68, 68, 0.12);
  --danger-border: rgba(239, 68, 68, 0.3);

  /* Geometry */
  --radius: 10px;
  --radius-sm: 8px;
  --radius-pill: 999px;

  /* Capacitor iOS Safe Areas & Chrome */
  --safe-top: 3rem;
  --safe-bottom: 4.2rem;
  --nav-height: 6.5rem;

  /* Typography */
  --font-display: "Space Grotesk", system-ui, sans-serif;
  --font-family-main: "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}
```

### Legacy Token & Contrast Compatibility Audit
All existing CSS rules in `src/css/index.css` and `src/css/utils.css` were audited against these updated values:

| Legacy / Existing Usage | New Resolved Pairing | Contrast Ratio / Compatibility |
|---|---|---|
| `--bg-muted` (`.btn-muted`, `.bg-muted`, `WeekSelector` inactive tab) | `#1c1c1f` with `--text-muted` (`#9ca3af`) or `--primary` (`#f59e0b`) | 6.4:1 (AA+) / 8.2:1 (AAA). Safe alias preserved. |
| `.card` (`--bg-card` + `--text-main` / `--text-muted`) | `#141416` with `#f4f4f5` / `#9ca3af` | 16.8:1 (AAA) / 7.0:1 (AAA). |
| `.btn-primary` (`--primary` + `--text-dark`) | `#f59e0b` with `#18181b` | 8.7:1 (AAA — improved from 6.9:1). |
| `.btn-danger` (`--danger` + `--text-dark`) | `#ef4444` with `#18181b` | 4.9:1 (AA — improved from 3.9:1). |
| `.bg-success` + `.text-dark` (`WorkoutCard` completed set) | `#10b981` with `#18181b` | 7.5:1 (AAA). |
| `.input` (`--bg-input` + `--primary`) | `#0d0d0f` with `#f59e0b` | 9.5:1 (AAA). |
| `--radius` (`4px` → `10px`) | `.card`, `.alert-error`, `.btn-*`, `.bg-*`, `.modal-content`, `.input`, `.toast`, `.toast-dismiss` | Cleanly rounds existing elements without clipping (`.toast-dismiss` is `2.8rem` = 28px square). |
| `--font-family-secondary` (removed) | Zero references across `src/css/` and `src/` | Safe removal; superseded by `--font-display` and `--font-mono`. |

---

## 4. Typography Scale & Utility Classes (`src/css/utils.css` & `src/css/index.css` — `styler`)

### 4.1 New Utility Classes (`src/css/utils.css`)
Add alongside existing text/font utilities:

```css
.text-secondary {
  color: var(--text-secondary);
}

.font-medium {
  font-weight: 500;
}

.font-display {
  font-family: var(--font-display);
}

.font-mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
```

> Note: `RestTimer.tsx` already references `.font-medium`, which was previously undefined in `utils.css`; adding `.font-medium { font-weight: 500; }` resolves that silent miss cleanly.

### 4.2 Audited Typography Scale (`src/css/utils.css`)
Under `html { font-size: 62.5%; }` (`1rem = 10px`), the legacy classes had unscaled Tailwind-like `rem` values (`0.75rem` = 7.5px, `0.875rem` = 8.75px, `1rem` = 10px) and `.text-sm` was out of order above `.text-xs`.

Every usage of `.text-xs` through `.text-4xl` across all components in `src/` was audited to ensure mobile legibility **without overflowing tight existing layouts** (such as `AuthModal` mode links, `LogsScreen` single-row metadata, and `ActiveWorkout`'s 3-button `Cancel | Save | Discard` modal footer on `375px` viewports prior to Phases 2–5).

Replace lines 64–94 of `src/css/utils.css` with this strictly monotonic, ordered scale:

| Class | Old Value (px) | New Value (px) | Verified Existing Screen Usage |
|---|---|---|---|
| `.text-xs` | `0.75rem` (7.5px) | **`1.1rem`** (11px) | `AuthModal` mode links (`CREATE ACCOUNT` / `FORGOT PASS?`) — now readable and still fits one row on 375px; ready for Phase 2–5 telemetry labels. |
| `.text-sm` | `0.875rem` (8.75px) | **`1.2rem`** (12px) | Captions, pill badges, secondary metadata. |
| `.text-base` | `1rem` (10px) | **`1.3rem`** (13px) | `Schedule` reps (`3x10`), `WorkoutCard` prescription, `LogsScreen` duration/date row, `ProfileDetailsCard` subtitle, compact Retry buttons — legible without wrapping single-row headers. |
| `.text-lg` | `1.25rem` (12.5px) | **`1.4rem`** (14px) | Body copy, form labels, descriptions, modal copy, CTA buttons (incl. `ActiveWorkout` 3-button row) — comfortable mobile body size without horizontal overflow. |
| `.text-xl` | `1.5rem` (15px) | **`1.6rem`** (16px) | `Modal` titles, `Schedule` day names, `ActiveWorkout` header timer, `ProfileSetupForm` step headers & Back/Next buttons. |
| `.text-2xl` | `2rem` (20px) | **`2rem`** (20px) | `Coach Logs`, `Setup`, `DATA LOGS`, `ProfileDetailsCard` goal heading, existing `AccountActionsSection` buttons — preserved at 20px. |
| `.text-3xl` | `3rem` (30px) | **`2.6rem`** (26px) | `PlanDashboardContent` program name, `DayDetailModal` day name — composed mobile heading size that reduces awkward wrapping on long AI titles. |
| `.text-4xl` | `4rem` (40px) | **`3.6rem`** (36px) | `WelcomeScreen` `FitGen.AI` hero wordmark — balanced presence on 375px/390px screens. |

### 4.3 Existing Utility Bug Fixes (`src/css/utils.css`)
1. **Symmetric vertical padding on `.py-1` and `.py-2`** (fixes vertical asymmetry on `Schedule.tsx` Settings/Play buttons and `DayDetailModal.tsx` Swap button):
   ```css
   .py-1 {
     padding-top: 0.4rem;
     padding-bottom: 0.4rem;
   }

   .py-2 {
     padding-top: 0.8rem;
     padding-bottom: 0.8rem;
   }
   ```
2. **Functional `.sticky` positioning** (fixes `ActiveWorkout.tsx` sticky header):
   ```css
   .sticky {
     position: sticky;
     top: 0;
     z-index: 20;
   }
   ```
   *(Do not add a background color to `.sticky` itself; keep it a pure positioning utility. Frosted header styling for `ActiveWorkout` belongs to Phase 4.)*

### 4.4 Global `body` Typography & Surface Defaults (`src/css/index.css`)
Update `body` in `src/css/index.css` (lines 13–19) to establish matte canvas backing (prevents iOS overscroll white flash), legible base font sizing for unclassed copy (e.g., `WorkoutCard` exercise notes), and crisp font smoothing:

```css
body {
  font-family: var(--font-family-main);
  font-size: 1.4rem;
  line-height: 1.5;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
  background-color: var(--bg-app);
  color: var(--text-main);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

---

## 5. Subtle Non-Glow Motion & Reduced-Motion Fallbacks (`src/css/animations.css` & `src/css/index.css` — `styler`)

### 5.1 Keyframes & Animation Utility Classes (`src/css/animations.css`)
- **Keep existing keyframes untouched** so zero current references break: `@keyframes pulse`, `@keyframes rotate`, `@keyframes toastSlideIn`.
- **Add `@keyframes fadeIn`** (also fixes the pre-existing broken reference `.rest-timer-overlay { animation: fadeIn 0.3s ease-out; }` in `src/css/index.css`!):
  ```css
  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  ```
- **Add `@keyframes modalEnter`** (calm matte entrance: opacity + `6px` vertical ease, `0.18s ease-out`):
  ```css
  @keyframes modalEnter {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  ```
- **Add opt-in utility classes** for Phase 2+ consumers:
  ```css
  .animate-fade-in {
    animation: fadeIn 0.18s ease-out;
  }

  .animate-modal-enter {
    animation: modalEnter 0.18s ease-out;
  }
  ```

### 5.2 Zero-Glow Enforcement on `.logo-icon` (`src/css/index.css`)
Remove the neon drop-shadow halo from `.logo-icon` (lines 249–253 of `src/css/index.css`) to satisfy the non-negotiable zero-glow guardrail immediately in Phase 1 while keeping the class valid until Phase 3 replaces the Welcome emblem:

```css
.logo-icon {
  animation: pulse 2s infinite;
  background-color: transparent;
}
```

### 5.3 `@media (prefers-reduced-motion: reduce)` Cascade-Safe Architecture
> **Cascade constraint:** Because `src/css/index.css` imports `./animations.css` at line 2, any selector in `animations.css` precedes component rules in `index.css`. Therefore, reduced-motion overrides for rules defined in `utils.css` and `animations.css` live at the bottom of `src/css/animations.css`, while reduced-motion overrides for component classes declared in `src/css/index.css` live at the bottom of `src/css/index.css` — guaranteeing source-order precedence without `!important`.

- **Bottom of `src/css/animations.css`:**
  ```css
  @media (prefers-reduced-motion: reduce) {
    html {
      scroll-behavior: auto;
    }

    .animate-fade-in,
    .animate-modal-enter {
      animation: none;
    }
  }
  ```
- **Bottom of `src/css/index.css`** (extending lines 426–430):
  ```css
  @media (prefers-reduced-motion: reduce) {
    .toast,
    .rest-timer-overlay,
    .logo-icon,
    .modal-overlay,
    .modal-content {
      animation: none;
    }
  }
  ```
- **Essential progress indicator exception:** `.animate-spin` (used on `Loader2` spinners during cloud syncs, plan generation, saves, and deletes) is intentionally retained as an essential async activity indicator so users still perceive active pending work. All decorative and entrance motion (`pulse`, `toastSlideIn`, `fadeIn`, `modalEnter`, smooth scroll) is disabled under `prefers-reduced-motion: reduce`.

---

## 6. `index.html` Updates (`implementer`)

Update `/workspace/index.html`:
1. Change `<title>fit-gen-v2</title>` to `<title>FitGen.AI</title>`.
2. Add `<meta name="theme-color" content="#0a0a0b" />` inside `<head>`.
3. Preserve `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=0, viewport-fit=cover" />`, `<link rel="icon" ... />`, and `<script type="module" src="/src/main.tsx"></script>` unchanged for Capacitor iOS compatibility.
4. Do NOT add external CDN font `<link>` tags.

Target `index.html`:
```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=0, viewport-fit=cover"
    />
    <meta name="theme-color" content="#0a0a0b" />
    <title>FitGen.AI</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

---

## 7. `.memory/knowledge/design-system.md` Sync (Out-of-Band / Human or Primary Agent)

### Role Permission Boundary
Per `AGENTS.md`:
- Subagents (`implementer`, `styler`, `verifier`, `reviewer`) **MUST NOT write to `.memory/`**.
- Keep out-of-band doc edits deferred until the orchestrated run completes (post-Stage 10) so Stage 8/10 diff audits stay strictly scoped to product files.

### Exact Sync Checklist for Human / Primary Agent Post-Run
Update `.memory/knowledge/design-system.md` to reflect Phase 1's implemented ground truth:
1. **Visual Direction & Guardrails (add to Section 1):**
   - Matte obsidian + precision amber palette; **zero glow** (no neon halos, radial blobs, or drop-shadow glows on buttons, icons, or rings).
   - **Uniform 4-sided card borders:** `1px solid var(--border-color)` on all four sides (no thick colored left/side accent rails, no full-card green background washes).
   - **Surgical amber discipline:** Solid `--primary` reserved for primary focal actions/active indicators; quiet tinted pills (`--primary-tint`, `--success-tint`, `--danger-tint`) for secondary badges.
   - **Offline-first bundled fonts:** `@fontsource/space-grotesk`, `@fontsource/inter`, and `@fontsource/jetbrains-mono` (`400/500/600/700`) imported in `src/main.tsx` before `./css/index.css`.
2. **Section 2 — Root Design Tokens (`:root`):**
   - Replace the Color Palette and Layout & Sizing tables with the full Locked Design Tokens table from Section 3 of this spec (Surfaces, Borders, Text, Accents & Tints, Geometry `--radius: 10px`, `--radius-sm: 8px`, `--radius-pill: 999px`, Safe Areas, and Typography tokens). Remove obsolete `--font-family-secondary`.
3. **Section 3 — Typography & Unit Scaling:**
   - Replace the old scale list with the audited monotonic scale (`1.1rem` `.text-xs` through `3.6rem` `.text-4xl`), `body` default `1.4rem` (14px), and the three font families (`--font-display`, `--font-family-main`, `--font-mono`).
   - Document `.font-display`, `.font-mono` (includes `tabular-nums`), and `.tabular-nums`.
4. **Section 4 — Class Organization & Placement:**
   - Document fixed/new utilities in `utils.css` (`.text-secondary`, `.font-medium`, `.font-display`, `.font-mono`, `.tabular-nums`, symmetric `.py-1`/`.py-2`, `.sticky` with `top: 0; z-index: 20;`).
   - Document motion keyframes (`fadeIn`, `modalEnter`, `toastSlideIn`, `pulse`, `rotate`), utility classes (`.animate-fade-in`, `.animate-modal-enter`), and the `@media (prefers-reduced-motion: reduce)` cascade split across `animations.css` and `index.css`.

---

## 8. Role Assignment & Strict Phase 1 Boundaries

| Role | Permitted Files | Exact Responsibilities | Strictly Out of Scope |
|---|---|---|---|
| **Human / Primary Agent (Pre-Stage 5)** | `package.json`, `package-lock.json` | Run `npm install @fontsource/space-grotesk @fontsource/inter @fontsource/jetbrains-mono` | Editing CSS or TSX files |
| **`implementer`** | `src/main.tsx`, `index.html` | Add 12 `@fontsource/*` imports above `./css/index.css` in `src/main.tsx`; update `<title>` to `FitGen.AI` and add `<meta name="theme-color" content="#0a0a0b" />` in `index.html` | Editing `src/css/*`, feature/UI `.tsx` components, tests, `package.json`, or `.memory/*` |
| **`styler`** | `src/css/utils.css`, `src/css/animations.css`, `src/css/index.css` | Update `:root` tokens, typography scale, utility additions/fixes in `utils.css`; add `fadeIn`, `modalEnter`, utility classes & reduced-motion rules in `animations.css`; update `body` defaults, remove `.logo-icon` glow, and extend bottom reduced-motion block in `index.css` | Editing `.tsx`/`.ts`, `index.html`, `package.json`, `.memory/*`, or pulling in Phase 2–5 component restyles (buttons, inputs, modals, frosted bottom nav, cards, timer ring) |
| **`tester`** | *(Skipped)* | **Skipped per ADR-006** (pure visual foundation, zero behavioral/copy/ARIA changes) | Do not add CSS/class-name unit tests |
| **`verifier`** | *(Read-only)* | Run `npm run typecheck`, `npx eslint src api tests`, `npm test`, `npm run build`, and verify bundled `.woff2` font files appear in `dist/assets/` | Editing any files |
| **Human / Primary Agent (Post-Stage 10)** | `.memory/knowledge/design-system.md` | Sync design-system docs per Section 7 | Doing so before Stage 10 completes (keep diff audit clean) |

---

## 9. Acceptance Criteria (Accessibility, Visual & Technical)

1. **Offline Bundled Fonts:** `npm run build` succeeds and `dist/assets/` includes bundled `.woff2` font assets for `space-grotesk`, `inter`, and `jetbrains-mono` with zero external CDN requests in `index.html` or CSS.
2. **Locked Palette & Geometry:** All 29 locked `:root` tokens (plus preserved `--safe-top`, `--safe-bottom`, `--nav-height`) match `REDESIGN_PLAN.md` verbatim in `src/css/utils.css`; no hardcoded hex colors are introduced outside `:root`.
3. **Typography & Contrast:**
   - `.text-xs` through `.text-4xl` form a strictly monotonic, legible scale (`1.1rem` to `3.6rem` under `62.5%` root font size) with zero horizontal overflow on existing screens at `375×667` and `390×844` mobile viewports.
   - `.font-display`, `.font-mono` (with `tabular-nums`), `.tabular-nums`, `.text-secondary`, and `.font-medium` are available in `src/css/utils.css`.
   - Foreground/background token pairings meet WCAG AA (≥ 4.5:1) or AAA (≥ 7:1).
4. **Utility Fixes:** `.py-1` sets both top/bottom `0.4rem`, `.py-2` sets both top/bottom `0.8rem`, and `.sticky` sets `position: sticky; top: 0; z-index: 20;`.
5. **Zero-Glow & Reduced Motion:**
   - `.logo-icon` has no `drop-shadow` glow.
   - `@keyframes fadeIn` and `@keyframes modalEnter` exist in `src/css/animations.css`.
   - When `prefers-reduced-motion: reduce` is enabled, `html` smooth scrolling and all non-essential animations (`.toast`, `.rest-timer-overlay`, `.logo-icon`, `.modal-overlay`, `.modal-content`, `.animate-fade-in`, `.animate-modal-enter`) resolve to `animation: none` / `scroll-behavior: auto` without being overridden by later rules in `index.css`.
6. **HTML & Capacitor iOS Metadata:** `index.html` sets `<title>FitGen.AI</title>`, includes `<meta name="theme-color" content="#0a0a0b" />`, and preserves `viewport-fit=cover` unchanged.
7. **Quality Gates:** `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit `0` with zero new warnings or skipped tests.
