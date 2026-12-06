# FitGen Visual Redesign Plan

A pure-appearance visual upgrade (plus larger multi-line text boxes with a shared 500-character cap) for `fit-gen-v2`, split into five independent phases. Each phase preserves all existing functionality, data shapes, accessibility attributes, and Capacitor iOS safe areas while elevating the app from flat dark mode to a **calm, matte, precision-crafted** mobile interface.

| Phase | Goal | Status | Primary Scope |
|---|---|---|---|
| 1 | Visual foundation: matte tokens, typography, CSS utility fixes & subtle motion | Done | `src/css/`, `package.json` (fonts), `index.html`, `.memory/knowledge/design-system.md` |
| 2 | Core UI primitives & app chrome (buttons, inputs/textareas, modals, frosted bottom nav) | Done | `src/css/index.css`, `src/shared/inputLimits.ts`, `TextArea.tsx` (or `TextInput.tsx`), `Layout.tsx`, `Modal.tsx`, `NavIcon.tsx`, `SyncStatusBanner.tsx` |
| 3 | Calm Welcome screen, Auth modal & Onboarding wizard polish (incl. 500-char multi-line constraints/priorities) | Done | `WelcomeScreen.tsx`, `AuthModal.tsx`, `ProfileSetupForm.tsx`, `DisplayStep.tsx`, `InputStep.tsx`, `Slider.tsx` |
| 4 | Core workout loop: Plan Dashboard, Active Workout, Rest Timer ring & 500-char multi-line Weekly Report | In Progress (4A done) | `PlanDashboardContent.tsx`, `WeekSelector.tsx`, `Schedule.tsx`, `ActiveWorkout.tsx`, `WorkoutCard.tsx`, `RestTimer.tsx`, `FeedbackModal.tsx` |
| 5 | History & Profile polish (`LogsScreen`, `ProfileDetailsCard`, `AccountActionsSection`, 500-char `ReportIssueModal`) | Pending | `LogsScreen.tsx`, `ProfileDetailsCard.tsx`, `AccountActionsSection.tsx`, `ReportIssueModal.tsx` |

---

## Visual Direction & Non-Negotiable Guardrails

- **Matte obsidian + precision amber:** Deep matte surfaces (`#0a0a0b` canvas, `#141416` cards, `#1c1c1f` elevated controls) separated by uniform `1px` hairline borders (`#262629`) and generous spacing.
- **Zero glow:** No neon halos, no radial light auras/blobs, no drop-shadow glow on buttons, icons, or progress rings, and no background grid noise.
- **Uniform borders on cards:** Every card uses an identical `1px solid var(--border-color)` border on all four sides — **no thick colored left/side accent rails** on cards and **no full-card green background washes**.
- **Calm, composed tone:** Avoid aggressive all-caps shouting on headings and primary buttons (prefer clean title case like `FitGen.AI`, `Initialize Account`, `Coach Logs`, `Monday`, `Finish`, `Skip Rest`). Reserve uppercase monospace (`JetBrains Mono`) for quiet telemetry and micro-labels (`WK 2 / 4`, `2 OF 4 DONE`, `SET / LBS / REPS`, `RESTING`).
- **Surgical amber discipline:** Use solid `--primary` (`#f59e0b`) only for the primary focal action or active indicator on a screen (primary CTA, active week tab, progress fill, focused input border, active `Play` button). Keep secondary badges quiet dark-tinted pills.
- **Single-source-of-truth 500-char limit for free-form text boxes:** Export `MAX_TEXT_INPUT_LENGTH = 500` (in `src/shared/inputLimits.ts`) and use it across all multi-line text boxes (`Constraints`, `Priorities`, `Weekly Check-in Feedback`, and `File Report`). This stays safely within existing backend validation (`500` chars for `exclusions`/`priorities` in `api/_requestFieldValidators.ts`, `1000` chars server ceiling for `feedback` in `api/_validateGenerateWeekBody.ts` — left at `1000` for backwards compatibility with older iOS builds; Upstash Redis only stores rate-limit counters and does not store prompt text).
- **No data-shape or API breaking changes:** Zero changes to Firestore schemas, `localStorage` drafts, API contracts, hooks, or state management.
- **Strict `design-system.md` compliance:**
  - Plain global CSS in `src/css/` only (no Tailwind, CSS Modules, or component-level CSS imports).
  - **No inline `style={{ ... }}`** on JSX elements. Use native `<progress value={...} max={...} className="progress-bar" />` for horizontal progress bars and SVG presentation attributes (`strokeDasharray`, `strokeDashoffset`) on `<circle>` for the circular `RestTimer` ring.
  - Maintain Capacitor iOS safe areas (`--safe-top`, `--safe-bottom`, `--nav-height`) and minimum `4.4rem` (44px) tap targets.
