# Phase 6 Group 3 Spec: Reusable Toast Component, Reset Program Modal Extraction & Unused-Import / Lint Cleanup (Items 6.5 & 6.7)

- **Run ID:** `phase-6-group-3-toast-reset-modal-and-lint-cleanup-2026-11-28`
- **Phase Objective (`REFACTOR_PLAN.md` Phase 6):** "Clearer structure and fewer unnecessary re-renders. Done when: `npm run lint` passes with no warnings."
- **Source Plan:** `REFACTOR_PLAN.md` lines 203 & 205 (Items 6.5 & 6.7)
- **Styler required: yes** (new reusable `Toast` & `ToastProvider` UI surface requires dedicated semantic CSS classes, `:root` token styling, top safe-area fixed positioning above modals/rest-timer/bottom-nav, slide-in animation, and `prefers-reduced-motion` support in `src/css/index.css` and `src/css/animations.css`)

---

## 1. Goal, Scope & Explicit Non-Goals

### In Scope (Phase 6 Group 3)
1. **Item 6.5 — Replace `alert()` with a reusable `Toast` component & isolated toast notification layer:**
   - Complete audit of all 47 JS/JSX files in `src/` confirmed **1 remaining `alert()` call**: `src/hooks/useAuth.js` line 29 (`alert("Account successfully created! Welcome email sent.");` inside `handleSignUp`). Zero other `alert()`, `window.alert()`, or `confirm()` calls exist in `src/`.
   - Create a domain-agnostic, memoized notification layer aligned with Phase 6 Group 1's split `AuthContext`/`DataContext` architecture:
     - `src/context/ToastContext.js` (plain `.js`, no JSX): exports `TOAST_VARIANTS`, `DEFAULT_TOAST_DURATION`, `MAX_VISIBLE_TOASTS`, `ToastContext`, and strict `useToastContext()` guard hook.
     - `src/components/ui/Toast.jsx`: domain-agnostic presentational + timer-lifecycle UI primitive supporting `"info"`, `"success"`, and `"error"` variants, auto-dismiss with clean timer teardown, manual dismiss button, and full ARIA live-region accessibility.
     - `src/components/ui/ToastProvider.jsx`: isolated state owner providing referentially stable `{ showToast, dismissToast, clearToasts }` via `useMemo` + `useCallback`, capping stacked toasts at 3, and rendering the toast viewport without re-rendering `App`, `AuthContext`, `DataContext`, or `useToastContext()` consumers.
   - Mount `<ToastProvider>` at the top of `src/App.jsx` (outside `AuthContext.Provider`, `DataContext.Provider`, and `<Modal>` so toasts survive modal close and view transitions, while keeping `AuthContext`'s 4 keys and `DataContext`'s 21 keys strictly unchanged).
   - Inject optional `showToast` into `src/hooks/useAuth.js` (keeping `useAuth` free of internal React hooks so existing plain-function tests in `src/hooks/useAuth.test.js` continue passing) and replace `alert(...)` in `handleSignUp` with `showToast?.({ message: "Account successfully created! Welcome email sent.", variant: TOAST_VARIANTS.SUCCESS })`.
   - Wire `useToastContext()` in `src/features/auth/AuthModal.jsx` to pass `showToast` to `useAuth({ setShowAuth: onClose, showToast })` (and add accessible `type="button"` + `aria-label` to the icon-only password toggle button while touching `AuthModal.jsx`).
2. **Item 6.7 — Extract Reset Program modal & remove verified unused imports / lint warnings:**
   - Extract the Reset Program confirmation modal from `src/components/screens/ProfileScreen.jsx` into `src/features/profile/ResetProgramModal.jsx` (mirroring `src/features/auth/DeleteAccountModal.jsx` and `src/features/workout/DayDetailModal.jsx`), preserving 100% of existing behavior:
     - History-preservation warning copy (`plan` and `profile` cleared; workout history preserved).
     - Distinct sync-pending (`role="status"`, `"Still syncing your cloud data..."`) vs. sync-failed (`role="alert"`, `syncError?.message || "Failed to sync your cloud data."` + `"Retry Sync"` button) UI states — never masking sync errors as loading.
     - Pending reset state (`"Resetting..."`, `aria-busy="true"`, disabled Cancel/Confirm, synchronous `useRef` double-submit guard, blocked close/backdrop dismissal while in flight).
     - Error + Retry recovery (`role="alert"`, `"Retry"` button, stale error cleared on close/reopen).
   - Remove the **2 verified unused imports** across all 47 JS/JSX files in `src/` (both capitalized icon imports previously masked by `varsIgnorePattern: "^[A-Z_]"` in `eslint.config.js`):
     1. `Settings` in `src/components/screens/ProfileScreen.jsx` (line 4).
     2. `Bot` in `src/features/workout/FeedbackModal.jsx` (line 3).
   - Ensure both `npx eslint src api` and `npm run lint` (`eslint .`) exit `0` with 0 errors and 0 warnings.

