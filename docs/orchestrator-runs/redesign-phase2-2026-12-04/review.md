# Code Review — Phase 2 (`redesign-phase2-2026-12-04`)

- **Verdict:** `PASS`
- **Branch / Base Commit:** `ui-redesign` @ `ce4cc74d86ca798bf082fda206fff0db48d3efb9`
- **Reviewed Against:**
  - `.memory/knowledge/coding-standards.md`
  - `docs/orchestrator-runs/redesign-phase2-2026-12-04/spec.md`
  - `docs/orchestrator-runs/redesign-phase2-2026-12-04/red-proof.md`
  - `docs/orchestrator-runs/redesign-phase2-2026-12-04/green-report-round-1.md`
  - `docs/orchestrator-runs/redesign-phase2-2026-12-04/verification.md`
  - `docs/orchestrator-runs/redesign-phase2-2026-12-04/log.md`

---

## 1. Diff & Working Tree Audit

Inspected via `fitgen-dev-tools-reviewer` (`git_status_diff`: `rev_parse`, `status`, `diff_stat`, `diff`) plus full reads of all untracked Phase 2 files:

- **Pre-existing baseline-dirty files (excluded per `log.md`):** `package.json`, `package-lock.json`.
- **In-scope modified tracked files (9):**
  - `api/_requestFieldValidators.ts`
  - `src/components/layout/Layout.tsx`
  - `src/components/layout/Layout.test.tsx`
  - `src/components/ui/Modal.tsx`
  - `src/components/ui/NavIcon.tsx`
  - `src/components/ui/SyncStatusBanner.tsx`
  - `src/css/utils.css`
  - `src/css/index.css`
  - `tests/api/_requestValidation.test.ts`
- **In-scope new files (4):**
  - `src/shared/inputLimits.ts`
  - `src/shared/inputLimits.test.ts`
  - `src/components/ui/TextArea.tsx`
  - `src/components/ui/TextArea.test.tsx`
- **Out-of-scope / protected files confirmed untouched:** `Toast.tsx`, `TextInput.tsx`, `Button.tsx`, `api/_validateGenerateWeekBody.ts`, all feature screens, `dist/`, `ios/`, `node_modules/`, `.env`, `.memory/`.
- **ADR-001 (File Deletions):** Zero deletions.

---

## 2. Spec & Acceptance Criteria Audit

### Group 1 — Shared Limit, Server Validators & `TextArea` (`AC-B1..AC-B4`, `AC-T1..AC-T6`)

- **`src/shared/inputLimits.ts` (`AC-B1`):** Pure, zero-dependency, edge-safe TypeScript module exporting only `MAX_TEXT_INPUT_LENGTH = 500`. Extensionless-importable from both `src/` and `api/`. **PASS.**
- **`api/_requestFieldValidators.ts` (`AC-B2`, `AC-B3`, `AC-B4`):** Uses extensionless import `../src/shared/inputLimits` and replaces hardcoded `500` in both `validateStrictOptionalProfileText` and `validateLenientOptionalProfileText` with `MAX_TEXT_INPUT_LENGTH`, preserving exact error message text, `null`/`undefined` -> `"None"`, and legacy `string[]` validation. `api/_validateGenerateWeekBody.ts` remains untouched (`feedback` capped at `1000`). **PASS.**
- **`src/components/ui/TextArea.tsx` (`AC-T1..AC-T6`):**
  - 81 LOC, domain-agnostic primitive in `src/components/ui/`, strict TypeScript (`TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>`).
  - Defaults `rows = 4`, `maxLength = MAX_TEXT_INPUT_LENGTH`, `showCounter = false`.
  - Uses `useId()` for `resolvedId = id ?? generatedId`, linking `<label htmlFor={resolvedId}>` and `<textarea id={resolvedId}>`; omits `<label>` when `label` is undefined.
  - Safe `currentLength` derivation for `string`, `number`, `readonly string[]`, or `undefined`.
  - `hasFiniteLimit` guard (`typeof maxLength === "number" && Number.isFinite(maxLength) && maxLength > 0`) and strict `>= 90%` threshold (`currentLength >= maxLength * 0.9`) exposing `data-near-limit={isNearLimit ? "true" : undefined}` with exact `${currentLength} / ${maxLength}` copy.
  - Non-clobbering `aria-describedby` merging (`[ariaDescribedBy, counterId].filter(Boolean).join(" ") || undefined`) and no `aria-live` spam on keystrokes.
  - Zero inline styles. **PASS.**

### Group 2 & Group 3 — Core CSS Primitives & App Chrome (`AC-U1..AC-U4`)

- **Guardrails Check:**
  - Zero inline styles (`style={{ ... }}`) across all changed/created JSX files.
  - Zero hardcoded hex or raw `rgba(...)` color literals in `src/css/index.css`; `--bg-overlay: rgba(5, 5, 6, 0.72);` added cleanly to `:root` in `src/css/utils.css`.
  - Zero neon glows, zero drop-shadow halos, uniform `1px` borders throughout (`.modal-content` shadow removed; `.toast` `0.4rem` left rail and `rgba` shadow removed).
  - Cascade guardrail honored: shared button layout/padding defaults live inside `:where(...)` (zero specificity) and `:where(.btn-icon)` allows variant composition (`btn-icon btn-primary`, `btn-icon btn-danger-subtle`) without `!important`.
  - Capacitor iOS rules honored: `4.4rem` minimum tap targets (`4rem` for `.btn-icon-compact` and `.btn-show-password`), `1.6rem` input/textarea font size (prevents iOS auto-zoom), `-webkit-backdrop-filter` paired with `backdrop-filter` on frosted overlays/nav, and `--safe-bottom` / `--nav-height` preserved.