- **Test stability:** Prefer CSS `text-transform` adjustments over changing copy where tests match exact button labels, or update matching tests cleanly via `tester` if any copy/structure intentionally changes.

---

## Locked Design Tokens Reference

Target `:root` palette and geometry in `src/css/utils.css`:

| Category | Token | Target Value | Usage |
|---|---|---|---|
| **Surfaces** | `--bg-app` | `#0a0a0b` | App background canvas |
| | `--bg-card` | `#141416` | Uniform matte cards & modals |
| | `--bg-elevated` | `#1c1c1f` | Secondary buttons, inactive week tabs, icon buttons |
| | `--bg-input` | `#0d0d0f` | Recessed text & number inputs |
| | `--bg-nav` | `rgba(17, 17, 19, 0.92)` | Frosted bottom navigation & sticky headers |
| | `--bg-muted` | `#1c1c1f` | Muted surfaces (backwards-compatible alias) |
| **Borders** | `--border-color` | `#262629` | Uniform `1px` card, modal, and input borders |
| | `--border-subtle` | `#1d1d20` | Row dividers and inner separators |
| | `--border-highlight` | `#f59e0b` | Focused inputs and active selections |
| **Text** | `--text-main` | `#f4f4f5` | Primary headings & readable copy |
| | `--text-secondary` | `#d4d4d8` | Body notes & secondary content |
| | `--text-muted` | `#9ca3af` | Subtitles, metadata, placeholders |
| | `--text-dark` | `#18181b` | High-contrast text on solid amber/emerald fills |
| **Accents & Tints** | `--primary` | `#f59e0b` | Primary CTA, active tab, progress fill, focus ring |
| | `--primary-hover` | `#d97706` | Active/pressed amber shade |
| | `--primary-rgb` | `245, 158, 11` | Channel values for subtle tints |
| | `--primary-tint` | `rgba(245, 158, 11, 0.12)` | Quiet `WK 2 / 4` pill & selected toggle fill |
| | `--success` | `#10b981` | Checkmarks, completed badges |
| | `--success-tint` | `rgba(16, 185, 129, 0.12)` | Quiet `Done` pill & completed set row fill |
| | `--success-border` | `rgba(16, 185, 129, 0.28)` | Subtle completed set row border |
| | `--danger` | `#ef4444` | Errors, destructive icon/text accents |
| | `--danger-tint` | `rgba(239, 68, 68, 0.12)` | Understated trash button & alert background |
| | `--danger-border` | `rgba(239, 68, 68, 0.30)` | Outlined danger controls & alert borders |
| **Geometry** | `--radius` | `10px` | Cards, modals, primary buttons |
| | `--radius-sm` | `8px` | Inputs, week tabs, icon buttons, set rows |
| | `--radius-pill` | `999px` | Status badges, rep chips, progress tracks |
| **Typography** | `--font-display` | `"Space Grotesk", system-ui, sans-serif` | Brand wordmark, screen & card headings |
| | `--font-family-main` | `"Inter", system-ui, -apple-system, sans-serif` | Default body & controls |
| | `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` | Timers, `WK 2/4`, `E1`, sets/reps, weights |

---

## Phase 1: Visual Foundation (Tokens, Typography, Utility Fixes & Motion)

**Goal:** Establish the matte obsidian palette, bundled offline typography, crisp geometry, and clean utility classes before touching individual screens.

