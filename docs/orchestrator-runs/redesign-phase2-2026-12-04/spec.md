# Phase 2 Specification: Shared UI Primitives & App Chrome

- **Run ID:** `redesign-phase2-2026-12-04`
- **Source Plan:** `REDESIGN_PLAN.md` — Phase 2 (Shared UI Primitives & App Chrome)
- **Visual Direction:** Matte obsidian + precision amber, uniform `1px` borders, zero glow, zero inline styles (`style={{ ... }}`), calm composed title case, Capacitor iOS safe areas preserved.
- **Data/API Compatibility:** Zero changes to Firestore schemas, `localStorage` drafts, hooks, state management, or API request/response contracts.

---

## 1. Non-Negotiable Guardrails & Token Verification

1. **Zero inline styles:** Never use `style={{ ... }}` on any JSX element.
2. **Zero glow & uniform `1px` borders:** No neon halos, drop-shadow glows, colored side accent rails (including removing the `0.4rem` left rail on `.toast`), or full-card background washes.
3. **Zero hardcoded colors outside `:root`:** All rules in `src/css/index.css` reference CSS custom properties defined in `src/css/utils.css`.
4. **Verified Phase 1 tokens (`src/css/utils.css` & `src/css/animations.css`):**
   - Existing surface tokens: `--bg-app`, `--bg-card`, `--bg-elevated`, `--bg-input`, `--bg-nav`, `--bg-muted`.
   - **One additive `:root` token in `src/css/utils.css` (`styler`):** `--bg-overlay: rgba(5, 5, 6, 0.72);` (so `.modal-overlay` has zero hardcoded `rgba(...)` in `src/css/index.css`).
   - Existing border tokens: `--border-color`, `--border-subtle`, `--border-highlight`.
   - Existing text tokens: `--text-main`, `--text-secondary`, `--text-muted`, `--text-dark`.
   - Existing accent/tint tokens: `--primary`, `--primary-hover`, `--primary-rgb`, `--primary-tint`, `--success`, `--success-tint`, `--success-border`, `--danger`, `--danger-tint`, `--danger-border`.
   - Existing geometry & safe-area tokens: `--radius` (`10px`), `--radius-sm` (`8px`), `--radius-pill` (`999px`), `--safe-top` (`3rem`), `--safe-bottom` (`4.2rem`), `--nav-height` (`6.5rem`).
   - Existing typography tokens: `--font-display`, `--font-family-main`, `--font-mono`.
   - Existing keyframes in `src/css/animations.css`: `fadeIn`, `modalEnter`, `toastSlideIn`, `rotate`, `pulse`.
5. **Capacitor iOS rules:**
   - Minimum `4.4rem` (44px) interactive touch targets (`4rem` allowed only via `.btn-icon-compact` inside tight cards).
   - Keep `font-size: 1.6rem` (16px under `html { font-size: 62.5% }`) on `.input` / `.textarea` so iOS Safari/WebView never auto-zooms on focus.
   - Include both `-webkit-backdrop-filter` and `backdrop-filter` on frosted surfaces (`.bottom-nav`, `.modal-overlay`).
6. **ADR-001 (File Deletions):** `none` — Phase 2 creates new files and edits existing files only; no file deletions are required.

---

## 2. Work Group 1: Shared Input Limit, Server Validator Alignment & Reusable `TextArea` Primitive

### 2.1 Shared Constant (`src/shared/inputLimits.ts`) — Verbatim `api` Contract

- Create pure, zero-dependency, edge-safe TypeScript module exporting only:
  ```ts
  export const MAX_TEXT_INPUT_LENGTH = 500;
  ```
- Must be extensionless-importable from both `src/` and `api/`.

### 2.2 Server Field Validators (`api/_requestFieldValidators.ts`) — Verbatim `api` Contract

- Add extensionless relative import:
  ```ts
  import { MAX_TEXT_INPUT_LENGTH } from "../src/shared/inputLimits";
  ```
- Replace the hardcoded `500` in `validateStrictOptionalProfileText` and `validateLenientOptionalProfileText` with `MAX_TEXT_INPUT_LENGTH`, preserving the exact error message string:
  ```ts
  `${fieldPath}: must be at most ${MAX_TEXT_INPUT_LENGTH} characters`
  ```
- Keep `null` / `undefined` -> `"None"` and legacy `string[]` validation (max 20 items, max 100 chars each) completely unchanged.
- **`api/_validateGenerateWeekBody.ts`:** Do **not** edit (`feedback` remains capped at `1000` characters on the server for backwards compatibility with older iOS builds).

### 2.3 Reusable `TextArea` Primitive (`src/components/ui/TextArea.tsx`)

