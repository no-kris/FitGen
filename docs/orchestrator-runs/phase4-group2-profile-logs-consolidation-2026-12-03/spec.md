# Phase 4 Group 2 Specification: Profile & Logs Screen Consolidation

## 1. Overview & Goals

Consolidate the last two screens out of `src/components/screens/` into their domain feature folders, retire `src/components/screens/` completely, break up `ProfileScreen` (269 LOC) into focused TypeScript components under `src/features/profile/`, adopt the shared `SyncStatusBanner` component, convert `ResetProgramModal` and `LogsScreen` to lightweight TypeScript, and trim/migrate the test suites to stay lean (~300 LOC soft cap per file) with full behavioral coverage.

### Goals
- Retire `src/components/screens/` by moving:
  - `src/components/screens/ProfileScreen.jsx` -> `src/features/profile/ProfileScreen.tsx`
  - `src/components/screens/LogsScreen.jsx` -> `src/features/logs/LogsScreen.tsx`
- Split `ProfileScreen` into focused, single-responsibility child components under `src/features/profile/` (each well under ~150 LOC):
  - `ProfileDetailsCard.tsx`
  - `ReportIssueModal.tsx`
  - `AccountActionsSection.tsx`
- Adopt shared `src/components/ui/SyncStatusBanner.tsx` in both `AccountActionsSection.tsx` (Profile screen banner) and `ResetProgramModal.tsx` (modal sync guard banner), preserving 1:1 visual, copy, and ARIA parity.
- Convert `src/features/profile/ResetProgramModal.jsx` -> `src/features/profile/ResetProgramModal.tsx`.
- Update all consumers and test module mocks (`src/views.js`, `src/views.test.js`, `src/App.test.jsx`) from `components/screens/` to `features/profile/` and `features/logs/`.
- Trim `ProfileScreen.test.jsx` (595 LOC) -> `src/features/profile/ProfileScreen.test.tsx` (<=300 LOC soft cap), add focused `ReportIssueModal.test.tsx`, and migrate `ResetProgramModal.test.jsx` -> `ResetProgramModal.test.tsx` and `LogsScreen.test.jsx` -> `src/features/logs/LogsScreen.test.tsx`.

### Guardrails
- **Lightweight TS only:** plain `interface` / `type` definitions; no deep generics, no `any`, no over-typed mocks.
- **No data-shape changes:** Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) and `localStorage` (`fitgen:active:v1`) schemas remain 1:1, including legacy nested workout log shapes and legacy array `exclusions`/`priorities`.
- **Plain `useState`:** keep independent local toggles/inputs as plain `useState` inside each modal/section (no `useReducer` needed here).
- **Strict error vs. loading separation:** sync-failed (`role="alert"` + `Retry Sync`) and sync-pending (`role="status"` polite) states remain distinct and mutually exclusive; errors are never masked by loading copy.

---

## 2. Files to Create, Modify, and Delete

### Files to Create — Production (Stage 5 `implementer`)
1. `src/features/profile/ProfileDetailsCard.tsx`
2. `src/features/profile/ReportIssueModal.tsx`
3. `src/features/profile/AccountActionsSection.tsx`
4. `src/features/profile/ResetProgramModal.tsx`
5. `src/features/profile/ProfileScreen.tsx`
6. `src/features/logs/LogsScreen.tsx`

### Files to Modify — Production (Stage 5 `implementer`)
1. `src/views.js` — update `LogsScreen` and `ProfileScreen` imports to `./features/logs/LogsScreen` and `./features/profile/ProfileScreen`.

### Files to Create — Tests (Stage 3 `tester`)
1. `src/features/profile/ProfileScreen.test.tsx`
2. `src/features/profile/ReportIssueModal.test.tsx`
3. `src/features/profile/ResetProgramModal.test.tsx`
4. `src/features/logs/LogsScreen.test.tsx`

### Files to Modify — Tests (Stage 3 `tester`)
1. `src/views.test.js` — update `vi.mock` and `import` paths for `LogsScreen` and `ProfileScreen`.
2. `src/App.test.jsx` — update `vi.mock` paths for `ProfileScreen` and `LogsScreen`.