### Explicit Non-Goals (Out of Scope)
- **No persisted data-shape changes:** Firestore documents (`users/{uid}` and `users/{uid}/workouts/{workoutId}`), `profile`, `plan`, `workouts`, and `localStorage` (`STORAGE_KEYS.ACTIVE_WORKOUT = "fitgen:active:v1"`) MUST remain byte-for-byte compatible.
- **No `AuthContext` or `DataContext` shape changes:** `AuthContext` MUST remain strictly the 4 keys `["setShowAuth", "setUser", "showAuth", "user"]`, and `DataContext` MUST remain strictly the 21 keys from Phase 6 Group 1.
- **No Phase 7 work:** Do NOT add GitHub Actions CI, Firestore rules tests, TypeScript, routers, or state libraries.
- **No unrelated behavior changes:** Do NOT change `handleResetPassword` error/toast behavior in `useAuth.js`, do NOT modify `DeleteAccountModal.jsx`, `Modal.jsx`, `Button.jsx`, `TextInput.jsx`, `RestTimer.jsx`, or `eslint.config.js`.
- **Pre-existing out-of-band files MUST NOT be touched:** Do NOT touch `MODULARIZATION_TS_PLAN.md` or `REFACTOR_PLAN.md`.

---

## 2. Exact File Inventory

**Styler required: yes**

### Files to Create
| Path | Owner | Purpose |
|---|---|---|
| `src/context/ToastContext.js` | `implementer` | Plain `.js` module exporting `TOAST_VARIANTS`, `DEFAULT_TOAST_DURATION`, `MAX_VISIBLE_TOASTS`, `ToastContext`, and strict `useToastContext()` guard hook |
| `src/components/ui/Toast.jsx` | `implementer` | Domain-agnostic Toast UI primitive (`info` / `success` / `error`), ARIA live region, auto-dismiss lifecycle with ref-safe timer cleanup, and manual dismiss button |
| `src/components/ui/ToastProvider.jsx` | `implementer` | Isolated toast state owner, memoized context provider (`{ showToast, dismissToast, clearToasts }`), max-3 stacking cap, and fixed `.toast-container` viewport |
| `src/features/profile/ResetProgramModal.jsx` | `implementer` | Extracted Reset Program confirmation modal with sync-pending/sync-failed banners, in-flight double-submit/close guards, and error/Retry recovery |
| `src/components/ui/Toast.test.jsx` | `tester` | Unit tests for `Toast` variants, ARIA roles/attributes, empty-message guard, manual dismiss, fake-timer auto-dismiss, timer cleanup, persistent mode (`duration={0}` / `null`), and callback-identity stability |
| `src/components/ui/ToastProvider.test.jsx` | `tester` | Unit/integration tests for `useToastContext()` guard throw, `showToast` (object & string shorthand), `dismissToast`, `clearToasts`, max-3 eviction, independent timers, and zero consumer re-renders (`React.memo` probe) |
| `src/features/profile/ResetProgramModal.test.jsx` | `tester` | Unit tests for `ResetProgramModal` closed/open rendering, history-preservation copy, distinct sync-pending vs. sync-failed + Retry Sync states, pending/double-submit/close-blocking, failure + Retry recovery, and stale-error reset on reopen |

### Files to Modify
| Path | Owner | Summary of Changes |
|---|---|---|
| `src/App.jsx` | `implementer` | Wrap `AuthContext.Provider` / `DataContext.Provider` tree in `<ToastProvider>` |
| `src/hooks/useAuth.js` | `implementer` | Accept optional `showToast` parameter; replace `alert("Account successfully created! Welcome email sent.")` in `handleSignUp` with `showToast?.({ message: "Account successfully created! Welcome email sent.", variant: TOAST_VARIANTS.SUCCESS })`; guard `setShowAuth?.(false)` in `handleSignUp` and `handleLogin` |
| `src/features/auth/AuthModal.jsx` | `implementer` | Consume `const { showToast } = useToastContext()` and pass `showToast` to `useAuth({ setShowAuth: onClose, showToast })`; add `type="button"` and `aria-label={showPassword ? "Hide password" : "Show password"}` on password-toggle `<Button>` |
| `src/components/screens/ProfileScreen.jsx` | `implementer` | Remove unused `Settings` import; remove inline reset state (`isResetting`, `resetError`, `isResettingRef`, `handleCloseResetModal`, `handleConfirmReset`) and inline Reset Program `<Modal>`; render `<ResetProgramModal>` conditionally when `activeModal === "reset"` |
| `src/features/workout/FeedbackModal.jsx` | `implementer` | Remove unused `Bot` import from `"lucide-react"` |
| `src/css/index.css` | `styler` | Add `.toast-container`, `.toast`, `.toast-info`, `.toast-success`, `.toast-error`, `.toast-icon`, `.toast-message`, `.toast-dismiss`, and `@media (prefers-reduced-motion: reduce)` rules per Section 5 Styler Contract |
| `src/css/animations.css` | `styler` | Add `@keyframes toastSlideIn` animation per Section 5 Styler Contract |
| `src/hooks/useAuth.test.js` | `tester` | Preserve all existing tests; add `handleSignUp` tests verifying `showToast` invocation, zero `globalThis.alert` calls, optional `showToast`/`setShowAuth` safety, and failure path |
| `src/features/auth/AuthModal.test.jsx` | `tester` | Wrap `<AuthModal>` renders with real `<ToastProvider>`; preserve all existing mode-switch tests; add signup success toast integration test (zero `alert()` calls), signup error inline test (no success toast), and accessible password-toggle button check |
| `src/App.test.jsx` | `tester` | Preserve all existing tests (including disjoint 4/21 key partition and Auth/Data isolation); add `ToastProvider` integration test proving `showToast`/`dismissToast` do not re-render `AuthOnlyProbe` or `DataOnlyProbe` and do not change `AuthContext`/`DataContext` references |

### Files to Delete
None.

---

## 3. Item 6.5 — Toast Architecture, Contracts & Replaced `alert()` Call Sites

### 3.1 Component & Provider Hierarchy

