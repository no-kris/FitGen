# Phase 4 Group 4 Specification — Remaining UI Primitives, Layout, Schedule, Auth Hooks, Views & App Shell

- **Run ID:** `phase4-group4-remaining-ui-hooks-app-2026-12-04`
- **Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 4 (final group) & Simplicity Guardrails
- **Status:** Ready for Human Approval
- **Stage 6 (`styler`):** **N/A** — Zero CSS changes required; all migrated components preserve existing semantic and utility classes from `src/css/index.css` and `src/css/utils.css`.

---

## 1. Objective & Complete `src/` Inventory

Finish Phase 4 of `MODULARIZATION_TS_PLAN.md` by migrating every remaining production `.js`/`.jsx` file under `src/` to `.ts`/`.tsx` (excluding Phase 5's cross-boundary `src/shared/*.js` modules and their three thin `src/utils/` re-exports), updating `index.html` to load `/src/main.tsx`, trimming and migrating `src/App.test.jsx` (1,324 LOC -> ~350–400 LOC) alongside all affected test suites, and marking Phase 4 `Done` in `MODULARIZATION_TS_PLAN.md`.

### 1.1 Production Files Converted in Group 4 (13 files)

| Legacy File | Target File | Current LOC | Role / Responsibility |
| :--- | :--- | :---: | :--- |
| `src/components/ui/Button.jsx` | `src/components/ui/Button.tsx` | 21 | Shared domain-agnostic button primitive |
| `src/components/ui/Modal.jsx` | `src/components/ui/Modal.tsx` | 32 | Shared accessible modal dialog primitive |
| `src/components/ui/NavIcon.jsx` | `src/components/ui/NavIcon.tsx` | 14 | Shared bottom-nav icon button primitive |
| `src/components/ui/TextInput.jsx` | `src/components/ui/TextInput.tsx` | 29 | Shared labeled text input primitive |
| `src/components/ui/Toast.jsx` | `src/components/ui/Toast.tsx` | 90 | Shared accessible toast notification primitive |
| `src/components/ui/ToastProvider.jsx` | `src/components/ui/ToastProvider.tsx` | 90 | Shared toast state & portal provider primitive |
| `src/components/layout/Layout.jsx` | `src/components/layout/Layout.tsx` | 39 | App chrome shell with conditional bottom navigation |
| `src/features/dashboard/Schedule.jsx` | `src/features/dashboard/Schedule.tsx` | 80 | Weekly workout day schedule card list |
| `src/hooks/useAuth.js` | `src/hooks/useAuth.ts` | 137 | Email auth actions (`signUp`, `login`, `resetPassword`, `logout`, `deleteAccount`) |
| `src/hooks/useAuthObserver.js` | `src/hooks/useAuthObserver.ts` | 39 | Firebase auth subscription + anonymous-user sign-out guard |
| `src/views.js` | `src/views.ts` | 75 | Frozen declarative view registry (`VIEWS`, `VIEW_REGISTRY`, `isValidView`, `getViewConfig`) |
| `src/App.jsx` | `src/App.tsx` | 197 | Top-level provider composition, auth/data orchestration, view resolution & Auth modal |
| `src/main.jsx` | `src/main.tsx` | 10 | React 19 `createRoot` mount entrypoint |

### 1.2 Additional Stage 5 Edits (2 files)

| File | Required Change |
| :--- | :--- |
| `index.html` | Change `<script type="module" src="/src/main.jsx"></script>` to `<script type="module" src="/src/main.tsx"></script>`. |
| `MODULARIZATION_TS_PLAN.md` | Check off all 6 Phase 4 checklist items (`- [x]`) and change Phase 4's summary table status from `Pending` to `Done`. |

### 1.3 Verified Audit Against Phase 4 Done Criteria

- **Phase 5 deferred `.js` files (explicitly untouched):**
  - `src/shared/`: `validation.js`, `parseSetsCount.js`, `parseRestSeconds.js`, `normalizeProfileText.js`, `formatRetryWait.js`
  - `src/utils/` thin re-exports: `parseRestSeconds.js`, `parseSetsCount.js`, `normalizeProfileText.js`
- **All other `src/` folders verified already `.ts`/`.tsx`:**
  - `src/types/*`, `src/context/*`, `src/services/**`, `src/utils/{formatTimer,generateInitialPlan,generateNextWeekPlan,getErrorMessage,getUserToken}.ts`, `src/hooks/{useUserData,userDataState,userDataSubscription,useWorkout}.ts`, `src/features/{auth,logs,onboarding,profile,workout}/**`, `src/features/dashboard/{PlanDashboard,PlanDashboardContent,WeekSelector,PausedWorkoutModal,dashboardHelpers}.*`, `src/components/ui/SyncStatusBanner.tsx`.
- **`src/components/ui/` domain-agnostic verification:** Contains strictly 7 shared primitives (`Button`, `Modal`, `NavIcon`, `SyncStatusBanner`, `TextInput`, `Toast`, `ToastProvider`). Onboarding steps (`DisplayStep`, `InputStep`, `SliderStep`, `Slider`) live under `src/features/onboarding/components/`; `src/components/screens/` has already been retired.
- **Screen LOC verification:** `WelcomeScreen.tsx` (32 LOC), `ProfileScreen.tsx` (75 LOC), `LogsScreen.tsx` (140 LOC), `PlanDashboard.tsx` (21 LOC) + `PlanDashboardContent.tsx` (223 LOC), `ProfileSetupForm.tsx` (208 LOC), `App.tsx` (~205 LOC). Keeping `App.tsx` as a single focused app-shell component follows the Simplicity Guardrails without artificial indirection.
- **Data-shape parity:** Zero changes to persisted Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) or `localStorage` (`fitgen:active:v1`) schemas.