### ADR-001 Required File Deletions (Handled by Human / Primary Agent)

Per ADR-001 (`.memory/projects/decisions/001-file-deletions-handled-by-human.md`), deletions are split by pipeline stage:

#### Stage 3 — Legacy Test Deletions (delete after `tester` creates replacement tests, before Stage 3 red-test proof)
- `src/components/screens/ProfileScreen.test.jsx`
- `src/components/screens/LogsScreen.test.jsx`
- `src/features/profile/ResetProgramModal.test.jsx`

#### Stage 5 — Legacy Production Deletions (delete after `implementer` creates `.tsx` replacements and updates `src/views.js`, before Stage 7 green proof / Stage 8 verification)
- `src/components/screens/ProfileScreen.jsx`
- `src/components/screens/LogsScreen.jsx`
- `src/features/profile/ResetProgramModal.jsx`

*(Removing the two remaining files under `src/components/screens/` retires the `src/components/screens/` directory completely.)*

---

## 3. Component Architecture, TypeScript Contracts & Behavioral Specifications

### Component Hierarchy

```text
ProfileScreen (src/features/profile/ProfileScreen.tsx)
├── ProfileDetailsCard (src/features/profile/ProfileDetailsCard.tsx)
├── AccountActionsSection (src/features/profile/AccountActionsSection.tsx)
│   └── SyncStatusBanner (src/components/ui/SyncStatusBanner.tsx)
├── DeleteAccountModal (src/features/auth/DeleteAccountModal.jsx) [when activeModal === "delete-account"]
├── ResetProgramModal (src/features/profile/ResetProgramModal.tsx) [when activeModal === "reset"]
│   └── SyncStatusBanner (src/components/ui/SyncStatusBanner.tsx)
└── ReportIssueModal (src/features/profile/ReportIssueModal.tsx)   [when activeModal === "report"]

LogsScreen (src/features/logs/LogsScreen.tsx)
```

---

### 3.1 `src/features/profile/ProfileDetailsCard.tsx` (~60 LOC)

Pure presentational component displaying the user's training goal, level, weekly frequency, equipment, exclusions, and priorities.

#### Exports & Interface
```ts
import type { ReactElement } from "react";
import type { UserProfile } from "../../types";

export interface ProfileDetailsCardProps {
  profile: UserProfile | null;
}

export default function ProfileDetailsCard({
  profile,
}: ProfileDetailsCardProps): ReactElement;
```

#### Behavioral Contract
- Must render safely when `profile` is `null` (e.g., transient optimistic reset state):
  - `goal = profile?.goal ?? ""`
  - `level = profile?.level ?? ""`
  - `selectedDaysCount = Array.isArray(profile?.selectedDays) ? profile.selectedDays.length : 0`
  - `equipment = profile?.equipment ?? ""`
  - Must never render `"undefined"` or `"null"` strings.
- Goal icon selection (case-insensitive on `goal.toLowerCase()`):
  - `"build muscle"` -> `Dumbbell`
  - `"lose weight"` -> `Scale`
  - anything else -> `Weight`
  - Decorative icon rendered with `size={46}`, `className="mb-4 text-primary"`, `aria-hidden="true"`.
- Normalizes `profile?.exclusions` and `profile?.priorities` via `normalizeProfileText` (`../../utils/normalizeProfileText`):
  - `exclusions !== "None"` -> `` `Exclusions: ${exclusions}` ``; else `"No exclusions requested"`
  - `priorities !== "None"` -> `` `Priorities: ${priorities}` ``; else `"No priorities requested"`
  - `planDetails = [`Equipment: ${equipment}`, exclusionsLine, prioritiesLine]`
- Preserves exact markup structure and classes:
  - Wrapper: `<div className="flex flex-col"><div className="text-center mt-6"><div className="card p-6 mb-8">`
  - Heading: `<h2 className="text-2xl font-bold mb-2 uppercase">{goal}</h2>`
  - Subtitle: `<p className="text-base text-muted uppercase">{level} // {selectedDaysCount} DAYS/WEEK</p>`
  - Details list: `<div className="flex flex-col text-center gap-4 mt-4"><ul className="text-lg font-bold text-primary uppercase letter-spacing-2 line-height-2 list-none">` with `<li key={index} className="mb-2 text-left">{detail}</li>`.