- **Design choice:** Dedicated `src/components/ui/TextArea.tsx` (preferred over overloading `TextInput.tsx`) so `TextareaHTMLAttributes<HTMLTextAreaElement>` stays cleanly typed under `strict: true` and existing `TextInput` consumers remain untouched until Phases 3–5.
- **Target size:** ~55 LOC. Domain-agnostic, pure controlled/uncontrolled presentation component with zero internal state (only `useId()` for reliable `<label>`/`aria-describedby` wiring).
- **Props signature:**
  ```ts
  import {
    useId,
    type ReactElement,
    type TextareaHTMLAttributes,
  } from "react";
  import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";

  export interface TextAreaProps
    extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    label?: string;
    showCounter?: boolean;
  }
  ```
- **Defaults & Behavior:**
  - `rows = 4`
  - `maxLength = MAX_TEXT_INPUT_LENGTH` (`500`)
  - `showCounter = false`
  - `resolvedId = id ?? generatedId` (from `useId()`), linking `<label htmlFor={resolvedId}>` and `<textarea id={resolvedId}>`.
  - Character count computation (handles controlled `string`, `number`, `readonly string[]`, or `undefined` safely):
    ```ts
    const currentLength =
      typeof value === "string"
        ? value.length
        : typeof value === "number"
          ? String(value).length
          : Array.isArray(value)
            ? value.join(",").length
            : 0;
    ```
  - Counter rendering condition:
    ```ts
    const hasFiniteLimit =
      typeof maxLength === "number" &&
      Number.isFinite(maxLength) &&
      maxLength > 0;
    const shouldShowCounter = Boolean(showCounter && hasFiniteLimit);
    const isNearLimit =
      hasFiniteLimit && currentLength >= maxLength * 0.9;
    ```
  - Counter text format (exact): `` `${currentLength} / ${maxLength}` `` (e.g., `0 / 500`, `450 / 500`).
  - Near-limit semantic state attribute on counter element:
    `data-near-limit={isNearLimit ? "true" : undefined}`
    - For `maxLength = 500`: `449` -> attribute omitted (`null`); `450` (`>= 90%`) and `500` -> `data-near-limit="true"`.
    - CSS targets `.char-counter[data-near-limit="true"]` (and `.char-counter-warn` alias) to switch color from `--text-muted` to `--primary`. Tests assert `data-near-limit` behaviorally without asserting CSS class names.
  - `aria-describedby` merging:
    - Destructure `"aria-describedby": ariaDescribedBy` from props.
    - When `shouldShowCounter` is true, assign `id={`${resolvedId}-counter`}` on the counter element and merge into `aria-describedby` without clobbering any caller-supplied IDs:
      ```ts
      const counterId = shouldShowCounter ? `${resolvedId}-counter` : undefined;
      const describedBy =
        [ariaDescribedBy, counterId].filter(Boolean).join(" ") || undefined;
      ```
    - Do **not** add `aria-live` on the counter element (avoids noisy VoiceOver announcements on every keystroke; `aria-describedby` announces the count on focus).
- **JSX Structure:**
  ```tsx
  <div className="textarea-field">
    {label && (
      <label htmlFor={resolvedId} className="field-label">
        {label}
      </label>
    )}
    <textarea
      id={resolvedId}
      value={value}
      onChange={onChange}
      rows={rows}
      maxLength={maxLength}
      aria-describedby={describedBy}
      className={className ? `input textarea ${className}` : "input textarea"}
      {...rest}
    />
    {shouldShowCounter && (
      <span
        id={counterId}
        className="char-counter"
        data-near-limit={isNearLimit ? "true" : undefined}
      >
        {currentLength} / {maxLength}
      </span>
    )}
  </div>
  ```
  - Wrapping in `<div className="textarea-field">` ensures parent `flex-col gap-4` containers (e.g., `FeedbackModal`, `ReportIssueModal`) keep the label, textarea, and right-aligned counter tightly grouped without inserting `1.6rem` gaps between the textarea and its counter.
  - Leave `src/components/ui/TextInput.tsx` untouched in Phase 2.

---

## 3. Work Group 2: Core CSS UI Primitives (`src/css/index.css` & `src/css/utils.css`)

> **Cascade Guardrail:** `src/css/index.css` imports `./utils.css` at line 1. Rules in `index.css` therefore follow `utils.css` in source order. To prevent new default button padding/display rules from overriding existing utility classes (`p-2`, `p-3`, `p-4`, `px-2`, `py-1`) on screens not yet refactored in Phases 3–5, define shared default button geometry/padding inside `:where(...)` (zero specificity) so explicit utility classes on existing callers still win cleanly without `!important`.

### 3.1 Focus-Visible & Reduced Motion Foundations (`src/css/index.css`)