---

## 2. Component Hierarchy, Props Signatures & Module Contracts

All `.tsx` components MUST export only their default function component plus TypeScript `interface`/`type` definitions so `eslint-plugin-react-refresh` passes cleanly. Never introduce `any` or duplicate local helpers.

### 2.1 `src/components/ui/Button.tsx`

```ts
import type {
  ButtonHTMLAttributes,
  ComponentType,
  ReactElement,
  ReactNode,
} from "react";

export type ButtonIconComponent = ComponentType<{ size?: number }>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  text?: ReactNode;
  Icon?: ButtonIconComponent | null;
  iconSize?: number;
}
```

- **Defaults:** `Icon = null`, `iconSize = 20`, `className = "button"`, `disabled = false`.
- **Render:** `<button onClick={onClick} className={className} disabled={disabled} {...rest}>{Icon && <Icon size={iconSize} />}{text}</button>`.
- **Compatibility:** `text?: ReactNode` supports string labels, `""` for icon-only buttons, JSX nodes (spinner + label), and omitted/`undefined` `text`. `ButtonIconComponent` accepts all `lucide-react` icons as well as custom SVG components.

### 2.2 `src/components/ui/TextInput.tsx`

```ts
import type { InputHTMLAttributes, ReactElement } from "react";

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}
```

- **Defaults:** `type = "text"`.
- **Render:** Renders optional `<label htmlFor={id} className="text-lg font-bold text-muted uppercase">{label}</label>` followed by `<input type={type} id={id} value={value} onChange={onChange} className={className} placeholder={placeholder} {...rest} />`.

### 2.3 `src/components/ui/Modal.tsx`

```ts
import type { ReactElement, ReactNode } from "react";
import type { ModalBaseProps } from "../../types";

export interface ModalProps extends ModalBaseProps {
  children?: ReactNode;
}
```

- **State / Side effects:**
  - Store `onClose` in a `useRef<() => void>(onClose)` kept fresh via `useEffect` (avoids re-binding the keyboard listener when caller inline handlers change identity).
  - When `isOpen` is `true`, attach a `document` `keydown` listener that calls `onCloseRef.current()` on `event.key === "Escape"`, cleaning up on close or unmount. Because all async modals (`DeleteAccountModal`, `ResetProgramModal`, `DayDetailModal`, `FeedbackModal`, `ActiveWorkout`) pass guarded `onClose` callbacks, Escape automatically respects pending-operation locks.