---

### 3.2 `src/features/profile/ReportIssueModal.tsx` (~65 LOC)

Self-contained modal managing the report reason input and `mailto:` submission.

#### Exports & Interface
```ts
import type { ReactElement } from "react";
import type { ModalBaseProps } from "../../types";

export interface ReportIssueModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  onSubmitReport?: (mailtoHref: string) => void;
}

export default function ReportIssueModal({
  isOpen,
  onClose,
  onSubmitReport,
}: ReportIssueModalProps): ReactElement;
```

#### State & Behavioral Contract
- Local state: `const [reportReason, setReportReason] = useState<string>("");`
- `handleClose`: clears `setReportReason("")` and invokes `onClose()`.
- `handleSubmit`:
  - Guards on `!reportReason.trim()`.
  - Builds `mailtoHref`:
    ```ts
    const subject = encodeURIComponent("FitGen App Report");
    const body = encodeURIComponent(reportReason);
    const email = import.meta.env.VITE_DEV_EMAIL ?? "";
    const mailtoHref = `mailto:${email}?subject=${subject}&body=${body}`;
    ```
  - If `onSubmitReport` is provided, invokes `onSubmitReport(mailtoHref)`; otherwise assigns `window.location.href = mailtoHref`.
  - Clears `setReportReason("")` and calls `onClose()`.
- Rendering & Accessibility:
  - `<Modal isOpen={isOpen} onClose={handleClose} title="File Report">`
  - Copy: `"Describe the issue you are experiencing. This will open your default email client."` (`className="text-base text-muted line-height-2 letter-spacing-2"`)
  - `<TextInput aria-label="Reason for report" placeholder="Reason for report..." value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="input input-bordered w-full text-primary" />`
  - Actions container (`className="flex justify-end gap-2"`):
    - Cancel button: `type="button"`, `text="Cancel"`, `onClick={handleClose}`, `className="button btn-muted font-bold text-lg uppercase p-3"`
    - Submit button: `type="button"`, `text="Submit"`, `onClick={handleSubmit}`, `disabled={!reportReason.trim()}`, `className="button btn-primary font-bold text-lg uppercase p-3"`

---

### 3.3 `src/features/profile/AccountActionsSection.tsx` (~120 LOC)

Renders the cloud sync status banner (`SyncStatusBanner`), logout error alert + retry, `RESET SYSTEM` / `LOGOUT` primary buttons, and footer actions (`PRIVACY POLICY`, `DELETE ACCOUNT`, `File REPORT`). Owns the in-flight logout pending/error state and double-click guard.

#### Exports & Interface
```ts
import type { ReactElement } from "react";

export interface AccountActionsSectionProps {
  isSyncPending: boolean;
  isSyncFailed: boolean;
  syncError: Error | { message?: string } | null;
  onRetrySync?: () => void;
  onLogout: () => Promise<void>;
  onOpenReset: () => void;
  onOpenDeleteAccount: () => void;
  onOpenReport: () => void;
}

export default function AccountActionsSection({
  isSyncPending,
  isSyncFailed,
  syncError,
  onRetrySync,
  onLogout,
  onOpenReset,
  onOpenDeleteAccount,
  onOpenReport,
}: AccountActionsSectionProps): ReactElement;
```

#### State & Behavioral Contract
- Local state:
  - `const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);`
  - `const [logoutError, setLogoutError] = useState<string | null>(null);`
  - `const isLoggingOutRef = useRef<boolean>(false);`
- `handleLogoutClick`:
  - Returns early if `isLoggingOutRef.current` is `true` (synchronous double-click guard).
  - Sets `isLoggingOutRef.current = true`, `setIsLoggingOut(true)`, `setLogoutError(null)`.
  - Awaits `onLogout()`.
  - On catch (`error: unknown`): sets `logoutError` to non-empty `error.message` if present, else `"Failed to log out. Please try again."`.
  - In `finally`: resets `isLoggingOutRef.current = false`, `setIsLoggingOut(false)`.