```text
App (src/App.jsx)
 └─ ToastProvider (src/components/ui/ToastProvider.jsx)
     ├─ ToastContext.Provider (value = memoized { showToast, dismissToast, clearToasts })
     │   └─ AuthContext.Provider (value = memoized 4-key authContextValue)
     │       └─ DataContext.Provider (value = memoized 21-key dataContextValue)
     │           ├─ <div className="app-container"> ... Layout / ActiveViewComponent ... </div>
     │           └─ <Modal isOpen={showAuth} onClose={handleCloseAuth} title="LOGIN OR SIGNUP">
     │               └─ <AuthModal onClose={handleCloseAuth} />   <-- consumes useToastContext(), injects showToast into useAuth()
     └─ [when toasts.length > 0]
         <div className="toast-container" aria-label="Notifications">
           └─ <Toast key={toast.id} message={...} variant={...} duration={...} onDismiss={...} />
```

**Re-render Isolation Invariants:**
1. `ToastProvider` owns `const [toasts, setToasts] = useState([])` locally — `App` holds ZERO toast state.
2. `showToast`, `dismissToast`, and `clearToasts` are wrapped in `useCallback(..., [])` using refs and functional state updaters (`setToasts((prev) => ...)`), and `contextValue` is wrapped in `useMemo(() => ({ showToast, dismissToast, clearToasts }), [showToast, dismissToast, clearToasts])`.
3. Because `App` does not re-render when `ToastProvider` updates `toasts`, React bails out of re-rendering `ToastProvider`'s `children` prop, and because `ToastContext`'s `value` reference never changes, **zero** `AuthContext`, `DataContext`, or `useToastContext()` consumers re-render when toasts appear, stack, or auto-dismiss.
4. Because `ToastProvider` renders outside `<Modal>` and outside screen switching, a toast triggered right before closing `AuthModal` (such as after signup) remains visible across modal unmount and view navigation (`VIEWS.WELCOME` -> `VIEWS.PROFILE`).

---

### 3.2 `src/context/ToastContext.js` (Plain `.js` — Zero JSX)

Putting constants alongside the context and guard hook in a plain `.js` module avoids `react-refresh/only-export-components` warnings in `Toast.jsx` and `ToastProvider.jsx`.

#### Exports
```js
import { createContext, useContext } from "react";

export const TOAST_VARIANTS = Object.freeze({
  INFO: "info",
  SUCCESS: "success",
  ERROR: "error",
});

export const DEFAULT_TOAST_DURATION = 4000;
export const MAX_VISIBLE_TOASTS = 3;

export const ToastContext = createContext(null);

export function useToastContext() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error(
      "useToastContext must be used within a ToastContext.Provider"
    );
  }
  return context;
}
```

#### Context Value Shape (3 keys — sorted: `["clearToasts", "dismissToast", "showToast"]`)
| Key | Signature | Behavior |
|---|---|---|
| `showToast` | `(input: string \| { message: string, variant?: "info" \| "success" \| "error", duration?: number \| null }) => string \| null` | Validates `message` (must be non-empty trimmed string; otherwise returns `null` without enqueuing). Normalizes unknown variants to `TOAST_VARIANTS.INFO` (`"info"`). Defaults `duration` to `DEFAULT_TOAST_DURATION` (`4000`) when `undefined`; preserves `null` or `<= 0` for persistent toasts. Generates unique monotonic `id` (`"toast-1"`, `"toast-2"`, ...), appends to stack, evicts oldest toast if count exceeds `MAX_VISIBLE_TOASTS` (`3`), and returns `id`. |
| `dismissToast` | `(id: string) => void` | Removes the toast with matching `id` from the visible stack (no-op if not found). |
| `clearToasts` | `() => void` | Removes all visible toasts (`setToasts([])`). |

---

### 3.3 `src/components/ui/Toast.jsx`

Domain-agnostic UI primitive. Single default export (`export default function Toast(...)`) compliant with `react-refresh/only-export-components` and `.memory/knowledge/coding-standards.md`. MUST NOT import any CSS file or reference any domain concept.

#### Props Signature
| Prop | Type | Default | Description |
|---|---|---|---|
| `message` | `string` | (required) | Notification message text. If non-string or `message.trim().length === 0`, component returns `null` and schedules no timer. |
| `variant` | `"info" \| "success" \| "error"` | `"info"` | Visual & semantic variant. Any unrecognized value safely normalizes to `"info"`. |
| `onDismiss` | `() => void` | `undefined` | Invoked on manual close click or auto-dismiss expiration. When a function, renders the dismiss button. |
| `duration` | `number \| null` | `DEFAULT_TOAST_DURATION` (`4000`) | Auto-dismiss delay in ms. Only schedules a timer when `typeof duration === "number" && Number.isFinite(duration) && duration > 0 && typeof onDismiss === "function"`. Values `0`, `null`, negative, `NaN`, or `Infinity` disable auto-dismiss (persistent toast). |

#### Variant Mapping (Icons, Classes & ARIA)
| Normalized `variant` | Modifier Class | Icon (`lucide-react`, `size={18}`, `aria-hidden="true"`) | `role` | `aria-live` | `aria-atomic` |
|---|---|---|---|---|---|
| `"info"` | `toast-info` | `Info` | `"status"` | `"polite"` | `"true"` |
| `"success"` | `toast-success` | `CheckCircle2` | `"status"` | `"polite"` | `"true"` |
| `"error"` | `toast-error` | `AlertCircle` | `"alert"` | `"assertive"` | `"true"` |