- **Accessibility & DOM:**
  - Returns `null` when `!isOpen`.
  - Overlay `<div className="modal-overlay" onClick={onClose}>` wraps `<div className="modal-content" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>`.
  - Header icon `<Terminal size={20} aria-hidden="true" />` and close icon `<X size={20} aria-hidden="true" />`.
  - Close button MUST include `type="button"` and `aria-label="Close modal"`.

### 2.4 `src/components/ui/NavIcon.tsx`

```ts
import type { MouseEventHandler, ReactElement } from "react";
import Button, { type ButtonIconComponent } from "./Button";

export interface NavIconProps {
  icon: ButtonIconComponent;
  onClick: MouseEventHandler<HTMLButtonElement>;
  label: string;
  active?: boolean;
}
```

- **Render:** Delegates to `<Button type="button" onClick={onClick} className={`btn-nav flex flex-col items-center gap-2 ${active ? "active" : ""}`} text={label} Icon={Icon} aria-current={active ? "page" : undefined} />`.

### 2.5 `src/components/ui/Toast.tsx`

```ts
import type { ReactElement } from "react";
import type { ToastVariant } from "../../context/ToastContext";

export interface ToastProps {
  message: string;
  variant?: ToastVariant;
  onDismiss?: () => void;
  duration?: number | null;
}
```

- **Runtime resilience:** Retain all existing runtime guards (`typeof message === "string" && message.trim().length > 0`, `VALID_VARIANTS` normalization falling back to `TOAST_VARIANTS.INFO`, `duration <= 0` / `null` persistent mode, `onDismissRef` so callback identity changes never reset the auto-dismiss countdown).
- **Accessibility:** `role={isError ? "alert" : "status"}`, `aria-live={isError ? "assertive" : "polite"}`, `aria-atomic="true"`, decorative icons with `aria-hidden="true"`, dismiss `<button type="button" aria-label="Dismiss notification">`.

### 2.6 `src/components/ui/ToastProvider.tsx`

```ts
import type { ReactElement, ReactNode } from "react";

export interface ToastProviderProps {
  children: ReactNode;
}
```

- **State & Context:**
  - `const [toasts, setToasts] = useState<ToastItem[]>([])`
  - `nextIdRef = useRef<number>(0)`
  - Memoized `ToastContextValue` (`{ showToast, dismissToast, clearToasts }`) using `useCallback` + `useMemo` with empty dependency arrays so showing/dismissing toasts never re-renders memoized context consumers.
  - Preserves `MAX_VISIBLE_TOASTS` (3) oldest-eviction, string and object `ShowToastInput`, trimming, and `null` return on invalid/blank messages.

### 2.7 `src/components/layout/Layout.tsx`

```ts
import type { ReactElement, ReactNode } from "react";

export interface LayoutProps {
  children: ReactNode;
}
```

- **Behavior:** Reads `{ view, setView }` from `useDataContext()` and `{ showNav }` from `getViewConfig(view)`.
- **Accessibility:** When `showNav` is `true`, renders `<nav className="bottom-nav" aria-label="Primary navigation">` containing the three `NavIcon` items (`PLAN`, `LOGS`, `PROFILE`) with `active={view === VIEWS.*}`.

### 2.8 `src/features/dashboard/Schedule.tsx`

```ts
import type { ReactElement } from "react";
import type { ActiveWorkoutSession, PlanDay, PlanWeek } from "../../types";

export interface ScheduleProps {
  currentWeek: PlanWeek;
  setDetails: (dayIndex: number) => void;
  onCompleted: (day: PlanDay) => boolean;
  onStartWorkout: (day: ActiveWorkoutSession) => void;
}
```

- **Render:** Wraps `currentWeek.schedule.map(...)` in a React Fragment (`<>...</>`) returning `ReactElement`.
- **Cleanup:** Remove redundant `.slice(0, day.exercises.length)` and variable-name shadowing (`index` -> `exerciseIndex`). Mark decorative completion `<CheckCircle2 className="text-success" size={24} aria-hidden="true" />`. Preserve exact accessible button labels (`View ${day.dayName} workout details` and `Start ${day.dayName} workout`) and `type="button"`.