- `SyncStatusBanner` usage (replaces inline sync banners):
  ```tsx
  <SyncStatusBanner
    isSyncPending={isSyncPending}
    isSyncFailed={isSyncFailed}
    error={syncError}
    onRetrySync={onRetrySync}
    className="mb-4"
  />
  ```
- Logout error banner (rendered when `logoutError` is truthy):
  - `role="alert"`, `className="alert-error flex items-center justify-between gap-3 mb-4"`
  - Displays `<span className="text-lg font-bold">{logoutError}</span>` and `Retry` button (`type="button"`, `disabled={isLoggingOut}`, `onClick={() => void handleLogoutClick()}`, `className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0"`).
- Action buttons (preserving exact copy, order, and CSS classes):
  - `RESET SYSTEM`: `type="button"`, `onClick={onOpenReset}`, `className="button btn-danger w-full mb-4 text-2xl font-bold letter-spacing-2 p-3"`
  - `LOGOUT`: `type="button"`, `onClick={() => void handleLogoutClick()}`, `Icon={isLoggingOut ? null : LogOut}`, `iconSize={20}`, `disabled={isLoggingOut}`, `aria-busy={isLoggingOut}`, text is `<span className="flex items-center justify-center gap-2"><Loader2 className="animate-spin" size={16} aria-hidden="true" />Logging out...</span>` while `isLoggingOut`, else `"LOGOUT"`, `className="flex items-center justify-center gap-2 button btn-secondary w-full mb-4 text-2xl font-bold letter-spacing-2 p-3"`.
- Footer links bar (`className="flex justify-between pb-4"`):
  - `PRIVACY POLICY`: `type="button"`, opens `"https://docs.google.com/document/d/e/2PACX-1vQIArxvMDxCVizYEzY1IgbwGab-v29NuDK43yi6oeIvZZxDmwIBbj_68wbUIsTdFOWQSC9sUbzSrdHX/pub"` via `window.open(PRIVACY_POLICY_URL, "_blank", "noopener,noreferrer")`, `className="text-success uppercase"`.
  - `DELETE ACCOUNT`: `type="button"`, `onClick={onOpenDeleteAccount}`, `className="text-error uppercase"`.
  - `File REPORT`: `type="button"`, `onClick={onOpenReport}`, `className="text-primary uppercase"`.

---

### 3.4 `src/features/profile/ResetProgramModal.tsx` (~95 LOC)

Typed conversion of `ResetProgramModal.jsx`, adopting shared `SyncStatusBanner`.

#### Exports & Interface
```ts
import type { ReactElement } from "react";
import type { ModalBaseProps } from "../../types";

export interface ResetProgramModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  onConfirmReset: () => Promise<unknown> | void;
  isSyncPending?: boolean;
  isSyncFailed?: boolean;
  syncError?: Error | { message?: string } | null;
  onRetrySync?: () => void;
}

export default function ResetProgramModal({
  isOpen,
  onClose,
  onConfirmReset,
  isSyncPending = false,
  isSyncFailed = false,
  syncError = null,
  onRetrySync,
}: ResetProgramModalProps): ReactElement;
```

#### State & Behavioral Contract
- Local state:
  - `const [isResetting, setIsResetting] = useState<boolean>(false);`
  - `const [resetError, setResetError] = useState<string | null>(null);`
  - `const isResettingRef = useRef<boolean>(false);`
- `handleClose`:
  - Returns early if `isResettingRef.current || isResetting` (blocks Cancel, modal X, and backdrop dismissal while reset is in flight).
  - Clears `setResetError(null)` and calls `onClose()`.
- `handleConfirm`:
  - Returns early if `isResettingRef.current || isSyncPending || isSyncFailed`.
  - Sets `isResettingRef.current = true`, `setIsResetting(true)`, `setResetError(null)`.
  - Awaits `onConfirmReset()`, then calls `onClose()`.
  - On catch (`error: unknown`): sets `resetError` to non-empty `error.message` if present, else `"Failed to reset program. Please try again."`.
  - In `finally`: resets `isResettingRef.current = false`, `setIsResetting(false)`.