- Universal keyboard focus ring for interactive controls:
  ```css
  button:focus-visible,
  a:focus-visible,
  [role="button"]:focus-visible,
  select:focus-visible,
  .slider:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }
  ```
- Update the bottom `@media (prefers-reduced-motion: reduce)` block in `src/css/index.css` to also disable tactile press scaling and progress transitions:
  ```css
  @media (prefers-reduced-motion: reduce) {
    .toast,
    .rest-timer-overlay,
    .logo-icon,
    .modal-overlay,
    .modal-content {
      animation: none;
    }

    .btn-primary:active:not(:disabled),
    .btn-secondary:active:not(:disabled),
    .btn-muted:active:not(:disabled),
    .btn-icon:active:not(:disabled),
    .btn-danger:active:not(:disabled),
    .btn-danger-subtle:active:not(:disabled),
    .btn-nav:active:not(:disabled) {
      transform: none;
    }

    .progress-bar::-webkit-progress-value {
      transition: none;
    }
  }
  ```

### 3.2 Buttons (`src/css/index.css`)

- **Shared zero-specificity base** (preserves compatibility with existing `.p-2` / `.p-3` / `.p-4` / `.px-2` / `.py-1` callers):
  ```css
  :where(
      .btn-primary,
      .btn-secondary,
      .btn-muted,
      .btn-danger,
      .btn-danger-subtle
    ) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    min-height: 4.4rem;
    padding: 1rem 1.6rem;
    font-weight: 600;
    line-height: 1.2;
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease,
      transform 0.12s ease;
  }
  ```
- **Active tactile feedback (zero glow):**
  ```css
  .btn-primary:active:not(:disabled),
  .btn-secondary:active:not(:disabled),
  .btn-muted:active:not(:disabled),
  .btn-icon:active:not(:disabled),
  .btn-danger:active:not(:disabled),
  .btn-danger-subtle:active:not(:disabled) {
    transform: scale(0.985);
  }
  ```
- **Icon action base (`.btn-icon` & `.btn-icon-compact`)** — default matte colors inside `:where(.btn-icon)` so combinations like `btn-icon btn-primary` and `btn-icon btn-danger-subtle` work cleanly:
  ```css
  :where(.btn-icon) {
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
  }

  .btn-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 4.4rem;
    min-height: 4.4rem;
    padding: 1rem;
    border-radius: var(--radius-sm);
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease,
      transform 0.12s ease;
  }

  .btn-icon:hover:not(:disabled) {
    color: var(--text-main);
    border-color: var(--text-muted);
  }

  .btn-icon-compact {
    min-width: 4rem;
    min-height: 4rem;
    padding: 0.8rem;
  }
  ```
- **Button Variants:**
  - **`.btn-primary`:** `background-color: var(--primary); color: var(--text-dark); border: 1px solid var(--primary); border-radius: var(--radius);`
    - `:hover:not(:disabled)`: `background-color: var(--primary-hover); border-color: var(--primary-hover);`
    - `.btn-icon.btn-primary`: `border-radius: var(--radius-sm);` and `:hover:not(:disabled)` keeps `color: var(--text-dark);`
  - **`.btn-secondary`:** `background-color: var(--bg-elevated); color: var(--text-main); border: 1px solid var(--border-color); border-radius: var(--radius);`
    - `:hover:not(:disabled)`: `border-color: var(--text-muted);` (replaces legacy hardcoded `rgba(255, 255, 255, ...)`).
  - **`.btn-muted`:** `background-color: var(--bg-elevated); color: var(--text-secondary); border: 1px solid var(--border-color); border-radius: var(--radius-sm);`
    - `:hover:not(:disabled)`: `color: var(--text-main); border-color: var(--text-muted);`
  - **`.btn-danger-subtle`:** `background-color: var(--danger-tint); color: var(--danger); border: 1px solid var(--danger-border); border-radius: var(--radius);`
    - `:hover:not(:disabled)`: `border-color: var(--danger);`
    - `.btn-icon.btn-danger-subtle`: `border-radius: var(--radius-sm);` and `:hover:not(:disabled)` keeps `color: var(--danger); border-color: var(--danger);`
  - **`.btn-danger`:** `background-color: var(--danger); color: var(--text-dark); border: 1px solid var(--danger); border-radius: var(--radius);` (preserves 5.5:1 WCAG AA contrast on `#ef4444` with `#18181b`)
    - `:hover:not(:disabled)`: `opacity: 0.92;`
- **Existing classes preserved for Phases 3–5 compatibility:**
  - Keep `.btn-toggle`, `.btn-selected`, `.bg-primary`, `.bg-muted`, `.bg-danger`, `.bg-success`, `.logo-icon`, `.animate-spin`, `.rest-timer-overlay`, `.timer-hero`, `.timer-label`, `.scrollable-list` intact (Phase 3/4 will evolve screen-specific classes).
  - Keep `.btn-show-password` aligned with the upgraded `.input` height and give it a comfortable interactive hit area (`min-width: 4rem; min-height: 4rem; display: inline-flex; align-items: center; justify-content: center; border-radius: var(--radius-sm); top: 2.8rem; right: 0.4rem;`).