### 2.9 `src/hooks/useAuth.ts`

```ts
import type { ShowToastInput } from "../context/ToastContext";

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface AuthUserIdentity {
  uid?: string | null;
  email?: string | null;
  isAnonymous?: boolean;
}

export interface UseAuthOptions {
  user?: AuthUserIdentity | null;
  clearStorage?: () => void;
  setShowAuth?: (show: boolean) => void;
  deleteAll?: () => Promise<unknown>;
  showToast?: (input: ShowToastInput) => string | null;
}

export type AccountDeletionStage = "reauthenticate" | "firestore" | "auth";

export interface AccountDeletionError extends Error {
  code?: string;
  stage: AccountDeletionStage;
}

export interface DeleteAccountResult {
  deleted: true;
}

export interface UseAuthResult {
  handleSignUp: (userData: AuthCredentials) => Promise<void>;
  handleLogin: (userData: AuthCredentials) => Promise<void>;
  handleResetPassword: (email: string) => Promise<void>;
  handleLogout: () => Promise<void>;
  handleDeleteAccount: (password: string) => Promise<DeleteAccountResult>;
}
```

- **Shared utility reuse:** Use `getErrorMessage(error, "Failed to verify your password. Please try again.")` from `../utils/getErrorMessage` in the `default` branch of `mapReauthErrorMessage` (ensuring blank/whitespace error messages fall back cleanly instead of returning whitespace).
- **Error construction helper:** Use a small internal `createAccountDeletionError(message, stage, code)` helper returning `AccountDeletionError` cleanly without unsafe casts.
- **Exact behavioral parity:** Preserves all 5 handlers, zero `alert()` calls, strict `reauthenticate -> deleteAll -> deleteAccount -> activeWorkoutStore.clear -> clearStorage` order, and safe handling when `useAuth()` is called with no arguments.

### 2.10 `src/hooks/useAuthObserver.ts`

```ts
import type { Dispatch, SetStateAction } from "react";
import type { User } from "firebase/auth";

export interface UseAuthObserverResult {
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
}

export function useAuthObserver(onLogout?: () => void): UseAuthObserverResult;
```

- **Behavior:** Keeps `onLogout` in a `useRef`, subscribes once via `authService.subscribeToAuthChanges`, unsubscribes on unmount, signs out anonymous users defensively (`try/catch` + `Promise.resolve(...).catch(...)`), and sets `user` to `null` + calls `onLogoutRef.current?.()` on null or anonymous auth events.

### 2.11 `src/views.ts`

```ts
import type { ComponentType } from "react";
import type { ActiveWorkoutSession, AppView, WorkoutPlan } from "./types";

export const VIEWS = Object.freeze({
  WELCOME: "welcome",
  PLAN: "plan",
  LOGS: "logs",
  PROFILE: "profile",
  ACTIVE: "active",
} as const satisfies Record<string, AppView>);

export const DEFAULT_VIEW: AppView = VIEWS.WELCOME;

export interface ViewResolveState {
  plan?: WorkoutPlan | null;
  isSavingPlan?: boolean;
  isResettingProgram?: boolean;
  activeWorkout?: ActiveWorkoutSession | null;
}

export interface ViewConfig {
  readonly id: AppView;
  readonly useLayout: boolean;
  readonly showNav: boolean;
  readonly wrapperClassName: string | null;
  readonly component: ComponentType;
  readonly setupComponent?: ComponentType;
  readonly resolveComponent: (state?: ViewResolveState) => ComponentType | null;
}

export const VIEW_REGISTRY: Readonly<Record<AppView, ViewConfig>>;
export function isValidView(view: unknown): view is AppView;
export function getViewConfig(view: unknown): ViewConfig;
```

- **Immutability:** `VIEWS`, `VIEW_REGISTRY`, and every entry inside `VIEW_REGISTRY` remain `Object.freeze(...)`d.
- **Prototype safety:** `isValidView` checks `typeof view === "string" && Object.prototype.hasOwnProperty.call(VIEW_REGISTRY, view)`, rejecting `"toString"`, `"constructor"`, `"__proto__"`, etc.

