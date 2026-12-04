---
status: active
updated: 2026-12-04
source: observed
---

# Design Standards & System

Design system and visual styling standards for `fit-gen-v2`. All styles are implemented
exclusively through global CSS in `src/css/` by the `styler` agent.

---

## 1. Core Principles & Visual Guardrails

- **Single CSS entrypoint**: `src/main.tsx` imports the 12 bundled `@fontsource/*` weight CSS files (`400/500/600/700` for `@fontsource/space-grotesk`, `@fontsource/inter`, and `@fontsource/jetbrains-mono`) **above** `src/css/index.css` for offline-first Capacitor iOS support (zero external CDN font `<link>` requests).
  - `src/css/index.css` `@import`s `./utils.css` and `./animations.css`.
  - Components **MUST NOT** import CSS files directly.
- **Matte obsidian + precision amber**: Deep matte surfaces separated by uniform `1px solid var(--border-color)` hairline borders on all four sides (no thick colored left/side accent rails, no full-card green background washes).
- **Zero glow**: Never use neon halos, radial blobs, or `drop-shadow` glows on buttons, icons (`.logo-icon`), or rings.
- **Surgical amber discipline**: Reserve solid `--primary` for primary focal actions and active indicators; use quiet tinted fills (`--primary-tint`, `--success-tint`, `--danger-tint`) for secondary badges and alerts.
- **No inline styles**: Always define or use classes. Never use `style={{ ... }}` on JSX elements.
- **No hardcoded colors**: Never write `#fff`, `#000`, `rgb(...)`, or hex values inside components or custom rules outside `:root`. Always use CSS custom properties (`var(--...)`).
- **Framework policy**: Plain custom CSS only. No utility framework libraries (no Tailwind, Bootstrap, Emotion, or CSS Modules).

---

## 2. Root Design Tokens (`:root`)

Defined in `src/css/utils.css`:

### Surfaces
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--bg-app` | `#0a0a0b` | App canvas background |
| `--bg-card` | `#141416` | Card and sheet backgrounds |
| `--bg-elevated` | `#1c1c1f` | Elevated controls and secondary surfaces |
| `--bg-input` | `#0d0d0f` | Input field backgrounds |
| `--bg-nav` | `rgba(17, 17, 19, 0.92)` | Translucent frosted bottom navigation surface |
| `--bg-muted` | `#1c1c1f` | Backwards-compatible alias for muted surface fill |

### Borders
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--border-color` | `#262629` | Default uniform `1px` borders and dividers |
| `--border-subtle` | `#1d1d20` | Hairline inner dividers |
| `--border-highlight` | `#f59e0b` | Active / focused borders |

### Text
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--text-main` | `#f4f4f5` | Primary readable text |
| `--text-secondary` | `#d4d4d8` | Secondary body copy |
| `--text-muted` | `#9ca3af` | Placeholder, metadata, and subtitle text |
| `--text-dark` | `#18181b` | Text rendered over bright `--primary` backgrounds |

### Accents & Tints
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--primary` | `#f59e0b` | Primary accent color (amber) |
| `--primary-hover` | `#d97706` | Hover/pressed primary accent |
| `--primary-rgb` | `245, 158, 11` | Primary RGB channels for `rgba()` opacity |
| `--primary-tint` | `rgba(245, 158, 11, 0.12)` | Quiet amber badge/chip fill |
| `--success` | `#10b981` | Success states, completions, checkmarks |
| `--success-tint` | `rgba(16, 185, 129, 0.12)` | Quiet success badge/surface tint |
| `--success-border` | `rgba(16, 185, 129, 0.28)` | Subtle success border |
| `--danger` | `#ef4444` | Errors, deletions, destructive actions |
| `--danger-tint` | `rgba(239, 68, 68, 0.12)` | Quiet danger alert/badge fill |
| `--danger-border` | `rgba(239, 68, 68, 0.3)` | Subtle danger border |

### Geometry & Safe Area Tokens
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--radius` | `10px` | Standard border radius for cards, sheets, and modals |
| `--radius-sm` | `8px` | Secondary border radius for buttons and inputs |
| `--radius-pill` | `999px` | Pill badges and chips |
| `--safe-top` | `3rem` | Top notch/status-bar safe area padding (Capacitor/iOS) |
| `--safe-bottom` | `4.2rem` | Bottom bar safe area padding |
| `--nav-height` | `6.5rem` | Fixed bottom navigation bar height |

### Typography Tokens
| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--font-display` | `"Space Grotesk", system-ui, sans-serif` | Headings and display titles |
| `--font-family-main` | `"Inter", system-ui, -apple-system, sans-serif` | Default body and UI text |
| `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` | Numeric stats, timers, reps/weight readouts |

---