#### Timer Lifecycle & Cleanup Contract
- Store `onDismiss` in a `useRef` (`onDismissRef.current = onDismiss` updated inside `useEffect`), so re-rendering with a fresh inline `onDismiss` callback (e.g., when a second toast is added to `ToastProvider`) does **NOT** reset the active countdown timer.
- Schedule `setTimeout(() => onDismissRef.current?.(), duration)` inside `useEffect` depending on `[isValidMessage, hasDismiss, duration, message, normalizedVariant]` and return `() => clearTimeout(timerId)`.
- Guarantees:
  1. Unmounting `<Toast>` (or manual dismiss triggering unmount) immediately clears the pending timeout — zero timer leaks and zero duplicate `onDismiss()` invocations.
  2. Changing `message` or `variant` on a reused standalone `<Toast>` cleanly clears the previous timer and starts a fresh `duration` window.
  3. Passing `duration={0}` or `duration={null}` schedules zero timers.

#### Exact Rendered JSX Structure (Handoff to Styler)
```jsx
<div
  role={isError ? "alert" : "status"}
  aria-live={isError ? "assertive" : "polite"}
  aria-atomic="true"
  className={`toast toast-${normalizedVariant}`}
>
  <Icon size={18} className="toast-icon shrink-0" aria-hidden="true" />
  <span className="toast-message">{message}</span>
  {hasDismiss && (
    <button
      type="button"
      onClick={onDismiss}
      className="toast-dismiss shrink-0"
      aria-label="Dismiss notification"
    >
      <X size={16} aria-hidden="true" />
    </button>
  )}
</div>
```
*(Use `createElement(Icon, { size: 18, className: "toast-icon shrink-0", "aria-hidden": "true" })` or statically map `<Info />` / `<CheckCircle2 />` / `<AlertCircle />` so `eslint-plugin-react-hooks` `react-hooks/static-components` never flags dynamic component creation.)*

---

### 3.4 `src/components/ui/ToastProvider.jsx`

Single default export (`export default function ToastProvider({ children })`).

#### Internal State & Normalization
- `const [toasts, setToasts] = useState([]);`
- `const nextIdRef = useRef(0);`
- `showToast = useCallback((input) => { ... }, [])`:
  1. Extract `{ message, variant, duration }`:
     - If `typeof input === "string"`, treat as `{ message: input }`.
     - If `input && typeof input === "object"`, read `input.message`, `input.variant`, `input.duration`.
     - Otherwise return `null`.
  2. Validate `typeof message === "string" && message.trim().length > 0`; if not, return `null`.
  3. Normalize `variant` against `Object.values(TOAST_VARIANTS)` (fallback `TOAST_VARIANTS.INFO`).
  4. Resolve `resolvedDuration = duration === undefined ? DEFAULT_TOAST_DURATION : duration`.
  5. Allocate `id = `toast-${++nextIdRef.current}``.
  6. Enqueue with max-stack eviction:
     ```js
     setToasts((prev) => {
       const trimmed =
         prev.length >= MAX_VISIBLE_TOASTS
           ? prev.slice(prev.length - (MAX_VISIBLE_TOASTS - 1))
           : prev;
       return [
         ...trimmed,
         {
           id,
           message: message.trim(),
           variant: normalizedVariant,
           duration: resolvedDuration,
         },
       ];
     });
     return id;
     ```
- `dismissToast = useCallback((id) => { setToasts((prev) => prev.filter((item) => item.id !== id)); }, []);`
- `clearToasts = useCallback(() => { setToasts([]); }, []);`
- `contextValue = useMemo(() => ({ showToast, dismissToast, clearToasts }), [showToast, dismissToast, clearToasts]);`

#### Toast Viewport Rendering
- Only mount `<div className="toast-container" aria-label="Notifications">` when `toasts.length > 0`.
- Do **NOT** put `role="status"` or `role="alert"` on `.toast-container` — each mounted `<Toast>` owns its own live-region role. When `toasts.length === 0`, zero `status` or `alert` roles are added to the DOM, preventing false positives in screens/tests asserting `queryByRole("status") === null` or `queryByRole("alert") === null`.

---

### 3.5 Replaced `alert()` Call Sites Audit & Exact Behavior

Full audit across all 47 JS/JSX files in `src/`:

| Call Site | Previous Code | Replacement Behavior |
|---|---|---|
| `src/hooks/useAuth.js` line 29 (`handleSignUp`) | `alert("Account successfully created! Welcome email sent.");` | `showToast?.({ message: "Account successfully created! Welcome email sent.", variant: TOAST_VARIANTS.SUCCESS });` |
| All other 46 JS/JSX files in `src/` | Verified **0** calls to `alert()`, `window.alert()`, or `confirm()` | None required |

#### Detailed `useAuth.js` Contract
- Signature:
  ```js
  export function useAuth({
    user,
    clearStorage,
    setShowAuth,
    deleteAll,
    showToast,
  } = {})
  ```
- Remains a **plain hook/factory function with zero internal React hooks** so direct non-React invocations in `src/hooks/useAuth.test.js` remain 100% valid.
- Return keys remain strictly the same 5 handlers: `{ handleSignUp, handleLogin, handleResetPassword, handleLogout, handleDeleteAccount }`.
- `handleSignUp(userData)` exact execution order:
  1. `await authService.signUp(userData.email, userData.password);`
  2. `sendWelcomeMessage(userData.email);`
  3. `showToast?.({ message: "Account successfully created! Welcome email sent.", variant: TOAST_VARIANTS.SUCCESS });`
  4. `setShowAuth?.(false);`
  - On `authService.signUp` rejection: logs `"Signup failed"`, throws `new Error("Failed to Sign up. Try again.")`, and invokes **none** of `sendWelcomeMessage`, `showToast`, `setShowAuth`, or `alert`.