- [x] Bundle local fonts for offline Capacitor iOS support (install `@fontsource/space-grotesk`, `@fontsource/inter`, and `@fontsource/jetbrains-mono` — importing only needed weights `400/500/600/700` in `src/main.tsx` — or host `.woff2` files in `public/fonts/`).
- [x] Update `:root` tokens in `src/css/utils.css` with the Locked Design Tokens above (`--bg-app`, `--bg-card`, `--bg-elevated`, `--bg-input`, `--bg-nav`, `--border-color`, `--primary-tint`, `--success-tint`, `--danger-tint`, `--radius: 10px`, `--radius-sm: 8px`, `--radius-pill: 999px`, and font families).
- [x] Add typography utility classes in `src/css/utils.css`:
  - `.font-display` (`font-family: var(--font-display)`)
  - `.font-mono` (`font-family: var(--font-mono); font-variant-numeric: tabular-nums;`)
  - `.tabular-nums` (`font-variant-numeric: tabular-nums;`)
- [x] Fix existing utility quirks in `src/css/utils.css`:
  - Add missing `padding-bottom` to `.py-1` (`0.4rem`) and `.py-2` (`0.8rem`).
  - Audit and clean up `.text-xs` / `.text-sm` / `.text-base` / `.text-lg` / `.text-xl` / `.text-2xl` / `.text-3xl` / `.text-4xl` so sizes are legible under `html { font-size: 62.5% }` without breaking existing layouts.
  - Ensure `.sticky` sets `top: 0; z-index: 20;`.
- [x] Add calm, non-glow motion keyframes in `src/css/animations.css`:
  - `modalEnter` (subtle opacity + `6px` vertical ease, `0.18s ease-out`)
  - `fadeIn` (clean opacity transition)
  - Wrap all non-essential animations in `@media (prefers-reduced-motion: reduce)` fallbacks.
- [x] Update `index.html` `<title>` (`FitGen.AI`) and add `<meta name="theme-color" content="#0a0a0b" />` for iOS/web chrome consistency.
- [x] Sync `.memory/knowledge/design-system.md` with the updated token table, typography scale, and zero-glow / uniform-border rules.

**Done when:** `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` pass, fonts load offline in the production build, and existing screens render cleanly with the refined matte tokens.

---

## Phase 2: Shared UI Primitives & App Chrome

**Goal:** Upgrade shared interactive elements so every screen immediately feels crisp, responsive, and native iOS.

- [x] **Buttons (`src/css/index.css`):**
  - `.btn-primary`: solid matte `--primary`, `--text-dark`, `--radius`, crisp hover/active transitions (`background-color`, `transform: scale(0.985)` on `:active`), `min-height: 4.4rem`, zero glow.
  - `.btn-secondary`: matte `--bg-elevated` with uniform `1px solid var(--border-color)`, `--text-main`, subtle hover border lift.
  - `.btn-muted` / `.btn-icon`: clean `8px` (`--radius-sm`) surface for icon actions (`Settings`, `Play`, back button) with proper symmetric padding and `4.4rem` touch target (or `4rem` compact icon buttons inside cards where space requires).
  - `.btn-danger-subtle`: understated `--danger-tint` fill with `--danger-border` and `--danger` text/icon for inline delete actions (like removing a set or danger-zone rows), keeping `.btn-danger` for explicit modal confirmations.
  - Clear `:focus-visible` outline (`2px solid var(--primary); outline-offset: 2px;`) on all interactive controls.
- [x] **Inputs & Multi-Line Textareas (`src/css/index.css`, `src/shared/inputLimits.ts`, `src/components/ui/TextArea.tsx`):**
  - Remove permanent amber `outline: var(--primary) solid 1px` and amber text color on `.input`.
  - Style `.input` with recessed `--bg-input`, uniform `1px solid var(--border-color)`, crisp `--text-main` text, subtle `--text-muted` placeholder, `--radius-sm`, and a crisp `border-color: var(--primary)` highlight **only on `:focus` / `:focus-visible`**.
  - Add `.textarea` class extending `.input` for multi-line free-form notes (`min-height: 11rem`, `line-height: 1.5`, `padding: 1.2rem 1.4rem`, `resize: vertical`, `width: 100%`) plus `.char-counter` (right-aligned quiet `.font-mono` `1.2rem` in `--text-muted`, switching to `--primary` when `>= 90%` of limit).
  - Export `MAX_TEXT_INPUT_LENGTH = 500` in `src/shared/inputLimits.ts` (and reuse it in `api/_requestFieldValidators.ts` for `exclusions`/`priorities` while keeping `feedback` server ceiling at `1000` for backwards compatibility).
  - Create a lightweight reusable `TextArea` component (or `multiline` support in `TextInput`) supporting `label`, `rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}`, and an optional character counter (`{value.length} / {maxLength}`).