### 3.3 Inputs & Multi-Line Textareas (`src/css/index.css`)

- Remove permanent amber `outline: var(--primary) solid 1px` and amber `color: var(--primary)` on `.input`.
- Place `.input-bordered` (backwards-compatible) **before** `.input:focus` so focus highlighting always wins.
- **Rules:**
  ```css
  .input {
    width: 100%;
    min-height: 4.4rem;
    border-radius: var(--radius-sm);
    background-color: var(--bg-input);
    border: 1px solid var(--border-color);
    color: var(--text-main);
    padding: 1.2rem 1.4rem;
    margin-top: 0.6rem;
    font-size: 1.6rem;
    line-height: 1.4;
    transition: border-color 0.15s ease;
  }

  .input::placeholder {
    color: var(--text-muted);
    opacity: 1;
  }

  .input:not(:last-child) {
    margin-bottom: 2rem;
  }

  .input-bordered {
    border: 1px solid var(--border-color);
  }

  .input:focus {
    border-color: var(--border-highlight);
    outline: none;
  }

  .input:focus-visible {
    border-color: var(--border-highlight);
    outline: 2px solid var(--primary);
    outline-offset: 1px;
  }

  .input:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .textarea-field {
    display: flex;
    flex-direction: column;
    width: 100%;
    gap: 0.6rem;
  }

  .field-label {
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--text-secondary);
    line-height: 1.3;
  }

  .textarea {
    width: 100%;
    min-height: 11rem;
    padding: 1.2rem 1.4rem;
    margin-top: 0;
    margin-bottom: 0;
    line-height: 1.5;
    resize: vertical;
  }

  .textarea:not(:last-child) {
    margin-bottom: 0;
  }

  .char-counter {
    align-self: flex-end;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1.2rem;
    line-height: 1.2;
    color: var(--text-muted);
  }

  .char-counter-warn,
  .char-counter[data-near-limit="true"] {
    color: var(--primary);
  }
  ```
- Keep `.placeholder-text::placeholder` and `.slider` intact for `WorkoutCard` and `Slider` until Phases 3–4.

### 3.4 Badges & Progress Primitives (`src/css/index.css`)

- **Badges (`.badge`, `.badge-amber`, `.badge-success`, `.badge-muted`):**
  ```css
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.3rem 0.9rem;
    border-radius: var(--radius-pill);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1.1rem;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.04em;
    white-space: nowrap;
  }

  .badge-amber {
    background-color: var(--primary-tint);
    color: var(--primary);
  }

  .badge-success {
    background-color: var(--success-tint);
    color: var(--success);
  }

  .badge-muted {
    background-color: var(--bg-elevated);
    color: var(--text-muted);
  }
  ```
- **Native `<progress>` Bar (`.progress-bar`) — Cross-Browser (iOS Safari/WebKit + Firefox), Zero Inline Styles:**
  ```css
  .progress-bar {
    display: block;
    width: 100%;
    height: 4px;
    border: none;
    border-radius: var(--radius-pill);
    background-color: var(--border-color);
    overflow: hidden;
    -webkit-appearance: none;
    appearance: none;
  }

  .progress-bar::-webkit-progress-bar {
    background-color: var(--border-color);
    border-radius: var(--radius-pill);
  }

  .progress-bar::-webkit-progress-value {
    background-color: var(--primary);
    border-radius: var(--radius-pill);
    transition: width 0.2s ease;
  }

  .progress-bar::-moz-progress-bar {
    background-color: var(--primary);
    border-radius: var(--radius-pill);
  }
  ```

---

## 4. Work Group 3: App Chrome & Overlay Primitives

### 4.1 Bottom Navigation (`src/css/index.css`, `src/components/layout/Layout.tsx`, `src/components/ui/NavIcon.tsx`)

- **`Layout.tsx` (`implementer` — intentional copy refinement):**
  - Update `<NavIcon>` `label` props from all-caps shouting to calm title case:
    - `"PLAN"` -> `"Plan"`
    - `"LOGS"` -> `"Logs"`
    - `"PROFILE"` -> `"Profile"`
  - Preserve `<nav className="bottom-nav" aria-label="Primary navigation">`, `VIEWS` routing, and `.content-area` / `.has-nav` logic unchanged.
  - Because `src/components/layout/Layout.test.tsx` asserts exact case-sensitive button names (`["PLAN", "LOGS", "PROFILE"]`), `tester` updates those 4 label strings in `Layout.test.tsx` to `"Plan"`, `"Logs"`, `"Profile"` (permitted under ADR-006 rule 4).