- `handleLogin(userData)`: guard `setShowAuth?.(false)` identically for safety when omitted; behavior unchanged.

#### Detailed `AuthModal.jsx` Wiring
- Import `{ useToastContext }` from `"../../context/ToastContext"`.
- Inside `AuthModal({ onClose })`:
  ```js
  const { showToast } = useToastContext();
  const { handleSignUp, handleLogin, handleResetPassword } = useAuth({
    setShowAuth: onClose,
    showToast,
  });
  ```
- Also add `type="button"` and `aria-label={showPassword ? "Hide password" : "Show password"}` to the password visibility toggle `<Button>` (lines 86–90) to satisfy `.memory/knowledge/coding-standards.md` ("Icon-only buttons need an accessible name (`aria-label`)") without changing any existing behavior.

---

## 4. Item 6.7 — Reset Program Modal Extraction & Unused-Import / Lint Cleanup

### 4.1 `src/features/profile/ResetProgramModal.jsx`

#### Component Hierarchy
```text
ProfileScreen (src/components/screens/ProfileScreen.jsx)
 ├─ Profile summary card + sync/logout banners + action buttons
 ├─ [activeModal === "delete-account"] -> <DeleteAccountModal isOpen onClose={...} onConfirmDelete={handleDeleteAccount} />
 ├─ [activeModal === "reset"]          -> <ResetProgramModal
 │                                           isOpen
 │                                           onClose={() => setActiveModal(null)}
 │                                           onConfirmReset={onResetSystem}
 │                                           isSyncPending={isSyncPending}
 │                                           isSyncFailed={isSyncFailed}
 │                                           syncError={syncError}
 │                                           onRetrySync={retrySync}
 │                                         />
 └─ [activeModal === "report"]         -> <Modal title="File Report"> ... </Modal>
```

#### Exports & Props Signature
- **Path:** `src/features/profile/ResetProgramModal.jsx`
- **Export:** `export default function ResetProgramModal({ isOpen, onClose, onConfirmReset, isSyncPending = false, isSyncFailed = false, syncError = null, onRetrySync })`
- **Props Table:**
  | Prop | Type | Default | Description |
  |---|---|---|---|
  | `isOpen` | `boolean` | (required) | Passed directly to `<Modal isOpen={isOpen} ...>` |
  | `onClose` | `() => void` | (required) | Invoked on Cancel, modal `X` button, backdrop click (when not resetting), and after `onConfirmReset()` resolves |
  | `onConfirmReset` | `() => Promise<void>` | (required) | Async reset handler (`handleResetSystem` from `DataContext`) that clears only `plan` and `profile` while preserving workout history |
  | `isSyncPending` | `boolean` | `false` | `true` when authenticated user's initial/retry cloud sync is in flight (`!isSynced && !syncError`) |
  | `isSyncFailed` | `boolean` | `false` | `true` when cloud sync has errored (`!isSynced && Boolean(syncError)`) |
  | `syncError` | `Error \| null` | `null` | Cloud sync error object whose `.message` is surfaced when `isSyncFailed` is `true` |
  | `onRetrySync` | `() => void` | `undefined` | Invoked when clicking `"Retry Sync"` inside the sync-failed alert banner |

#### Internal State & Guards
- `const [isResetting, setIsResetting] = useState(false);`
- `const [resetError, setResetError] = useState(null);`
- `const isResettingRef = useRef(false);`
- `handleClose`:
  - Returns immediately if `isResettingRef.current || isResetting`.
  - Clears `setResetError(null)` (ensures stale error does not linger if a standalone caller toggles `isOpen` without unmounting) and calls `onClose()`.
- `handleConfirm`:
  - Returns immediately if `isResettingRef.current || isSyncPending || isSyncFailed`.
  - Sets `isResettingRef.current = true`, `setIsResetting(true)`, `setResetError(null)`.
  - `await onConfirmReset();` -> on success, calls `onClose()`.
  - On rejection, sets `setResetError(error?.message || "Failed to reset program. Please try again.")` and keeps modal open.
  - `finally`: sets `isResettingRef.current = false`, `setIsResetting(false)`.

#### Distinct UI States Matrix (Errors MUST NEVER Be Masked as Loading)
| State | Condition | Banner Rendered | Confirm Button Text & Attributes | Cancel & Close |
|---|---|---|---|---|
| **Sync Ready (Idle)** | `!isSyncFailed && !isSyncPending && !isResetting && !resetError` | None | `"Reset Program"`, `disabled={false}`, `aria-busy={false}` | Enabled |
| **Sync Pending** | `!isSyncFailed && isSyncPending` | `role="status"` + `aria-live="polite"`, `.card p-3`, `<Loader2 className="animate-spin" size={16} aria-hidden="true" />`, `"Still syncing your cloud data..."` (NO `role="alert"`, NO `"Retry Sync"`) | `"Reset Program"`, `disabled={true}` | Enabled (unless `isResetting`) |
| **Sync Failed** | `isSyncFailed` | `role="alert"`, `.alert-error`, `{syncError?.message \|\| "Failed to sync your cloud data."}`, `<Button type="button" text="Retry Sync" onClick={() => onRetrySync?.()} />` (NO `"Still syncing..."` banner) | `"Reset Program"`, `disabled={true}` | Enabled (unless `isResetting`) |
| **Reset Pending** | `isResetting` | (Sync banners if any) | `<Loader2 className="animate-spin" size={16} aria-hidden="true" />` + `"Resetting..."`, `disabled={true}`, `aria-busy={true}` | Cancel `disabled={true}`; Close button & overlay click blocked |
| **Reset Failed** | `!isResetting && Boolean(resetError)` | `role="alert"`, `.alert-error text-lg font-bold`, `{resetError}` | `"Retry"`, `disabled={isSyncPending \|\| isSyncFailed}`, `aria-busy={false}` | Enabled |