### 2.12 `src/App.tsx`

- **Hierarchy:**
  ```text
  ToastProvider
    └─ AuthContext.Provider (memoized 4-key AuthContextValue)
         └─ DataContext.Provider (memoized 18-key DataContextValue)
              ├─ .app-container
              │    └─ Layout (when activeViewConfig.useLayout) -> renderedView
              └─ Modal (isOpen={showAuth}, onClose={handleCloseAuth}, title="LOGIN OR SIGNUP")
                   └─ AuthModal (onClose={handleCloseAuth})
  ```
- **State (plain `useState` for independent fields):**
  - `view: AppView` (`DEFAULT_VIEW`)
  - `showAuth: boolean` (`false`)
  - `activeWorkout: ActiveWorkoutSession | null` (`null`)
  - `isSavingPlan: boolean` (`false`)
  - `isResettingProgram: boolean` (`false`)
  - `clearLocalDataRef: MutableRefObject<(() => void) | null>` (`null`)
- **Explicit typing:** Annotate `authContextValue` as `AuthContextValue` and `dataContextValue` as `DataContextValue` via `useMemo<...>`, preserving strict provider reference isolation and zero legacy aliases (`userData`, `isSynced`, `syncError`, `setUserData` remain absent).
- **No artificial splitting:** `App.tsx` stays ~200 LOC with one cohesive job (top-level provider composition and view shell).

### 2.13 `src/main.tsx` & `index.html`

- `src/main.tsx`: Import `App` from `"./App"` (extensionless). Guard `const rootElement = document.getElementById("root"); if (!rootElement) throw new Error("Root element '#root' not found.");` before calling `createRoot(rootElement).render(...)`.
- `index.html`: Update `<script type="module" src="/src/main.tsx"></script>`.

---

## 3. Design Tokens & Styling Compliance

- Global CSS entrypoint remains `src/css/index.css` imported solely by `src/main.tsx`. Components MUST NOT import CSS files or use inline `style={{ ... }}`.
- Every existing semantic/utility class (`app-container`, `content-area`, `has-nav`, `bottom-nav`, `btn-nav`, `active`, `modal-overlay`, `modal-content`, `toast-container`, `toast`, `toast-info`, `toast-success`, `toast-error`, `toast-message`, `toast-dismiss`, `card`, `button`, `btn-primary`, `btn-muted`, `view-container`, etc.) is preserved verbatim.
- Replacing `<div className="bottom-nav">` with `<nav className="bottom-nav" aria-label="Primary navigation">` in `Layout.tsx` requires zero CSS edits because `.bottom-nav` styles the class directly.
- **Stage 6 (`styler`):** Not required (N/A).

---

## 4. Accessibility & Interaction Acceptance Criteria