- **`AC-U1` (Buttons & Focus):** All button variants (`.btn-primary`, `.btn-secondary`, `.btn-muted`, `.btn-icon`, `.btn-icon-compact`, `.btn-danger-subtle`, `.btn-danger`), active `scale(0.985)` press feedback, universal `:focus-visible` `2px solid var(--primary)` outline, and `@media (prefers-reduced-motion: reduce)` overrides match `spec.md` §3.1–3.2. **PASS.**
- **`AC-U2` (Inputs, Textareas, Badges, Progress):** `.input` (with `.input-bordered` ordered before `:focus` / `:focus-visible`), `.textarea-field`, `.field-label`, `.textarea`, `.char-counter`, `.char-counter[data-near-limit="true"]`, `.badge*`, and cross-browser native `<progress className="progress-bar">` match `spec.md` §3.3–3.4. **PASS.**
- **`AC-U3` (Frosted Bottom Nav):** `Layout.tsx` updates nav labels to calm title case (`"Plan"`, `"Logs"`, `"Profile"`); `NavIcon.tsx` simplifies `className` to `` `btn-nav${active ? " active" : ""}` `` while preserving `aria-current="page"`; `.bottom-nav` and `.btn-nav` CSS match `spec.md` §4.1. **PASS.**
- **`AC-U4` (Modals, Alerts, Banners & Toasts):**
  - `Modal.tsx` removes decorative `Terminal` icon import/element and applies `"modal-header"`, `"modal-title"`, `"modal-close"` while keeping `role="dialog"`, `aria-modal="true"`, `aria-label={title}`, `aria-label="Close modal"`, Escape dismissal via `onCloseRef`, and backdrop click handling intact.
  - `SyncStatusBanner.tsx` preserves strict failed (`role="alert"` + `Retry Sync`) over pending (`role="status"` + `aria-live="polite"`) over idle (`null`) precedence and `appendClassName` forwarding with calm matte classes.
  - `.modal-*`, `.alert-error`, `.sync-banner-*`, and matte uniform-border `.toast*` CSS match `spec.md` §4.2–4.3. **PASS.**

---

## 3. Coding Standards & Contract Compliance

- **Data / Storage / API contracts:** Zero changes to Firestore schemas, `localStorage` persistence, hooks, context providers, or API request/response shapes. No direct `localStorage` access and no un-awaited Firestore writes anywhere in the diff.
- **React & TypeScript conventions:** Function components with `export default function`, named hook/type imports, no `React.` namespace, no `any`, no CSS imports in components, clean prop destructuring, domain-agnostic UI primitives.
- **TDD & ADR-006 compliance:**
  - `red-proof.md` recorded clean spec-driven failures across all 4 frozen test files (`4 failed | 67 passed`, `16 failed | 1067 passed`).
  - Human-authorized test-harness fix in `src/components/ui/TextArea.test.tsx` (`350d7dbc...` -> `020052a6...`) replaced only the jsdom dynamic-import shim with static imports, preserving all 11 behavioral/a11y assertions identically and containing zero CSS class-name assertions.
  - `green-report-round-1.md` and `log.md` (Stage 9) verified all 4 active frozen SHA-1 hashes `HOLD` with zero added or removed test files.
- **Quality Gates (`AC-Q1`, `verification.md`):**
  - `npx eslint src api tests` -> exit `0`
  - `npm run typecheck` -> exit `0`
  - `npm test` -> exit `0` (71/71 files, 1083/1083 tests)
  - `npm run build` -> exit `0` (1806 modules)

---

## 4. Non-Blocking Notes

1. **`.rest-timer-overlay` token cleanup (`src/css/index.css`):** Replaced pre-existing hardcoded `rgba(5, 5, 5, 0.7)` with `var(--bg-overlay)` (`rgba(5, 5, 6, 0.72)`) and added `-webkit-backdrop-filter: blur(15px)`. This directly enforces `spec.md` §1 Guardrails #3 (zero hardcoded colors outside `:root` in `index.css`) and #5 (WebKit backdrop prefix) without altering layout or behavior.

---

## Findings

- **Blocking issues:** None.
- **Verdict:** **PASS** — ready for human commit/review approval.

```text
HANDOFF
phase: 10
from: reviewer
to: orchestrator
status: pass
files: docs/orchestrator-runs/redesign-phase2-2026-12-04/review.md
contract: PASS — All Phase 2 code, CSS, and test changes conform to .memory/knowledge/coding-standards.md, approved spec.md (AC-B1..B4, AC-T1..T6, AC-U1..U4, AC-Q1, ADR-001, ADR-006), red-proof.md, green-report-round-1.md, and verification.md with zero blocking findings.
evidence: fitgen-dev-tools-reviewer git_status_diff (rev_parse -> ui-redesign @ ce4cc74d86ca798bf082fda206fff0db48d3efb9, status, diff_stat, full diff) -> exit 0; read .memory/knowledge/coding-standards.md, spec.md, red-proof.md, green-report-round-1.md, verification.md, log.md, and all 13 Phase 2 source/CSS/test files
open: human (review summary & commit approval)
```