#### Exact Copy & Button Attributes Preserved
- Modal title: `"Reset Program?"`
- Warning paragraph: `"Are you sure you want to reset your current program? Your workout plan and profile will be cleared, but your workout history will be preserved."`
- Both action buttons MUST include `type="button"` and preserve existing semantic classes (`"button btn-muted w-full font-bold text-lg uppercase p-4 letter-spacing-2"` for Cancel; `"button btn-danger w-full font-bold text-lg uppercase p-4 letter-spacing-2"` for Confirm/Retry/Resetting).

### 4.2 `src/components/screens/ProfileScreen.jsx` Cleanup
1. Remove unused `Settings` import from `"lucide-react"`.
2. Import `ResetProgramModal` from `"../../features/profile/ResetProgramModal"`.
3. Remove local `isResetting`, `resetError`, `isResettingRef`, `handleCloseResetModal`, and `handleConfirmReset`.
4. Simplify `"RESET SYSTEM"` button handler to `onClick={() => setActiveModal("reset")}`.
5. Replace the inline Reset Program `<Modal>` block with:
   ```jsx
   {activeModal === "reset" && (
     <ResetProgramModal
       isOpen
       onClose={() => setActiveModal(null)}
       onConfirmReset={onResetSystem}
       isSyncPending={isSyncPending}
       isSyncFailed={isSyncFailed}
       syncError={syncError}
       onRetrySync={retrySync}
     />
   )}
   ```
6. Retain `useRef` (used by `isLoggingOutRef`), `Loader2` (used by sync-pending banner and logout pending button), `Modal` and `TextInput` (used by `"report"` modal), and all existing `ProfileScreen` behavior.

### 4.3 Verified Unused-Import & Lint Audit Across All 47 JS/JSX Files in `src/`

Every source file under `src/` was audited import-by-import (including capitalized imports ignored by `varsIgnorePattern: "^[A-Z_]"` in `eslint.config.js`):

| File | Finding | Action |
|---|---|---|
| `src/components/screens/ProfileScreen.jsx` | Line 4: `Settings` imported from `"lucide-react"` and never referenced | **Remove `Settings`** |
| `src/features/workout/FeedbackModal.jsx` | Line 3: `Bot` imported from `"lucide-react"` and never referenced | **Remove `Bot`** |
| `src/features/workout/ActiveWorkout.jsx` | Current imports are `ArrowLeft`, `Loader2` (both used; `Weight` mentioned in `REFACTOR_PLAN.md` was already removed in an earlier phase) | **No edit needed (verified clean)** |
| All other 44 JS/JSX files in `src/` | Zero unused imports, zero unused variables, zero dead code | **No edit needed (verified clean)** |

---

## 5. Styler Contract (`Styler required: yes`)

### Ownership & Handoff Boundary
- **`implementer` owns JSX:** Emits ONLY the exact semantic class names defined below on `Toast.jsx` and `ToastProvider.jsx` (plus existing utility `.shrink-0`). MUST NOT write inline `style={{ ... }}`, MUST NOT import CSS files in JS/JSX, and MUST NOT modify `src/css/*`.
- **`styler` owns CSS:** Edits ONLY `src/css/index.css` and `src/css/animations.css`. MUST NOT edit JS/JSX or test files.
- **Design System Constraints (`.memory/knowledge/coding-standards.md`):**
  - `html { font-size: 62.5% }` => **`1rem = 10px`**.
  - All colors, radii, and spacing MUST use `:root` CSS variables from `src/css/utils.css` (`--bg-card`, `--border-color`, `--text-main`, `--text-muted`, `--primary`, `--danger`, `--success`, `--radius`, `--safe-top`). **Zero hardcoded hex colors.**
  - Do not alter existing classes in `src/css/utils.css` or existing modal/nav/button rules in `src/css/index.css`.

### Exact CSS Rules Specification

#### 1. `src/css/animations.css` — Add Keyframes
```css
@keyframes toastSlideIn {
  0% {
    opacity: 0;
    transform: translateY(-1.2rem);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
```

#### 2. `src/css/index.css` — Add `/* Toasts */` Section
- **Z-index layering:** `.modal-overlay` is `1000`, `.rest-timer-overlay` is `2000`; `.toast-container` MUST use **`z-index: 3000`** so notifications render above modals, rest timers, and `.bottom-nav`.
- **Viewport & safe-area positioning:** Fixed at the **top** of the viewport (`top: calc(var(--safe-top) + 1.2rem)`) so toasts clear the iOS status bar/notch, never overlap `.bottom-nav` (`--nav-height` + `--safe-bottom`), and stay visible above mobile software keyboards during auth flows.
- **Pointer events:** `.toast-container` MUST set `pointer-events: none` and `.toast` MUST set `pointer-events: auto` so the overlay never blocks taps/clicks on underlying UI.