- [x] **Badges & Progress Primitives (`src/css/index.css`):**
  - `.badge`, `.badge-amber` (`--primary-tint` + `--primary`), `.badge-success` (`--success-tint` + `--success`), `.badge-muted` (`--bg-elevated` + `--text-muted`) with `--radius-pill` and `.font-mono`.
  - `.progress-bar` styling for native `<progress>` (`height: 4px`, `--border-color` track, `--primary` fill, rounded ends — zero inline styles).
- [x] **Bottom Navigation (`src/css/index.css`, `Layout.tsx`, `NavIcon.tsx`):**
  - Translucent frosted dock (`background-color: var(--bg-nav); backdrop-filter: blur(14px); border-top: 1px solid var(--border-color);`) preserving `var(--safe-bottom)`.
  - Clean `Plan` / `Logs` / `Profile` styling (refined label sizing, crisp active amber state, clean icon alignment).
- [x] **Modals & Alerts (`src/css/index.css`, `Modal.tsx`, `SyncStatusBanner.tsx`):**
  - `.modal-overlay`: `background-color: rgba(5, 5, 6, 0.72); backdrop-filter: blur(8px);`.
  - `.modal-content`: uniform `1px solid var(--border-color)`, `--radius`, `max-height: 82vh`, `animation: modalEnter 0.18s ease-out`, clean header divider and crisp close button target.
  - `.alert-error`: calm `--danger-tint` fill with `1px solid var(--danger-border)` and `--danger` text.

**Done when:** Every shared control (buttons, inputs, textareas, character counters, modals, bottom nav, banners, toasts) has clean focus/active states, uniform `1px` borders, zero glow, and all tests/lint/typecheck/build pass.

---

## Phase 3: Welcome Screen, Auth Modal & Onboarding Wizard

**Goal:** Deliver a calm, confident first impression and a smooth, modern onboarding experience.

- [x] **Welcome Screen (`WelcomeScreen.tsx`):**
  - Remove pulsing glow filter on `.logo-icon` (`drop-shadow` & `pulse` animation); frame the `Activity` waveform inside a modest matte charcoal rounded-square emblem (`--bg-card`, uniform `1px solid var(--border-color)`, `12px` radius).
  - Style `FitGen.AI` in balanced Space Grotesk title case (`FitGen` in `--text-main`, `.AI` in `--primary`) with generous vertical breathing room.
  - Replace the all-caps shouting subtitle styling with calm, readable Inter copy in `--text-muted`.
  - Position a sleek, comfortable-height matte amber `Initialize Account` button cleanly near the bottom with balanced horizontal margin.
- [x] **Auth Modal (`AuthModal.tsx`, `AuthModeSwitch.tsx`):**
  - Apply the new calm recessed `.input` styling and clean label spacing (`Email`, `Password`) with proper alignment for `.btn-show-password`.
  - Refine `AuthModeSwitch` links for crisp readability and tap spacing.
- [x] **Onboarding Wizard (`ProfileSetupForm.tsx`, `DisplayStep.tsx`, `InputStep.tsx`, `SliderStep.tsx`, `Slider.tsx`):**
  - Add a clean native `<progress value={step} max={TOTAL_STEPS} className="progress-bar" />` beneath the `Setup` / `STEP X/8` header.
  - Upgrade `.btn-toggle` / `.btn-selected` option rows into crisp matte cards (`--bg-elevated` resting, `--primary-tint` + `1px solid var(--primary)` when selected, zero glow).
  - Upgrade `InputStep.tsx` (**Constraints** & **Priorities**) from single-line `TextInput` to the larger multi-line `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}` = `500`) with a quiet `{value.length} / 500` character counter underneath.
  - Custom-style `.slider` (`-webkit-slider-runnable-track` / `-webkit-slider-thumb` & Firefox equivalents) with a clean `4px` dark track and crisp matte amber thumb, plus bold tabular value display in `SliderStep.tsx`.