- `SyncStatusBanner` usage (replaces inline sync banners with 100% parity):
  ```tsx
  <SyncStatusBanner
    isSyncPending={isSyncPending}
    isSyncFailed={isSyncFailed}
    error={syncError}
    onRetrySync={onRetrySync}
    pendingMessage="Still syncing your cloud data..."
  />
  ```
- Preserves exact modal title (`"Reset Program?"`), body copy (`"Are you sure you want to reset your current program? Your workout plan and profile will be cleared, but your workout history will be preserved."`), error alert (`!isResetting && resetError`), and action buttons (`Cancel` and `Reset Program` / `Retry` / `Resetting...` with `type="button"`, `aria-busy={isResetting}`, and `disabled={isResetting || isSyncPending || isSyncFailed}`).

---

### 3.5 `src/features/profile/ProfileScreen.tsx` (~75 LOC)

Thin screen container wiring `AuthContext`, `DataContext`, and `useAuth` to the child components and managing `activeModal`.

#### Exports & Interface
```ts
import type { ReactElement } from "react";

export default function ProfileScreen(): ReactElement;
```

#### State & Behavioral Contract
- Reads `user` from `useAuthContext()`.
- Reads `profile = null`, `handleResetSystem: onResetSystem`, `clearStorage`, `deleteAll`, `status = "ready"`, `error = null`, `retrySync` from `useDataContext()`.
- Calls `useAuth({ user, clearStorage, deleteAll })` for `{ handleLogout, handleDeleteAccount }`.
- Local state: `const [activeModal, setActiveModal] = useState<ProfileModalType | null>(null);` (reusing `ProfileModalType` from `../../types`).
- Derived sync flags:
  - `const isSyncFailed = Boolean(user && status === "error");`
  - `const isSyncPending = Boolean(user && status === "loading");`
- Renders:
  - `<ProfileDetailsCard profile={profile} />`
  - `<AccountActionsSection ... />`
  - Conditionally mounts `DeleteAccountModal`, `ResetProgramModal`, and `ReportIssueModal` based on `activeModal` (`"delete-account"`, `"reset"`, `"report"`), passing `isOpen` and `onClose={() => setActiveModal(null)}`.

---

### 3.6 `src/features/logs/LogsScreen.tsx` (~125 LOC)

Consolidated and typed workout history log view, supporting both canonical flat `WorkoutLogEntry` and legacy nested `workout.*` / scalar-set entries without mutating `workouts`.

#### Exports & Types
```ts
import type { ReactElement } from "react";
import type { SetLog, WorkoutLogEntry } from "../../types";

interface LegacyWorkoutMeta {
  weekNumber?: number;
  dayName?: string;
  focus?: string;
  date?: string;
}

interface WorkoutExerciseLogItem {
  name?: string;
  exercise?: string;
  sets: SetLog[] | number | string;
  reps?: string | number;
  weight?: string | number;
}

type LogsScreenEntry = Partial<Omit<WorkoutLogEntry, "logs">> & {
  workout?: LegacyWorkoutMeta;
  logs?: WorkoutExerciseLogItem[];
};

export default function LogsScreen(): ReactElement;
```

#### State & Behavioral Contract
- Reads `{ workouts = [] }` from `useDataContext()` directly (does not depend on `AuthContext`).
- Local state: `const [expandedKey, setExpandedKey] = useState<string | number | null>(null);`
- Renders heading `<h2 className="text-2xl font-bold mb-2 uppercase pb-2 text-center">DATA LOGS</h2>`.
- Empty state (`workouts.length === 0`): `<div className="text-center mt-6 text-muted text-base uppercase py-10">NO ENTRIES RECORDED</div>`.
- Non-empty state: iterates `(workouts as LogsScreenEntry[]).slice().reverse()` (newest-first, immutable copy):
  - `entryKey = entry?.id ?? index`
  - `dayName = entry?.dayName ?? entry?.workout?.dayName`
  - `focus = entry?.focus ?? entry?.workout?.focus`
  - `completedAt = entry?.completedAt ?? entry?.workout?.date`
  - `isExpanded = expandedKey === entryKey`
  - Displays `{Math.floor((entry?.duration || 0) / 60)} MINUTES / {entry?.logs?.length || 0} EXERCISES` and formatted local date (`completedAt ? new Date(completedAt).toLocaleDateString() : ""`).
  - Expand/collapse button:
    - Collapsed: `Button` with `type="button"`, `Icon={ArrowDown}`, `iconSize={16}`, `text="View Details"`, `aria-expanded={false}`, `className="flex flex-col items-center gap-2"`, `onClick={() => setExpandedKey(entryKey)}`.
    - Expanded: `Button` with `type="button"`, `Icon={ArrowUp}`, `iconSize={16}`, `aria-label="Hide details"`, `aria-expanded={true}`, `onClick={() => setExpandedKey(null)}`.
  - Expanded logs:
    - Exercise label: `log.name || log.exercise`
    - When `Array.isArray(log.sets)`: filters `s.completed`; renders `SET {i + 1}: {s.weight || 0}LBS x {s.reps || 0} REPS` for each completed set, or `NO COMPLETED SETS` when none are completed.
    - When `log.sets` is not an array (legacy scalar): renders `{log.sets} SETS / {log.reps} REPS / {log.weight} LBS`.