```css
/*
 * Toasts
 */
.toast-container {
  position: fixed;
  top: calc(var(--safe-top) + 1.2rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 3000;
  width: calc(100% - 3.2rem);
  max-width: 40rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  pointer-events: none;
}

.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 1.2rem;
  padding: 1.2rem 1.4rem;
  background-color: var(--bg-card);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  border-left: 0.4rem solid var(--primary);
  border-radius: var(--radius);
  box-shadow: 0 0.8rem 2.4rem rgba(0, 0, 0, 0.45);
  animation: toastSlideIn 0.2s ease-out;
}

.toast-info {
  border-left-color: var(--primary);
}

.toast-info .toast-icon {
  color: var(--primary);
}

.toast-success {
  border-left-color: var(--success);
}

.toast-success .toast-icon {
  color: var(--success);
}

.toast-error {
  border-left-color: var(--danger);
}

.toast-error .toast-icon {
  color: var(--danger);
}

.toast-message {
  flex: 1;
  font-size: 1.4rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-main);
  word-break: break-word;
}

.toast-dismiss {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.8rem;
  min-height: 2.8rem;
  border-radius: var(--radius);
  color: var(--text-muted);
  transition: color 0.15s ease;
}

.toast-dismiss:hover {
  color: var(--text-main);
}

.toast-dismiss:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  color: var(--text-main);
}

@media (prefers-reduced-motion: reduce) {
  .toast {
    animation: none;
  }
}
```

### Accessibility & Interaction Requirements Summary
1. `Toast` uses `role="status"` + `aria-live="polite"` + `aria-atomic="true"` for `"info"`/`"success"`, and `role="alert"` + `aria-live="assertive"` + `aria-atomic="true"` for `"error"`.
2. Decorative toast icons (`Info`, `CheckCircle2`, `AlertCircle`) and dismiss `X` icon carry `aria-hidden="true"`.
3. Dismiss button is a native `<button type="button">` with `aria-label="Dismiss notification"`, visible `:focus-visible` ring, and >= 28px tap target.
4. `ResetProgramModal` preserves `role="dialog"`, `aria-modal="true"`, `aria-label="Reset Program?"`, `type="button"` on all buttons, `aria-busy={isResetting}`, `role="status"` + `aria-live="polite"` for sync pending, and `role="alert"` for sync failure and reset failure.
5. `AuthModal` password visibility toggle is a native `<button type="button">` with dynamic `aria-label` (`"Show password"` / `"Hide password"`).

---

## 6. Acceptance Criteria & Test Plan for `tester`

Per `.memory/knowledge/testing.md`:
- Query by role, label, or text (never by CSS class or `data-testid`).
- Use `vi.useFakeTimers()` for all auto-dismiss timing assertions (never real `sleep`).
- Provide real `ToastProvider`, `AuthContext.Provider`, and `DataContext.Provider` in component tests — do not mock `useToastContext`, `useAuthContext`, or `useDataContext`.

### Falsifiable Acceptance Criteria

- **AC-1 (`Toast` primitive — `src/components/ui/Toast.test.jsx`):**
  1. Default (`variant="info"`) and `variant="success"` render `role="status"` with `aria-live="polite"` and `aria-atomic="true"`, displaying `message`.
  2. `variant="error"` renders `role="alert"` with `aria-live="assertive"` and `aria-atomic="true"`, displaying `message`.
  3. Unrecognized `variant` (e.g., `"warning"`, `null`) falls back to `role="status"` + `aria-live="polite"`.
  4. Empty / whitespace-only / `null` / `undefined` `message` renders `null` and schedules no timer.
  5. When `onDismiss` is provided, renders button `"Dismiss notification"` (`type="button"`) calling `onDismiss` once on click; when `onDismiss` is omitted, no dismiss button is rendered.
  6. Auto-dismiss fires `onDismiss` exactly once after `duration` (default `4000ms` and custom e.g. `2500ms`), cancels the timer on unmount (zero calls after unmount), cancels the timer on manual dismiss (no second call), does NOT auto-dismiss when `duration={0}` or `duration={null}`, and does NOT reset the countdown when only `onDismiss` callback identity changes across rerenders.

- **AC-2 (`ToastContext` & `ToastProvider` — `src/components/ui/ToastProvider.test.jsx`):**
  1. `useToastContext()` throws `"useToastContext must be used within a ToastContext.Provider"` when called outside `ToastProvider` and when `ToastContext.Provider` has `value={null}`.
  2. When no toasts are active, `ToastProvider` renders zero `role="status"` and zero `role="alert"` elements.
  3. `showToast({ message, variant, duration })` and string shorthand `showToast("Saved")` display toasts with matching roles and return unique IDs; empty/whitespace/non-string inputs return `null` and render nothing.
  4. Clicking `"Dismiss notification"` removes only the clicked toast; `dismissToast(id)` removes the targeted toast; `clearToasts()` removes all toasts.
  5. Auto-dismiss removes a toast after its `duration`, and enqueuing a second toast does NOT reset the first toast's remaining timer.
  6. Enqueuing a 4th toast while 3 are visible evicts the oldest toast so at most `MAX_VISIBLE_TOASTS` (3) are rendered simultaneously.
  7. `ToastContext` value reference remains strictly identical (`===`) across `showToast`, `dismissToast`, and `clearToasts`, causing **0 extra renders** in a `React.memo` consumer of `useToastContext()`.