- **`NavIcon.tsx` (`styler` — class refinement only):**
  - Props (`icon`, `onClick`, `label`, `active`) and `aria-current={active ? "page" : undefined}` stay identical.
  - Replace `className={`btn-nav flex flex-col items-center gap-2 ${active ? "active" : ""}`}` with `className={`btn-nav${active ? " active" : ""}`}` so `.btn-nav` owns alignment and spacing cleanly.
- **Frosted Dock CSS (`src/css/index.css` — `styler`):**
  ```css
  .bottom-nav {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 30;
    min-height: calc(var(--nav-height) + var(--safe-bottom));
    padding: 0.8rem 2rem calc(var(--safe-bottom) + 0.6rem);
    display: flex;
    justify-content: space-around;
    align-items: center;
    background-color: var(--bg-nav);
    -webkit-backdrop-filter: blur(14px);
    backdrop-filter: blur(14px);
    border-top: 1px solid var(--border-color);
  }

  .btn-nav {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    min-width: 6.4rem;
    min-height: 4.4rem;
    padding: 0.4rem 1.2rem;
    border-radius: var(--radius-sm);
    color: var(--text-muted);
    font-size: 1.1rem;
    font-weight: 500;
    letter-spacing: 0.01em;
    line-height: 1.2;
    transition: color 0.15s ease, transform 0.12s ease;
  }

  .btn-nav:hover:not(:disabled) {
    color: var(--text-secondary);
  }

  .btn-nav:active:not(:disabled) {
    transform: scale(0.96);
  }

  .btn-nav.active {
    color: var(--primary);
    font-weight: 600;
  }
  ```

### 4.2 Modal Primitive (`src/css/index.css`, `src/components/ui/Modal.tsx`)

- **`Modal.tsx` (`implementer` + `styler` split):**
  - Props (`children`, `onClose`, `isOpen`, `title`), Escape keydown handler, backdrop click dismissal, `role="dialog"`, `aria-modal="true"`, `aria-label={title}`, and `aria-label="Close modal"` with `type="button"` remain 100% unchanged.
  - **`implementer`:** Remove the unused decorative `Terminal` icon import (`import { X } from "lucide-react";`) and remove `<Terminal size={20} aria-hidden="true" />` from the `<h3>` header (retiring the legacy retro-terminal aesthetic; verified zero tests assert `Terminal`).
  - **`styler`:** Update `className` attributes only:
    - Header wrapper `<div>`: `className="modal-header"`
    - Heading `<h3>`: `className="modal-title"`
    - Close `<button>`: `className="modal-close"`
- **Modal CSS (`src/css/utils.css` & `src/css/index.css` — `styler`):**
  - In `src/css/utils.css` `:root` (Surfaces): add `--bg-overlay: rgba(5, 5, 6, 0.72);`.
  - In `src/css/index.css`:
    ```css
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 1000;
      background-color: var(--bg-overlay);
      -webkit-backdrop-filter: blur(8px);
      backdrop-filter: blur(8px);
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 2rem;
      animation: fadeIn 0.18s ease-out;
    }

    .modal-content {
      background-color: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--radius);
      padding: 2rem;
      width: 100%;
      max-width: 40rem;
      max-height: 82vh;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      animation: modalEnter 0.18s ease-out;
    }

    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.2rem;
      padding-bottom: 1.2rem;
      margin-bottom: 1.6rem;
      border-bottom: 1px solid var(--border-subtle);
    }

    .modal-title {
      font-family: var(--font-display);
      font-size: 1.8rem;
      font-weight: 600;
      line-height: 1.3;
      color: var(--text-main);
    }

    .modal-close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 4.4rem;
      min-height: 4.4rem;
      margin: -0.8rem -0.8rem -0.8rem 0;
      border-radius: var(--radius-sm);
      color: var(--text-muted);
      flex-shrink: 0;
      transition: background-color 0.15s ease, color 0.15s ease;
    }

    .modal-close:hover {
      background-color: var(--bg-elevated);
      color: var(--text-main);
    }
    ```

### 4.3 Alerts, `SyncStatusBanner` & Toasts (`src/css/index.css`, `src/components/ui/SyncStatusBanner.tsx`)

- **Distinct UI States Preserved in `SyncStatusBanner.tsx`:**
  - **Failed (`isSyncFailed` — strict precedence over pending):** `role="alert"` inline matte danger banner displaying `getErrorMessage(error, fallbackErrorMessage)` and a calm `Retry Sync` button (`type="button"`) invoking `onRetrySync?.()`. Never masked by loading messages.
  - **Pending (`isSyncPending` when not failed):** `role="status"` + `aria-live="polite"` matte card banner displaying decorative `<Loader2 className="animate-spin shrink-0" size={16} aria-hidden="true" />` and `pendingMessage`.
  - **Idle:** returns `null`.
  - Optional `className` forwarding (`appendClassName`) preserved identically on both states.