---

## 4. Consumer & Import Updates

### Production (`Stage 5 implementer`)
- `src/views.js`:
  - `import LogsScreen from "./components/screens/LogsScreen";` -> `import LogsScreen from "./features/logs/LogsScreen";`
  - `import ProfileScreen from "./components/screens/ProfileScreen";` -> `import ProfileScreen from "./features/profile/ProfileScreen";`
- No other production files import from `src/components/screens/` (`App.jsx` and `Layout.jsx` resolve screens via `src/views.js`).

### Tests (`Stage 3 tester`)
- `src/views.test.js`:
  - Update `vi.mock("./components/screens/LogsScreen", ...)` -> `vi.mock("./features/logs/LogsScreen", ...)`
  - Update `vi.mock("./components/screens/ProfileScreen", ...)` -> `vi.mock("./features/profile/ProfileScreen", ...)`
  - Update `import LogsScreen from "./components/screens/LogsScreen";` -> `import LogsScreen from "./features/logs/LogsScreen";`
  - Update `import ProfileScreen from "./components/screens/ProfileScreen";` -> `import ProfileScreen from "./features/profile/ProfileScreen";`
- `src/App.test.jsx`:
  - Update `vi.mock("./components/screens/ProfileScreen", ...)` -> `vi.mock("./features/profile/ProfileScreen", ...)`
  - Update `vi.mock("./components/screens/LogsScreen", ...)` -> `vi.mock("./features/logs/LogsScreen", ...)`

---

## 5. Styling Assessment

**Stage 6 (`styler`): N/A (not required).**