| ID | Criterion | Verification |
| :--- | :--- | :--- |
| **AC-1** | `Modal` renders `role="dialog"`, `aria-modal="true"`, `aria-label={title}`, closes on backdrop click and `Escape` key while open, stops propagation inside `.modal-content`, uses `type="button"` on its `"Close modal"` button, and cleans up its `keydown` listener on close/unmount. | `Modal.test.tsx`, `App.test.tsx` |
| **AC-2** | `Layout` wraps bottom navigation in a `<nav aria-label="Primary navigation">` landmark when `showNav` is true, marks the active view's `NavIcon` button with `aria-current="page"` (absent on inactive buttons), and omits navigation when `showNav` is false or view is invalid. | `Layout.test.tsx` |
| **AC-3** | `Toast` and `ToastProvider` preserve polite `role="status"` (info/success/fallback) vs assertive `role="alert"` (error), accessible `"Dismiss notification"` button, independent auto-dismiss timers, `MAX_VISIBLE_TOASTS` (3) eviction, and referentially stable memoized `ToastContextValue`. | `Toast.test.tsx`, `ToastProvider.test.tsx` |
| **AC-4** | `Schedule` renders every day card with `dayName`, `focus`, exercise list (`E1..En`, `sets x reps`), shows `[DONE]` and hides Settings/Start actions when completed, and triggers `setDetails(index)` / `onStartWorkout({ ...day, weekNumber })` via accessible icon button labels (`View <day> workout details`, `Start <day> workout`). | `Schedule.test.tsx` |
| **AC-5** | `useAuth` preserves all 5 handlers, strict `reauthenticate -> deleteAll -> deleteAccount -> local cleanup` order, stage-tagged errors, zero `alert()` calls, and uses `getErrorMessage` so blank/whitespace re-auth error messages fall back to `"Failed to verify your password. Please try again."`. | `useAuth.test.ts` |
| **AC-6** | `useAuthObserver` returns `{ user, setUser }`, accepts non-anonymous users, signs out anonymous users safely (handling sync throw & async rejection), calls `onLogout` on anonymous/null transitions, and unsubscribes on unmount. | `useAuthObserver.test.tsx` |
| **AC-7** | `views.ts` exports frozen `VIEWS`, `DEFAULT_VIEW`, and `VIEW_REGISTRY`, resolves all 5 views (including `PROFILE` save/reset pinning and `ACTIVE` guard), and rejects invalid/prototype keys via `isValidView` / `getViewConfig`. | `views.test.ts` |
| **AC-8** | `App.tsx` composes `ToastProvider`, 4-key `AuthContext`, and 18-key `DataContext` with zero legacy aliases, enforces distinct pending (`loading`) vs failed (`error`) sync guards on `handleSavePlan`/`handleResetSystem`, supports optimistic save/reset pinning and rollback, propagates live multi-device snapshots without resetting `view`, cleans up on logout/anonymous sign-out, isolates Auth/Data/Toast re-renders, renders all 5 registry views + invalid fallback, and toggles/closes the Auth modal (including via `Escape`). | `App.test.tsx` |
| **AC-9** | All production files under `src/` (except Phase 5's `src/shared/*.js` and 3 thin `src/utils/` re-exports) are `.ts`/`.tsx`, `index.html` loads `/src/main.tsx`, `MODULARIZATION_TS_PLAN.md` marks Phase 4 `Done`, and `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0. | Stage 7 (`verifier`) |

---

## 5. Test Strategy (Stage 3 Red-Before-Green & Type-Safe Fixtures)

### 5.1 Test Files Created / Migrated in Stage 3 (9 files)

| Target Test File | Action | Target LOC | Stage 3 RED Reason (Before Stage 5) |
| :--- | :--- | :---: | :--- |
| `src/components/ui/Modal.test.tsx` | **New** | ~100 | **RED:** `Modal.jsx` lacks `Escape`-to-close and `type="button"` on Close button. |
| `src/components/layout/Layout.test.tsx` | **Migrate** from `.jsx` | ~90 | **RED:** `Layout.jsx` uses `<div className="bottom-nav">` (not `<nav aria-label="Primary navigation">`) and `NavIcon.jsx` lacks `aria-current="page"`. |
| `src/hooks/useAuth.test.ts` | **Migrate & trim** from `.js` (469 LOC) | ~260–300 | **RED:** Checks `./useAuth.ts` source (no `emailService`) and tests `getErrorMessage` whitespace fallback on re-auth error (`new Error("   ")`). |
| `src/App.test.tsx` | **Migrate & trim** from `.jsx` (1,324 LOC) | ~350–400 | **RED:** Verifies Auth modal closes on `Escape` (fails against `Modal.jsx`) while covering all 10 behavioral flows concisely. |
| `src/components/ui/Toast.test.tsx` | **Migrate & trim** from `.jsx` (268 LOC) | ~180 | Replaces hardcoded `./Toast.jsx` dynamic import with static `import Toast from "./Toast"` so deletion of `Toast.jsx` does not break tests. |
| `src/components/ui/ToastProvider.test.tsx` | **Migrate** from `.jsx` (292 LOC) | ~250 | Typed `.tsx` migration preserving all 7 behavioral tests. |
| `src/hooks/useAuthObserver.test.tsx` | **Migrate** from `.jsx` (135 LOC) | ~130 | Typed `.tsx` migration preserving all 7 behavioral tests. |
| `src/views.test.ts` | **Migrate** from `.js` (241 LOC) | ~220 | Typed `.ts` migration preserving all registry, pinning, and fallback tests. |
| `src/features/dashboard/Schedule.test.tsx` | **New** | ~90 | Covers `Schedule` rendering, `[DONE]` state, and accessible Details/Start button callbacks. |

### 5.2 Trimming Rules for `src/App.test.tsx` (1,324 LOC -> ~350–400 LOC)

- Extract shared typed helpers at top of file: `createDeferred<T>()`, `createSubscriptionHarness()`, `makePlan(programName)`, `makeProfile(goal)`, `makeWorkout(id, dayNumber, dayName, focus)`, and `signInAndSync(uid, userData, workouts)`.
- Collapse sync-pending (`status: "loading"`) and sync-error (`status: "error"`) write-guard assertions for `handleSavePlan` and `handleResetSystem` into compact `it.each(...)` cases.
- Consolidate the three overlapping `handleResetSystem` tests into one clear end-to-end optimistic-pin -> failure rollback -> retry success test (covering workout history preservation and `fitgen:active*`/`fitgen-active*` cleanup while leaving unrelated `localStorage` keys intact).
- Retain all 10 essential behaviors from AC-8 (4-key/18-key disjoint contexts without legacy aliases, sync guards, `handleSavePlan` pin/rollback/success, `handleResetSystem` pin/rollback/success, `clearStorage`, live multi-device snapshots + mid-session listener error + `retrySync` + `deleteAll`, logout & anonymous sign-out hygiene, Auth/Data/Toast memoization & render isolation, 5-view registry + invalid fallback, Auth modal open & Escape/close).

### 5.3 TypeScript & ESLint Hygiene for All Test Files

- **Every mock fixture in `.test.ts`/`.test.tsx` MUST satisfy `tsc --noEmit`** (use proper `User`, `WorkoutPlan`, `UserProfile`, `WorkoutLogEntry`, `ActiveWorkoutSession`, `DataContextValue`, `AuthContextValue`, `PlanWeek`, `PlanDay` types; use `as unknown as ...` only when intentionally testing invalid runtime inputs such as `null` message/variant or invalid view keys).
- Never use `any`; avoid unused variables/imports so `npx eslint src api tests` and `npm run typecheck` both exit 0 without needing to unfreeze/edit tests after Stage 5.

---

## 6. Pending Deletions (ADR-001)

Per `.memory/projects/decisions/001-file-deletions-handled-by-human.md`, subagents cannot delete files directly; the human or primary agent removes superseded files at the designated stage boundary.

### 6.1 Stage 3 (`tester`) — Legacy Test File Deletions (7 files)

Delete after Stage 3 creates the replacement `.test.ts`/`.test.tsx` files and before Stage 4 runs the RED check:

1. `src/App.test.jsx`
2. `src/views.test.js`
3. `src/hooks/useAuth.test.js`
4. `src/hooks/useAuthObserver.test.jsx`
5. `src/components/ui/Toast.test.jsx`
6. `src/components/ui/ToastProvider.test.jsx`
7. `src/components/layout/Layout.test.jsx`

### 6.2 Stage 5 (`implementer`) — Legacy Production File Deletions (13 files)

Delete after Stage 5 creates the replacement `.ts`/`.tsx` files and before Stage 7 runs final verification:

1. `src/components/ui/Button.jsx`
2. `src/components/ui/Modal.jsx`
3. `src/components/ui/NavIcon.jsx`
4. `src/components/ui/TextInput.jsx`
5. `src/components/ui/Toast.jsx`
6. `src/components/ui/ToastProvider.jsx`
7. `src/components/layout/Layout.jsx`
8. `src/features/dashboard/Schedule.jsx`
9. `src/hooks/useAuth.js`
10. `src/hooks/useAuthObserver.js`
11. `src/views.js`
12. `src/App.jsx`
13. `src/main.jsx`