- **`SyncStatusBanner.tsx` (`styler` — class refinement only; zero logic/ARIA/copy changes):**
  - Failed wrapper: `appendClassName("alert-error flex items-center justify-between gap-3", className)` (unchanged).
  - Failed message `<span>`: `className="sync-banner-message"` (replaces `text-lg font-bold`).
  - Failed `<Button>` (`text="Retry Sync"`): `className="button btn-secondary sync-banner-retry shrink-0"` (replaces loud uppercase solid amber `btn-primary` with calm matte elevated button that contrasts cleanly against `--danger-tint` while respecting surgical amber discipline).
  - Pending wrapper: `appendClassName("sync-banner-pending", className)`.
  - `<Loader2>`: `className="animate-spin shrink-0"` (keeps `size={16} aria-hidden="true"`).
- **`.alert-error` & Sync Banner CSS (`src/css/index.css` — `styler`):**
  ```css
  .alert-error {
    background-color: var(--danger-tint);
    border: 1px solid var(--danger-border);
    border-radius: var(--radius);
    padding: 1.2rem 1.4rem;
    color: var(--danger);
    font-size: 1.3rem;
    line-height: 1.45;
  }

  .sync-banner-pending {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    padding: 1.2rem 1.4rem;
    background-color: var(--bg-card);
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    color: var(--text-muted);
    font-size: 1.3rem;
    font-weight: 500;
    line-height: 1.4;
  }

  .sync-banner-message {
    font-size: 1.3rem;
    font-weight: 500;
    line-height: 1.4;
  }

  .sync-banner-retry {
    padding: 0.8rem 1.2rem;
    font-size: 1.3rem;
    font-weight: 600;
  }
  ```
- **Toasts (`src/css/index.css` — `styler`; `Toast.tsx` untouched):**
  - Align `.toast` with the matte obsidian & uniform-border guardrails (no `0.4rem` left rail, no hardcoded `rgba(0, 0, 0, 0.45)` shadow, `4.4rem` accessible dismiss target):
    ```css
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 1.2rem;
      padding: 1.2rem 1.4rem;
      background-color: var(--bg-elevated);
      color: var(--text-main);
      border: 1px solid var(--border-color);
      border-radius: var(--radius);
      animation: toastSlideIn 0.2s ease-out;
    }

    .toast-info {
      border-color: var(--border-color);
    }

    .toast-info .toast-icon {
      color: var(--primary);
    }

    .toast-success {
      border-color: var(--success-border);
    }

    .toast-success .toast-icon {
      color: var(--success);
    }

    .toast-error {
      border-color: var(--danger-border);
    }

    .toast-error .toast-icon {
      color: var(--danger);
    }

    .toast-dismiss {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 4.4rem;
      min-height: 4.4rem;
      margin: -0.8rem -0.8rem -0.8rem 0;
      border-radius: var(--radius-sm);
      color: var(--text-muted);
      transition: background-color 0.15s ease, color 0.15s ease;
    }

    .toast-dismiss:hover {
      background-color: var(--bg-card);
      color: var(--text-main);
    }
    ```

---

## 5. Role Ownership Matrix & Execution Order (Collision-Free Split)

Execution sequence: **`tester` (Red)** -> **`implementer`** -> **`styler`** -> **`tester` (Green/Hash Verification)** -> **`verifier`** -> **`reviewer`**.