All components exclusively reuse existing global utility and component classes from `src/css/index.css` and `src/css/utils.css` (`.card`, `.alert-error`, `.button`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-muted`, `.input`, `.input-bordered`, `.animate-spin`, `.text-*`, `.flex`, `.gap-*`, `.p-*`, `.mb-*`, `.mt-*`, etc.) and `SyncStatusBanner`'s existing markup. No CSS files, design tokens, inline styles, or new classes are added or modified.

---

## 6. Test Plan & Freeze List (Stage 3 `tester`)

### Soft Size & Style Rules
- Target <=300 LOC per test file using compact context/fixture factories and `it.each(...)` tables.
- Provide real `AuthContext.Provider` and `DataContext.Provider` with test values (never mock context hooks).
- Query by role, label, or text — never by CSS class or `data-testid`.
- Opt into jsdom via `// @vitest-environment jsdom`.

### Test Files to Create / Update & Freeze

1. **`src/features/profile/ProfileScreen.test.tsx`** (replaces 595 LOC `src/components/screens/ProfileScreen.test.jsx`; target <= 280 LOC):
   - Compact `createDeferred`, `makeContexts`, and `renderProfileScreen` helpers.
   - Renders profile summary card (`Build Muscle`, `Intermediate // 3 DAYS/WEEK`, equipment) and all 5 action buttons (`RESET SYSTEM`, `LOGOUT`, `PRIVACY POLICY`, `DELETE ACCOUNT`, `File REPORT`); verifies `PRIVACY POLICY` opens the policy URL with `_blank` and `noopener,noreferrer`.
   - `it.each(...)` for empty/whitespace/`None`/legacy-empty-array/`null`/`undefined` exclusions & priorities -> `"No exclusions requested"` / `"No priorities requested"`, plus non-empty trimmed string & joined legacy array values.
   - Null-profile safety & transient optimistic reset flow: renders `0 DAYS/WEEK` without `"undefined"`/`"null"`, handles populated -> transient `profile: null, plan: null` -> failure rollback -> `Retry` -> closes on success.
   - Cloud sync banner (`SyncStatusBanner`) integration:
     - `status: "loading"` -> polite `role="status"` (`Syncing your cloud data...`), no `role="alert"`, disables `Reset Program` inside `Reset Program?` modal with `Still syncing your cloud data...`.
     - `status: "error"` -> `role="alert"` with error message (not masked as syncing) + `Retry Sync` invokes `retrySync`; `Reset Program?` modal shows error alert, `Retry Sync`, and disabled `Reset Program`.
   - Delete Account modal integration: opens `Delete Account?`, enters password via `Confirm Password` label, verifies call order `["reauthenticate", "deleteAll", "deleteAccount", "clearStorage"]`, and closes.
   - Logout flow:
     - Pending state shows `Logging out...` with `disabled` + `aria-busy="true"`, blocks double-clicks, clears active workout `localStorage` keys (`fitgen:active:v1`, `fitgen-active`, `fitgen-active-w1-d1`) while preserving unrelated keys (`theme`), calls `clearStorage`, and never calls `deleteAll` / `deleteAccount`.
     - Failure shows `role="alert"` with `Retry`, preserves `localStorage` and skips `clearStorage`, then recovers cleanly on `Retry`.
   - Report modal integration: clicking `File REPORT` opens `File Report` dialog with `Reason for report` input and disabled `Submit` until text is entered; `Cancel` closes the dialog.

2. **`src/features/profile/ReportIssueModal.test.tsx`** (new, ~65 LOC):
   - Renders nothing when `isOpen={false}`.
   - Renders `File Report` dialog, accessible input (`getByLabelText("Reason for report")`), and `type="button"` `Cancel` / `Submit` buttons.
   - Keeps `Submit` disabled for empty and whitespace-only strings (`it.each(["", "   "])`).
   - Submitting non-empty text invokes `onSubmitReport` with properly encoded `mailto:` href (`subject=FitGen%20App%20Report` and encoded `body`), clears input, and calls `onClose`.
   - Clicking `Cancel` clears typed text and calls `onClose`.

3. **`src/features/profile/ResetProgramModal.test.tsx`** (replaces `src/features/profile/ResetProgramModal.test.jsx`; target <= 210 LOC):
   - Static import `import ResetProgramModal from "./ResetProgramModal";` (removes hardcoded `./ResetProgramModal.jsx` dynamic import path).
   - Closed vs. open rendering (`Reset Program?`, history-preservation copy, `type="button"` actions, `Cancel` closes).
   - Distinct sync-pending (`role="status"`, `aria-live="polite"`, `Still syncing your cloud data...`, disabled confirm, zero alert) vs. sync-failed (`role="alert"`, custom + fallback error messages, `Retry Sync` calls `onRetrySync`, strict precedence when both `isSyncFailed` and `isSyncPending` are true).
   - In-flight reset (`Resetting...`, `aria-busy="true"`, disabled controls, blocks double-submit / Cancel / Close modal X / backdrop click, closes on resolve).
   - Reset failure (`role="alert"`, `Retry` button, clears stale error on close + reopen, succeeds on `Retry`).

4. **`src/features/logs/LogsScreen.test.tsx`** (replaces `src/components/screens/LogsScreen.test.jsx`; target <= 165 LOC):
   - Empty state (`NO ENTRIES RECORDED`).
   - Canonical flat workout entry rendering (dayName, focus, duration in minutes, exercise count, formatted date) and expand/collapse toggle (`View Details` `aria-expanded="false"` -> expanded set details + `NO COMPLETED SETS` + icon-only `Hide details` `aria-expanded="true"` -> collapses back to `View Details`).
   - Legacy nested `workout.*` entry with scalar `sets`/`reps`/`weight` renders safely without crashing.
   - Mixed flat + legacy entries render newest-first and expand independently without mutating input array.
   - Works with `DataContext.Provider` alone (no `AuthContext` required).

5. **`src/views.test.js`** (updated module mock & import paths).
6. **`src/App.test.jsx`** (updated module mock paths).

### Red-Test Proof Expectation (Stage 3)
After creating/updating the 6 test files above and deleting the 3 legacy Stage 3 test files, running `npm test` against pre-implementation code MUST fail (RED) because:
- `src/features/profile/ProfileScreen.tsx`, `src/features/profile/ReportIssueModal.tsx`, and `src/features/logs/LogsScreen.tsx` do not exist yet.
- `src/views.js` still imports `./components/screens/LogsScreen` and `./components/screens/ProfileScreen`, causing `src/views.test.js` and `src/App.test.jsx` to fail against the new mocked paths.

### Exact Files to Freeze After Stage 3 Red Proof
- `src/features/profile/ProfileScreen.test.tsx`
- `src/features/profile/ReportIssueModal.test.tsx`
- `src/features/profile/ResetProgramModal.test.tsx`
- `src/features/logs/LogsScreen.test.tsx`
- `src/views.test.js`
- `src/App.test.jsx`

---

## 7. Acceptance Criteria

- **AC-1 (Folder consolidation & retirement):** `ProfileScreen.tsx` lives in `src/features/profile/`, `LogsScreen.tsx` lives in `src/features/logs/`, `src/views.js` imports both from their feature folders, and zero files remain under `src/components/screens/`.
- **AC-2 (ProfileScreen modular split):** `ProfileScreen.tsx` delegates profile details rendering to `ProfileDetailsCard.tsx`, report modal state/UI to `ReportIssueModal.tsx`, account actions & logout flow to `AccountActionsSection.tsx`, and reset confirmation to `ResetProgramModal.tsx` (`.tsx`, legacy `.jsx` deleted). Each component file stays concise (<~150 LOC) with plain `useState` for local toggles/fields.
- **AC-3 (Shared `SyncStatusBanner` adoption):** Both `AccountActionsSection.tsx` and `ResetProgramModal.tsx` render the shared `src/components/ui/SyncStatusBanner.tsx` component, displaying distinct `role="status"` (pending) vs. `role="alert"` + `Retry Sync` (error) states with strict error precedence and zero regression in copy or accessibility.
- **AC-4 (Profile behavior & null safety):** `ProfileDetailsCard` safely handles `profile: null` (e.g., during optimistic reset) and normalizes canonical strings and legacy arrays for `exclusions`/`priorities`; `AccountActionsSection` preserves logout pending/double-click guard, active workout storage cleanup, error alert + `Retry`, and all 5 action triggers; `ReportIssueModal` exposes an accessible `Reason for report` input, disables `Submit` when blank/whitespace, constructs an encoded `mailto:` URL, and resets state on close/submit.
- **AC-5 (ResetProgramModal TypeScript conversion):** `ResetProgramModal.tsx` preserves history-preservation copy, sync pending/failed guards, in-flight dismissal/double-submit blocking, `aria-busy`, error alert + `Retry`, and stale-error clearing on close/reopen.
- **AC-6 (LogsScreen TypeScript consolidation):** `LogsScreen.tsx` preserves empty state, immutable newest-first ordering, canonical flat and legacy nested `workout.*` / scalar-set rendering, independent expand/collapse with accessible `View Details` / `Hide details` buttons and `aria-expanded`, and direct `DataContext` consumption without `AuthContext`.
- **AC-7 (Lean tests & full repo gates):** `ProfileScreen.test.tsx` (<=300 LOC soft cap), `ReportIssueModal.test.tsx`, `ResetProgramModal.test.tsx`, `LogsScreen.test.tsx`, `views.test.js`, and `App.test.jsx` all pass green after implementation; `npx eslint src api tests`, `npm run typecheck`, `npm test`, and `npm run build` all exit 0 with zero CSS edits required (Stage 6 `styler` N/A).