**Done when:** Welcome, Auth, and all 8 Onboarding steps (including multi-line 500-char Constraints and Priorities boxes) feel calm, balanced, and cohesive with zero glow and all existing onboarding/auth tests passing.

---

## Phase 4: Core Loop (Plan Dashboard, Active Workout & Rest Timer)

**Goal:** Transform the three highest-usage screens into clean, high-craft gym-floor views matching the approved mockups.

- [x] **Program Hero Header (`PlanDashboardContent.tsx`):**
  - Wrap the program title, quiet amber-tinted `WK X / Y` badge, derived completion counter (`2 OF 4 DONE`), description, and native `<progress>` bar into a single matte `.card` with uniform `1px` border.
- [x] **Week Selector (`WeekSelector.tsx`):**
  - Style weeks as sleek horizontal pill/rounded tabs (`--radius-pill` or `--radius-sm`): inactive in `--bg-elevated` with `--text-muted`, active in solid matte `--primary` with `--text-dark`.
- [x] **Coach Logs Card (`PlanDashboardContent.tsx`):**
  - Uniform `1px` matte `.card` (no side accent rail) with crisp amber `Notebook` icon, clean `Coach Logs` heading (`--text-main`), and comfortable readable Inter line-height (`1.5`).
- [x] **Schedule Day Cards (`Schedule.tsx`):**
  - Keep every card on uniform `1px solid var(--border-color)` matte `--bg-card` (no side rails, no green card wash).
  - **Completed days:** Replace whole-card `opacity-50` with a quiet emerald `Done` pill (`.badge-success`), clean emerald checkmark icon, and subtly muted exercise rows so completed days look finished rather than disabled.
  - **Active days:** Clean `Settings` icon button (`--bg-elevated` with border) + single popping matte amber `Play` icon button (`--primary` with `--text-dark` icon).
  - **Exercise rows:** Align monospace amber `E1`/`E2` prefixes, crisp exercise names, and right-aligned subtle `--bg-elevated` monospace pills (`4×6`, `3×8`).
- [x] **Weekly Check-in Modal (`FeedbackModal.tsx`):**
  - Upgrade the weekly report input from single-line `TextInput` to the larger multi-line `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}` = `500`) with a quiet `{feedback.length} / 500` character counter underneath.
- [ ] **Active Workout Header & Set Rows (`ActiveWorkout.tsx`, `WorkoutCard.tsx`):**
  - Frosted sticky top bar (`--bg-nav`, `backdrop-filter: blur(14px)`, `border-bottom: 1px solid var(--border-color)`, `top: 0`) with framed back button, centered amber tabular elapsed timer, and crisp `Finish` button.
  - Fix `.grid-cols-workout` to a clean 4-column layout (`2.8rem 1fr 1fr auto`, `gap: 1rem`) and add subtle uppercase monospace column headers (`SET`, `LBS`, `REPS`).
  - **Completed sets:** Replace `bg-success opacity-50` with a calm `.set-row-completed` class (`background-color: var(--success-tint); border: 1px solid var(--success-border); border-radius: var(--radius-sm);`) and a crisp emerald check button.
  - **Active/upcoming sets:** Recessed dark weight/reps inputs that highlight amber only on focus, muted check button, and understated `.btn-danger-subtle` trash button.
  - Style `+ Add Set` as a clean full-width `--bg-elevated` bordered button.
- [ ] **Rest Timer (`RestTimer.tsx`):**
  - Replace the spinning `Clock` icon with a crisp flat-stroke SVG progress ring (`<svg>` with track `<circle>` in `--border-color` and active arc `<circle>` in `--primary`, `strokeLinecap="round"`, driven by `timeLeft / initialRestTime` via `strokeDashoffset` SVG attribute — zero glow, zero inline styles).
  - Display quiet uppercase monospace `RESTING` above the ring, large tabular `01:15` countdown in `--text-main` centered inside the ring, and muted `OF 02:00` total below it.
  - Stack clean `Skip Rest` (`.btn-primary`) and `+30 Seconds` (`.btn-secondary`) buttons underneath.