| Group | File | `tester` | `implementer` | `styler` |
|---|---|---|---|---|
| **Group 1** | `src/shared/inputLimits.ts` | — | **Create:** export `MAX_TEXT_INPUT_LENGTH = 500` | — |
| **Group 1** | `api/_requestFieldValidators.ts` | — | **Edit:** import & use `MAX_TEXT_INPUT_LENGTH` in strict & lenient profile text validators | — |
| **Group 1** | `src/components/ui/TextArea.tsx` | — | **Create:** props interface, `useId()`, `rows = 4`, `maxLength = MAX_TEXT_INPUT_LENGTH`, `showCounter = false`, `aria-describedby` merging, `data-near-limit`, JSX structure (`<div>`, `<label>`, `<textarea className={className}>`, optional counter `<span>`) | **Edit (`className` only):** wire `"textarea-field"`, `"field-label"`, ``className ? `input textarea ${className}` : "input textarea"``, `"char-counter"` |
| **Group 1** | `src/shared/inputLimits.test.ts` | **Create:** unit tests for AC-B1 | — | — |
| **Group 1** | `tests/api/_requestValidation.test.ts` | **Edit:** boundary tests for AC-B2 & AC-B3 | — | — |
| **Group 1** | `src/components/ui/TextArea.test.tsx` | **Create:** behavioral & ARIA tests (AC-T1..T6, zero CSS class assertions) | — | — |
| **Group 2** | `src/css/utils.css` | — | — | **Edit:** add `--bg-overlay: rgba(5, 5, 6, 0.72);` to `:root` |
| **Group 2 & 3** | `src/css/index.css` | — | — | **Edit:** buttons, focus-visible, inputs, textareas, char-counter, badges, progress-bar, frosted bottom-nav, modal overlay/content/header/title/close, alert-error, sync-banner-*, matte uniform-border toasts, reduced-motion rules |
| **Group 3** | `src/components/layout/Layout.tsx` | — | **Edit (copy only):** `"PLAN"` -> `"Plan"`, `"LOGS"` -> `"Logs"`, `"PROFILE"` -> `"Profile"` | — |
| **Group 3** | `src/components/layout/Layout.test.tsx` | **Edit (intentional copy update):** update nav button labels to `"Plan"`, `"Logs"`, `"Profile"` | — | — |
| **Group 3** | `src/components/ui/NavIcon.tsx` | — | — | **Edit (`className` only):** simplify `className` to `` `btn-nav${active ? " active" : ""}` `` |
| **Group 3** | `src/components/ui/Modal.tsx` | — | **Edit (markup only):** remove `Terminal` import and `<Terminal ... />` icon from header | **Edit (`className` only):** apply `"modal-header"`, `"modal-title"`, `"modal-close"` |
| **Group 3** | `src/components/ui/SyncStatusBanner.tsx` | — | — | **Edit (`className` only):** apply `"sync-banner-message"`, `"button btn-secondary sync-banner-retry shrink-0"`, `"sync-banner-pending"`, `"animate-spin shrink-0"` |

- **No-collision guarantee:**
  - Every file touched by both `implementer` and `styler` (`TextArea.tsx`, `Modal.tsx`) has strictly disjoint responsibilities: `implementer` completes logic/imports/markup first (compiling cleanly under `tsc` and `eslint` and passing all behavioral tests), and `styler` modifies **only** `className` attributes afterward.
  - `Toast.tsx`, `TextInput.tsx`, `Button.tsx`, `api/_validateGenerateWeekBody.ts`, and all feature screens remain untouched in Phase 2.

---

## 6. ADR-006 Testing Policy & Exact Test Scope

Per `.memory/projects/decisions/006-skip-tester-for-ui-theme-refactors.md` (ADR-006):

- **Strictly NO CSS/class-name unit tests:** Do **not** write jsdom tests asserting CSS classes, colors, radii, blur filters, or visual layout for Groups 2 or 3 (`src/css/index.css`, `NavIcon.tsx`, `Modal.tsx` styling, `SyncStatusBanner.tsx` styling, `.toast` styling). Visual verification of Groups 2 & 3 happens in the browser/simulator at `390×844` and `375×667`.
- **Exact `tester` scope (4 test files only):**
  1. **New `src/shared/inputLimits.test.ts`** — verifies `MAX_TEXT_INPUT_LENGTH` (AC-B1).
  2. **Updated `tests/api/_requestValidation.test.ts`** — verifies `MAX_TEXT_INPUT_LENGTH` boundary (`500` accepted / `501` rejected) in strict & lenient profile text validators and `feedback` (`1000` accepted / `1001` rejected) in `validateGenerateWeekBody` (AC-B2, AC-B3).
  3. **New `src/components/ui/TextArea.test.tsx`** — verifies `TextArea` behavioral, validation, and accessibility contracts ONLY (AC-T1..AC-T6 below; asserts `data-near-limit`, `aria-describedby`, `rows`, `maxLength`, label linkage, `onChange` — **never** CSS class names).
  4. **Updated `src/components/layout/Layout.test.tsx`** — updates the 4 exact-string nav label assertions from `"PLAN"` / `"LOGS"` / `"PROFILE"` to `"Plan"` / `"Logs"` / `"Profile"` (ADR-006 rule 4 narrow exception for intentional copy update).
- **Existing tests that MUST remain untouched and green:** `Modal.test.tsx`, `SyncStatusBanner.test.tsx`, `Toast.test.tsx`, `App.test.tsx`, `AuthModal.test.tsx`, `FeedbackModal.test.tsx`, `ReportIssueModal.test.tsx`, `ResetProgramModal.test.tsx`, and all other suites via `verifier`'s `npm test`.

---

## 7. Acceptance Criteria