- **AC-3 (Replaced `alert()` in `useAuth.js` & `AuthModal.jsx` — `src/hooks/useAuth.test.js`, `src/features/auth/AuthModal.test.jsx`):**
  1. Zero occurrences of `alert(` or `window.alert(` remain anywhere in `src/`.
  2. In `useAuth`: successful `handleSignUp` awaits `authService.signUp`, calls `sendWelcomeMessage`, invokes `showToast({ message: "Account successfully created! Welcome email sent.", variant: "success" })`, and calls `setShowAuth(false)` with **zero** `globalThis.alert` calls; works safely when `showToast` / `setShowAuth` are omitted; on signup failure, throws `"Failed to Sign up. Try again."` without calling `sendWelcomeMessage`, `showToast`, `setShowAuth`, or `globalThis.alert`.
  3. In `AuthModal` (wrapped in real `ToastProvider`): completing signup renders a visible `role="status"` toast containing `"Account successfully created! Welcome email sent."`, closes the modal via `onClose`, and makes zero `window.alert` calls; failed signup shows inline `"Failed to Sign up. Try again."` with no success toast and no `onClose` call.
  4. `AuthModal` password toggle button has `type="button"` and accessible name `"Show password"` / `"Hide password"`.

- **AC-4 (`App` integration & context re-render isolation — `src/App.test.jsx`):**
  1. `AuthContext` still exposes strictly 4 keys and `DataContext` still exposes strictly 21 disjoint keys (zero regression).
  2. `App` wraps its tree in `ToastProvider` so mounted screens/modals can trigger `showToast`.
  3. Triggering `showToast` and `dismissToast` inside `App` renders/removes the toast without incrementing `AuthOnlyProbe` or `DataOnlyProbe` render counts and without changing `AuthContext` or `DataContext` value references.

- **AC-5 (Extracted `ResetProgramModal` — `src/features/profile/ResetProgramModal.test.jsx`, `src/components/screens/ProfileScreen.test.jsx`):**
  1. `ResetProgramModal` returns no dialog when `isOpen={false}`; when `isOpen={true}`, renders `role="dialog"` `"Reset Program?"`, history-preservation copy, and `type="button"` Cancel + Reset Program buttons.
  2. Distinct sync states: `isSyncPending={true}` shows `role="status"` `"Still syncing your cloud data..."` with no `role="alert"` and disables Confirm; `isSyncFailed={true}` shows `role="alert"` with `syncError?.message || "Failed to sync your cloud data."` + `"Retry Sync"` invoking `onRetrySync`, never masked as syncing, and disables Confirm.
  3. In-flight reset shows `"Resetting..."` with `aria-busy="true"`, disables Confirm and Cancel, blocks double-submit taps via synchronous `useRef`, blocks Cancel / Close modal / backdrop dismissal, and calls `onClose()` only after `onConfirmReset()` resolves.
  4. Failed reset keeps modal open with `role="alert"` error message, switches Confirm to `"Retry"`, succeeds on retry, and clears stale error when closed and reopened.
  5. All existing `ProfileScreen.test.jsx` tests (including optimistic null-profile reset transition and rollback) pass unmodified.

- **AC-6 (Unused-import removal, CSS tokens & clean verification gates):**
  1. `Settings` is removed from `src/components/screens/ProfileScreen.jsx`; `Bot` is removed from `src/features/workout/FeedbackModal.jsx`.
  2. `src/css/index.css` and `src/css/animations.css` contain the exact Styler Contract classes with zero hardcoded hex colors, `z-index: 3000`, `var(--safe-top)`, and `@media (prefers-reduced-motion: reduce)`.
  3. `npx eslint src api` exits `0` (0 errors, 0 warnings).
  4. `npm run lint` (`eslint .`) exits `0` (0 errors, 0 warnings).
  5. `npm test` exits `0` with all new and existing suites passing.
  6. `npm run build` exits `0`.

### Stage 3 Red Expectations for `tester`
Before `implementer` and `styler` begin:
- `src/components/ui/Toast.test.jsx`, `src/components/ui/ToastProvider.test.jsx`, and `src/features/profile/ResetProgramModal.test.jsx` MUST fail because the new modules do not exist yet.
- New tests in `src/hooks/useAuth.test.js` (`handleSignUp` calling `showToast` and zero `alert()`), `src/features/auth/AuthModal.test.jsx` (wrapping with `ToastProvider` and asserting signup toast), and `src/App.test.jsx` (`ToastProvider` integration) MUST fail against current code.
- `ProfileScreen.test.jsx` remains untouched and green throughout (acting as a regression lock on the extraction).

---

## 7. Static & Regression Verification Checklist

- [ ] `grep -rnE '\b(window\.)?alert\(' src/` returns 0 matches.
- [ ] `src/components/screens/ProfileScreen.jsx` has zero `Settings` import and delegates Reset Program modal to `src/features/profile/ResetProgramModal.jsx`.
- [ ] `src/features/workout/FeedbackModal.jsx` has zero `Bot` import.
- [ ] `src/css/index.css` and `src/css/animations.css` match Section 5 with zero hardcoded hex values and include `@media (prefers-reduced-motion: reduce)`.
- [ ] Zero CSS imports inside any `.js` / `.jsx` component and zero inline `style={{ ... }}` attributes in new/modified components.
- [ ] Zero persisted Firestore or `localStorage` data shapes changed.
- [ ] `AuthContext` (4 keys) and `DataContext` (21 keys) remain strictly disjoint and memoized.
- [ ] `npx eslint src api` exits `0` (0 errors, 0 warnings).
- [ ] `npm run lint` exits `0` (0 errors, 0 warnings).
- [ ] `npm test` exits `0` (all frozen test hashes `HOLD`).
- [ ] `npm run build` exits `0`.