**Done when:** Dashboard, Weekly Check-in modal, Active Workout, and Rest Timer match the approved matte mockups cleanly at mobile viewport widths (`390×844` and `375×667`), with zero inline styles, zero glow, and full test/lint/typecheck/build pass.

---

## Phase 5: History & Profile Polish

**Goal:** Bring `LogsScreen` and `ProfileScreen` up to the same calm, uniform-border standard as the rest of the app.

- [ ] **Logs Screen (`LogsScreen.tsx`):**
  - Refine screen header (`Data Logs` in `.font-display`) and empty state card.
  - Replace raw `::` title concatenation with clean day title + muted focus subtitle/chip, and display duration, exercise count, and date as crisp monospace metadata pills.
  - Style expand/collapse trigger as a clean full-width subtle row with rotating chevron (`ChevronDown` / `ChevronUp`) and clean divider above expanded exercise logs.
  - Format expanded set logs with tabular monospace alignment (`SET 1 · 185 lbs × 8`).
- [ ] **Profile Hero Card (`ProfileDetailsCard.tsx`):**
  - Place the goal icon inside a quiet matte rounded-square emblem (matching `WelcomeScreen`), clean title-case goal heading, and quiet metadata pills for `level` and `days/week`.
  - Replace the all-caps amber bullet list (`Equipment`, `Exclusions`, `Priorities`) with clean key-value rows (muted label left/top, crisp `--text-main` value) inside the uniform `1px` card.
- [ ] **Account Actions, Calm Danger Zone & Issue Report (`AccountActionsSection.tsx`, `ReportIssueModal.tsx`):**
  - Remove the oversized bright red `RESET SYSTEM` button from the top of the action stack.
  - Group standard actions (`Logout`, `File Report`, `Privacy Policy`) into clean, uniform matte button/list rows.
  - Place `Reset Program` / `Reset System` and `Delete Account` into a quiet, clearly separated **"Danger Zone"** card using `.btn-danger-subtle` styling so destructive actions are unmistakable without overpowering the screen.
  - Upgrade `ReportIssueModal.tsx` from single-line `TextInput` to the larger multi-line `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}` = `500`) with a quiet `{reportReason.length} / 500` character counter underneath.

**Done when:** Every screen in `fit-gen-v2` shares one cohesive matte obsidian + precision amber language, and `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all pass cleanly.

---

## Execution Notes (Multi-Agent Workflow — `ui-redesign` Branch)

- Run one phase at a time through `orchestrator` on the `ui-redesign` branch, referencing the target phase in this file.
- **Cosmetic-Only Mode is enabled on `ui-redesign`:** `orchestrator` skips `tester` (Stages 3, 4, and 7) for pure styling phases and relies on `verifier`'s `run_tests` to confirm zero regressions across existing tests.
- Expected roles per phase:
  - **Phase 1:** `ui` (design spec) → `implementer` (`package.json`, `src/main.tsx`, `index.html`) + `styler` (`src/css/*`) → `verifier` (full `npm test`, lint, typecheck, build) → `reviewer`.
  - **Phases 2–5:** `ui` (spec) → `implementer` (JSX markup/attribute updates + shared `MAX_TEXT_INPUT_LENGTH`) + `styler` (`src/css/*` & class updates) → `verifier` → `reviewer`. Invoke `tester` **only** if an approved phase intentionally changes copy/ARIA asserted by existing tests (e.g., `[DONE]` → `Done` in `Schedule.test.tsx`) or needs a quick `maxLength` assertion.
- After each phase, visually inspect on mobile viewport (`390×844`) via `npm run dev -- --host 0.0.0.0` before advancing to the next phase.

### Pre-Merge Checklist (Before Merging `ui-redesign` → `iphone`)

- [ ] Revert the branch-only orchestrator override so `iphone` keeps strict TDD:
  `git checkout iphone -- .agents/agents/orchestrator.md`
- [ ] Verify `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all pass cleanly.
- [ ] Visually verify all screens on iOS simulator/device (`npx cap sync ios`) before merging into `iphone`.