## 3. Typography & Unit Scaling

- **Root Font Size**:
  ```css
  html {
    font-size: 62.5%; /* 1rem = 10px */
  }
  ```
- **Body Default**: `1.4rem` (14px), `line-height: 1.5`, `background-color: var(--bg-app)`, `color: var(--text-main)`, with `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;`.
- **Audited Monotonic Scale (`src/css/utils.css`)**:
  - `.text-xs`: `1.1rem` (11px — micro badges, metadata)
  - `.text-sm`: `1.2rem` (12px — secondary labels, helper links)
  - `.text-base`: `1.3rem` (13px — compact UI copy)
  - `.text-lg`: `1.4rem` (14px — standard body / list titles)
  - `.text-xl`: `1.6rem` (16px — card headers / section titles)
  - `.text-2xl`: `2rem` (20px — view headers)
  - `.text-3xl`: `2.6rem` (26px — prominent titles)
  - `.text-4xl`: `3.6rem` (36px — hero / timer display)
- **Font Family & Numeric Utilities**:
  - `.font-display`: `font-family: var(--font-display)`
  - `.font-mono`: `font-family: var(--font-mono); font-variant-numeric: tabular-nums;`
  - `.tabular-nums`: `font-variant-numeric: tabular-nums;`

---

## 4. Class Organization, Utilities & Motion

1. **Utility Classes (`src/css/utils.css`)**:
   - Spacing: `.p-2`, `.p-3`, `.p-4`, `.p-6`, `.px-2`, `.py-1` (`0.4rem` top/bottom), `.py-2` (`0.8rem` top/bottom), `.px-10`, `.py-10`, `.m-0`, `.mt-*`, `.mb-*`, `.gap-*`
   - Positioning: `.relative`, `.sticky` (`position: sticky; top: 0; z-index: 20;`)
   - Flexbox & Grid: `.flex`, `.flex-1`, `.flex-col`, `.items-center`, `.justify-between`, `.justify-center`, `.grid`, `.grid-cols-2`, `.grid-cols-3`, `.grid-cols-workout`
   - Typography & Color utilities: `.text-primary`, `.text-secondary`, `.text-muted`, `.text-dark`, `.text-error`, `.text-success`, `.font-medium`, `.font-semibold`, `.font-bold`, `.font-display`, `.font-mono`, `.tabular-nums`
   - *Rule*: Only use utility classes that already exist in `src/css/utils.css`. If a new general utility is required, add it to `utils.css`.

2. **Motion & Reduced Motion (`src/css/animations.css` & `src/css/index.css`)**:
   - Keyframes in `src/css/animations.css`: `pulse`, `rotate`, `toastSlideIn`, `fadeIn`, `modalEnter` (`6px` vertical ease).
   - Utility animation classes: `.animate-fade-in` (`0.18s ease-out`), `.animate-modal-enter` (`0.18s ease-out`), and `.animate-spin` (in `index.css`).
   - Cascade-safe `@media (prefers-reduced-motion: reduce)` split:
     - `src/css/animations.css` disables `html { scroll-behavior: auto; }` and `.animate-fade-in, .animate-modal-enter { animation: none; }`.
     - `src/css/index.css` (bottom block, guaranteeing source-order override without `!important`) disables animation on `.toast`, `.rest-timer-overlay`, `.logo-icon`, `.modal-overlay`, and `.modal-content`.
     - `.animate-spin` is intentionally preserved as an essential async activity indicator.

3. **Component Classes (`src/css/index.css`)**:
   - Structural & domain components:
     - `.app-container`: App viewport container
     - `.content-area`: Scrollable main view (`.has-nav` variant for screens with bottom nav)
     - `.card`: Standard surfaced container with `--border-color` and `--radius`
     - `.button`, `.btn-primary`, `.btn-secondary`, `.btn-danger`: Button variants
     - `.input`: Text inputs, number pickers, search fields
     - `.view-container`: View wrapper
     - `.alert-error`: Inline error banner
     - `.rest-timer-overlay`: Timer overlay
     - `.toast-container`, `.toast`, `.toast-info`, `.toast-success`, `.toast-error`, `.toast-message`, `.toast-dismiss`: Transient toast notifications (respects `prefers-reduced-motion`)

---

## 5. Mobile & Safe Area Rules (Capacitor)

Because `fit-gen-v2` deploys to mobile via Capacitor:
- Use `var(--safe-top)` and `var(--safe-bottom)` for fixed headers, navigation, and bottom action bars.
- Never use `100vh` on scroll containers; use flexbox filling `.content-area` with `-webkit-overflow-scrolling: touch;`.
- Interactive targets (buttons, list row selectors) must maintain a minimum touch target height of at least `4.4rem` (44px).