### Group 1 — Backend & Shared Limit (`api` Contract)
- **AC-B1:** `src/shared/inputLimits.ts` exports `MAX_TEXT_INPUT_LENGTH === 500` (safe integer), has zero runtime dependencies, and is extensionless-importable from both `src/` and `api/`.
- **AC-B2:** Both `validateStrictOptionalProfileText` and `validateLenientOptionalProfileText` accept strings of length `MAX_TEXT_INPUT_LENGTH` (`500`) with zero errors, and reject length `MAX_TEXT_INPUT_LENGTH + 1` (`501`) by returning `"None"` and pushing `${fieldPath}: must be at most ${MAX_TEXT_INPUT_LENGTH} characters`.
- **AC-B3:** `validateGenerateWeekBody` accepts `feedback` of length `1000` and rejects `1001` with `"feedback: must be a string of at most 1000 characters"`.
- **AC-B4:** All existing API tests stay green.

### Group 1 — `TextArea` Component Behavior & Accessibility
- **AC-T1:** Renders a `<textarea>` with default `rows={4}` and default `maxLength={MAX_TEXT_INPUT_LENGTH}` (`500`), forwarding `value`, `placeholder`, `disabled`, `onChange`, and arbitrary native textarea props.
- **AC-T2:** When `label` is provided without an explicit `id`, generates a stable `id` via `useId()` and associates `<label htmlFor={id}>` with `<textarea id={id}>` (queryable via `getByLabelText(label)`). When `id` is provided, uses the caller's `id`. When `label` is omitted, renders no `<label>` element and supports `aria-label`.
- **AC-T3:** Character counter is omitted by default (`showCounter` omitted or `false`).
- **AC-T4:** When `showCounter` is `true`, renders `${currentLength} / ${maxLength}` (e.g., `0 / 500`, `12 / 500`, or `5 / 200` with custom `maxLength={200}`), links the counter to the `<textarea>` via `aria-describedby`, and preserves any caller-supplied `aria-describedby` IDs.
- **AC-T5:** Near-limit warning state activates strictly at `>= 90%` of `maxLength`: for `maxLength = 500`, length `449` has no `data-near-limit` attribute while lengths `450` and `500` set `data-near-limit="true"` on the counter element (likewise for custom `maxLength`, e.g., `179` vs `180` for `200`).
- **AC-T6:** Zero inline `style` attributes on any rendered element.

### Group 2 & Group 3 — Visual Primitives, Chrome, Accessibility & Quality Gates
- **AC-U1 (Buttons & Focus):** `.btn-primary`, `.btn-secondary`, `.btn-muted`, `.btn-icon`, `.btn-icon-compact`, `.btn-danger-subtle`, and `.btn-danger` use matte locked tokens, uniform `1px` borders, zero glow, `4.4rem` minimum tap targets (`4rem` for `.btn-icon-compact`), `scale(0.985)` active press feedback (disabled under `prefers-reduced-motion: reduce`), and `2px solid var(--primary)` `:focus-visible` outlines.
- **AC-U2 (Inputs, Textareas, Badges, Progress):** `.input` has recessed `--bg-input`, uniform `1px solid var(--border-color)`, `--text-main` text, `--text-muted` placeholder, `1.6rem` font size (no iOS auto-zoom), and amber border highlight only on `:focus` / `:focus-visible`. `.textarea`, `.char-counter`, `.badge-*`, and native `<progress className="progress-bar">` render cleanly across WebKit/iOS Safari and Firefox with zero inline styles.
- **AC-U3 (Frosted Bottom Nav):** `.bottom-nav` uses `var(--bg-nav)`, `-webkit-backdrop-filter: blur(14px)`, `backdrop-filter: blur(14px)`, `1px solid var(--border-color)` top border, preserves `var(--safe-bottom)` and `--nav-height`, and renders calm title-case `Plan` / `Logs` / `Profile` nav buttons with `aria-current="page"` on the active view and `>= 4.4rem` tap targets.
- **AC-U4 (Modals, Alerts, Banners & Toasts):** `.modal-overlay` uses `var(--bg-overlay)` + `8px` blur; `.modal-content` uses uniform `1px` border, `max-height: 82vh`, `modalEnter` animation, subtle header divider, display-font title without decorative `Terminal` icon, and `4.4rem` accessible close button (`aria-label="Close modal"`). `.alert-error` uses `--danger-tint` + `1px solid var(--danger-border)` + `--danger`. `SyncStatusBanner` keeps distinct `role="status"` pending vs `role="alert"` failed (with `Retry Sync`) states. `.toast` uses uniform `1px` border (no `0.4rem` left accent rail, no hardcoded shadow) and `4.4rem` dismiss tap target.
- **AC-Q1 (Gates):** `npx eslint src api tests`, `npm run typecheck`, `npm test`, and `npm run build` all exit `0`.
