# Phase 6 Group 1 Spec: App Shell Context Split & Declarative View Registry (Items 6.1 & 6.2)

- **Run ID:** `phase-6-group-1-context-split-and-view-registry-2026-11-27`
- **Baseline:** branch `iphone` @ `9cd62271d8e4e699799c114f44842592489c1d0b`
- **Phase Objective (`REFACTOR_PLAN.md` Phase 6):** "Clearer structure and fewer unnecessary re-renders."
- **Styler required: no** (all existing CSS classes, tokens, and DOM structure in `src/css/index.css` and `src/css/utils.css` are preserved without visual or stylesheet changes)

---

## 1. Summary & Non-Goals

### In Scope (Phase 6 Group 1)
1. **Item 6.1 — Split `AppContext` into `AuthContext` and `DataContext`:**
   - Replace the monolithic `src/context/AppContext.jsx` with two focused context modules:
     - `src/context/AuthContext.js` (`AuthContext`, `useAuthContext`) owning authenticated user identity and auth-modal visibility state/setters.
     - `src/context/DataContext.js` (`DataContext`, `useDataContext`) owning Phase 4 `useUserData` state/actions, derived `userData`, active workout session state, view navigation state, and shell-coordinated persistence actions (`clearStorage`, `handleSavePlan`, `handleResetSystem`).
   - Stabilize all App-shell action callbacks with `useCallback` and wrap both provider values in `useMemo` so auth-only updates do not re-render data-only consumers and data/view/transition updates do not re-render auth-only consumers.
   - Preserve strict provider guards in `useAuthContext()` and `useDataContext()`, throwing explicit errors when called outside their respective providers.
   - Migrate every consumer and test in `src/` off `AppContext` / `useAppContext`, then delete `src/context/AppContext.jsx`.
2. **Item 6.2 — Declarative `src/views.js` View Registry Map:**
   - Create `src/views.js` defining canonical `VIEWS` constants, `DEFAULT_VIEW`, frozen `VIEW_REGISTRY`, `isValidView`, and `getViewConfig`.
   - Replace all ad-hoc `view ===` render branching in `src/App.jsx` and hardcoded view-string nav guards in `src/components/layout/Layout.jsx` with declarative registry lookups.
   - Replace remaining magic view strings (`"welcome"`, `"plan"`, `"logs"`, `"profile"`, `"active"`) in `src/App.jsx`, `src/components/layout/Layout.jsx`, `src/features/workout/ActiveWorkout.jsx`, and `src/hooks/useWorkout.js` with `VIEWS.*` constants.
   - Preserve all existing auth-modal, loading/sync-gate, `Layout` chrome vs. full-screen behavior, Phase 4 Group 2 optimistic-transition view pinning, `activeWorkout` guard, and safe fallback behavior for unknown view keys.

### Explicit Non-Goals (Out of Scope)
- **No persisted data-shape changes:** Firestore documents (`users/{uid}` and `users/{uid}/workouts/{workoutId}`), `userData` (`{ profile, plan, history }`), and `localStorage` (`STORAGE_KEYS.ACTIVE_WORKOUT = "fitgen:active:v1"`) MUST remain byte-for-byte compatible.
- **No router or state library:** Per `.memory/knowledge/coding-standards.md`, do not add React Router, Zustand, Redux, Tailwind, TypeScript, or path aliases.
- **Group 2 (Items 6.3, 6.4) excluded:** Do NOT move `src/utils/handleModeChange.jsx` into `src/features/auth/`, and do NOT refactor `src/features/onboarding/helpers/renderStep.jsx` or `src/features/onboarding/helpers/handleNextStep.js`.
- **Group 3 (Items 6.5, 6.7) excluded:** Do NOT replace `alert()` with a `Toast` component, do NOT extract the Reset Program modal from `ProfileScreen.jsx`, and do NOT perform unrelated unused-import or lint cleanup outside files directly touched by Group 1.
- **Pre-existing out-of-band working tree files MUST NOT be modified:** `REFACTOR_PLAN.md` and `MODULARIZATION_TS_PLAN.md`.

---

## 2. File Inventory

**Styler required: no**

### Files to Create
| Path | Owner | Purpose |
|---|---|---|
| `src/context/AuthContext.js` | `implementer` | `AuthContext` + strict `useAuthContext()` guard hook (plain `.js`, no JSX) |
| `src/context/DataContext.js` | `implementer` | `DataContext` + strict `useDataContext()` guard hook (plain `.js`, no JSX) |
| `src/views.js` | `implementer` | `VIEWS`, `DEFAULT_VIEW`, `VIEW_REGISTRY`, `isValidView`, `getViewConfig` (plain `.js`, no JSX) |
| `src/context/AuthContext.test.jsx` | `tester` | Unit tests for `AuthContext` provider delivery and strict `useAuthContext` guard throw |
| `src/context/DataContext.test.jsx` | `tester` | Unit tests for `DataContext` provider delivery and strict `useDataContext` guard throw |
| `src/views.test.js` | `tester` | Unit tests for `VIEWS`, `VIEW_REGISTRY`, `resolveComponent` (all pinning/guard branches), `isValidView`, and `getViewConfig` fallback |

### Files to Modify
| Path | Owner | Summary of Changes |
|---|---|---|
| `src/App.jsx` | `implementer` | Replace `AppContext.Provider` with nested `AuthContext.Provider` + `DataContext.Provider` with `useMemo` values & `useCallback` handlers; replace `view ===` JSX branching with `src/views.js` registry resolution (`getViewConfig` + `createElement`); use `VIEWS.*` constants |
| `src/features/onboarding/WelcomeScreen.jsx` | `implementer` | Migrate `useAppContext` -> `useAuthContext` (`setShowAuth`) |
| `src/components/layout/Layout.jsx` | `implementer` | Migrate `useAppContext` -> `useDataContext` (`view`, `setView`); derive nav visibility from `getViewConfig(view).showNav` and use `VIEWS.*` constants |
| `src/components/screens/LogsScreen.jsx` | `implementer` | Migrate `useAppContext` -> `useDataContext` (`workouts`, `userData`) |
| `src/components/screens/ProfileScreen.jsx` | `implementer` | Migrate `useAppContext` -> `useAuthContext` (`user`) + `useDataContext` (`userData`, `handleResetSystem`, `clearStorage`, `deleteAll`, `isSynced`, `syncError`, `retrySync`) |
| `src/features/onboarding/ProfileSetupForm.jsx` | `implementer` | Migrate `useAppContext` -> `useAuthContext` (`user`) + `useDataContext` (`handleSavePlan`, `isSynced`, `syncError`, `retrySync`) |
| `src/features/dashboard/PlanDashboard.jsx` | `implementer` | Migrate `useAppContext` -> `useAuthContext` (`user`) + `useDataContext` (`userData`, `isSynced`, `syncError`, `retrySync`) |
| `src/features/workout/ActiveWorkout.jsx` | `implementer` | Migrate `useAppContext` -> `useDataContext` (`activeWorkout`, `setView`); use `VIEWS.PLAN` |
| `src/hooks/useWorkout.js` | `implementer` | Migrate `useAppContext` -> `useAuthContext` (`user`) + `useDataContext` (data/sync/navigation fields); use `VIEWS.PLAN`, `VIEWS.ACTIVE`, `VIEWS.LOGS` |
| `src/App.test.jsx` | `tester` | Migrate capture harness to `useAuthContext` + `useDataContext`; assert disjoint 4/21 key partition, memoization/re-render isolation, and registry rendering + fallback |
| `src/features/onboarding/WelcomeScreen.test.jsx` | `tester` | Wrap with `AuthContext.Provider` only |
| `src/components/layout/Layout.test.jsx` | `tester` | Wrap with `DataContext.Provider` only; cover `VIEWS.WELCOME` and unknown view hiding nav |
| `src/components/screens/LogsScreen.test.jsx` | `tester` | Wrap with `DataContext.Provider` only |
| `src/components/screens/ProfileScreen.test.jsx` | `tester` | Wrap with `AuthContext.Provider` + `DataContext.Provider` |
| `src/features/onboarding/ProfileSetupForm.test.jsx` | `tester` | Wrap with `AuthContext.Provider` + `DataContext.Provider` |
| `src/features/dashboard/PlanDashboard.test.jsx` | `tester` | Wrap with `AuthContext.Provider` + `DataContext.Provider` |
| `src/features/workout/ActiveWorkout.test.jsx` | `tester` | Wrap with `AuthContext.Provider` + `DataContext.Provider` |
| `src/hooks/useWorkout.test.jsx` | `tester` | Wrap hook with `AuthContext.Provider` + `DataContext.Provider` |

### Files to Delete
| Path | Owner | Reason |
|---|---|---|
| `src/context/AppContext.jsx` | `implementer` | Replaced by `src/context/AuthContext.js` and `src/context/DataContext.js`; zero references remain |

---

## 3. Context Architecture (`AuthContext` & `DataContext`)

### 3.1 Component & Provider Hierarchy

```text
App
 └─ AuthContext.Provider (value = memoized authContextValue)
     └─ DataContext.Provider (value = memoized dataContextValue)
         ├─ <div className="app-container">
         │   ├─ (useLayout === false) -> <WelcomeScreen />
         │   └─ (useLayout === true)  -> <Layout>
         │                                └─ [optional wrapper div] -> ActiveViewComponent
         │                                    (PlanDashboard | LogsScreen | ProfileScreen |
         │                                     ProfileSetupForm | ActiveWorkout | null)
         └─ <Modal isOpen={showAuth} onClose={handleCloseAuth} title="LOGIN OR SIGNUP">
             └─ <AuthModal onClose={handleCloseAuth} />
```

**Provider Nesting Order:** `AuthContext.Provider` MUST be the outer provider and `DataContext.Provider` MUST be the inner provider. This matches the unidirectional runtime dependency: `useAuthObserver` produces `user`, which feeds `useUserData(user, { onSyncComplete })`. Neither context has a circular dependency on the other.

### 3.2 `src/context/AuthContext.js`

Plain `.js` module (returns no JSX, avoiding `react-refresh/only-export-components` warnings and conforming to `.memory/knowledge/coding-standards.md`).

- **Exports:**
  - `export const AuthContext = createContext(null);`
  - `export function useAuthContext()`
- **Guard Behavior:**
  - If `useContext(AuthContext)` is falsy (`null` / `undefined`), throw:
    ```js
    throw new Error(
      "useAuthContext must be used within an AuthContext.Provider"
    );
    ```
- **Exact Value Shape (4 keys — sorted: `["setShowAuth", "setUser", "showAuth", "user"]`):**
  | Key | Type | Source | Stability Guarantee |
  |---|---|---|---|
  | `user` | `object \| null` | `useAuthObserver(handleLogoutEvent)` | Changes only on Firebase auth state transition |
  | `setUser` | `Function` | `useAuthObserver(handleLogoutEvent)` (`useState` setter) | Referentially stable for component lifetime |
  | `showAuth` | `boolean` | `useState(false)` in `App.jsx` | Changes only when auth modal opens/closes |
  | `setShowAuth` | `Function` | `useState(false)` setter in `App.jsx` | Referentially stable for component lifetime |

- **Memoization Contract in `App.jsx`:**
  ```js
  const authContextValue = useMemo(
    () => ({
      user,
      setUser,
      showAuth,
      setShowAuth,
    }),
    [user, setUser, showAuth]
  );
  ```
  - `authContextValue` MUST retain the exact same object reference (`Object.is`) across re-renders triggered by `DataContext` state (`profile`, `plan`, `workouts`, `status`, `error`, `isSynced`, `syncError`, `view`, `activeWorkout`) or App-shell transition flags (`isSavingPlan`, `isResettingProgram`).
  - Note on `useAuth`: `src/hooks/useAuth.js` stays a stateless helper hook called at feature boundaries (`AuthModal`, `ProfileScreen`) rather than inside `AuthContext`. Putting `handleDeleteAccount` inside `AuthContext` would invert the dependency direction because `handleDeleteAccount` requires `deleteAll` and `clearStorage` from `DataContext`.

### 3.3 `src/context/DataContext.js`

Plain `.js` module (returns no JSX).

- **Exports:**
  - `export const DataContext = createContext(null);`
  - `export function useDataContext()`
- **Guard Behavior:**
  - If `useContext(DataContext)` is falsy (`null` / `undefined`), throw:
    ```js
    throw new Error(
      "useDataContext must be used within a DataContext.Provider"
    );
    ```
- **Exact Value Shape (21 keys — sorted: `["activeWorkout", "addWorkout", "clearStorage", "deleteAll", "error", "handleResetSystem", "handleSavePlan", "isSynced", "plan", "profile", "resetProgram", "retrySync", "savePlan", "setActiveWorkout", "setView", "status", "syncError", "updatePlan", "userData", "view", "workouts"]`):**
  | Key | Type | Source | Stability Guarantee |
  |---|---|---|---|
  | `profile` | `object \| null` | `useUserData` | Changes only when profile updates or user clears |
  | `plan` | `object \| null` | `useUserData` | Changes only when plan updates or user clears |
  | `workouts` | `Array` | `useUserData` | Stable `EMPTY_WORKOUTS` when empty; updates on workout changes |
  | `status` | `"loading" \| "ready" \| "error"` | `useUserData` | Distinct sync lifecycle state |
  | `error` | `Error \| null` | `useUserData` | Non-null only when `status === "error"` |
  | `isSynced` | `boolean` | `useUserData` | `Boolean(uid && status === "ready")` |
  | `syncError` | `Error \| null` | `useUserData` | Non-null only when `uid && status === "error"` |
  | `retrySync` | `Function` | `useUserData` (`useCallback`) | Stable for given `uid` |
  | `savePlan` | `Function` | `useUserData` (`useCallback`) | Stable for given `(uid, status)` |
  | `updatePlan` | `Function` | `useUserData` (`useCallback`) | Stable for given `(uid, status)` |
  | `addWorkout` | `Function` | `useUserData` (`useCallback`) | Stable for given `(uid, status)` |
  | `resetProgram` | `Function` | `useUserData` (`useCallback`) | Stable for given `(uid, status)` |
  | `deleteAll` | `Function` | `useUserData` (`useCallback`) | Stable for given `uid` |
  | `userData` | `{ profile, plan, history }` | `useMemo` in `App.jsx` | Stable while `(profile, plan, workouts)` unchanged |
  | `view` | `string` (`VIEWS.*`) | `useState(DEFAULT_VIEW)` in `App.jsx` | Changes only on navigation |
  | `setView` | `Function` | `useState` setter in `App.jsx` | Referentially stable for component lifetime |
  | `activeWorkout` | `object \| null` | `useState(null)` in `App.jsx` | Changes only on workout start/finish/clear |
  | `setActiveWorkout` | `Function` | `useState` setter in `App.jsx` | Referentially stable for component lifetime |
  | `clearStorage` | `Function` | `useCallback(..., [])` in `App.jsx` | Referentially stable for component lifetime |
  | `handleSavePlan` | `Function` | `useCallback(..., [savePlan])` in `App.jsx` | Stable while `savePlan` is stable |
  | `handleResetSystem` | `Function` | `useCallback(..., [resetProgram])` in `App.jsx` | Stable while `resetProgram` is stable |

- **Design rationale for keeping `view` and `activeWorkout` in `DataContext`:**
  - `REFACTOR_PLAN.md` Item 6.1 specifies splitting into exactly two contexts (`AuthContext` and `DataContext`).
  - Only one screen is mounted at any time; when `view` changes, the outgoing screen unmounts and the incoming screen mounts regardless of whether `view` lives in a second or third context.
  - Keeping strictly two contexts preserves a clean 4 + 21 = 25 disjoint partition of the legacy `AppContext` contract with zero `setUserData` resurrection and minimal wrapper boilerplate in tests.

### 3.4 Stabilized App-Shell Callbacks & Memoization Contract (`src/App.jsx`)

All handlers passed to hooks, contexts, or child components in `App.jsx` MUST be stabilized with `useCallback`:

```js
const clearStorage = useCallback(() => {
  clearLocalDataRef.current?.();
  setActiveWorkout(null);
  activeWorkoutStore.clear();
  setIsSavingPlan(false);
  setIsResettingProgram(false);
}, []);

const handleLogoutEvent = useCallback(() => {
  clearStorage();
  setView(VIEWS.WELCOME);
}, [clearStorage]);

const handleSyncComplete = useCallback((hasPlan) => {
  setView((currentView) =>
    currentView === VIEWS.WELCOME
      ? hasPlan
        ? VIEWS.PLAN
        : VIEWS.PROFILE
      : currentView
  );
}, []);

const handleSavePlan = useCallback(
  async (nextPlan, nextProfile) => {
    setIsSavingPlan(true);
    try {
      await savePlan(nextPlan, nextProfile);
      setView(VIEWS.PLAN);
    } finally {
      setIsSavingPlan(false);
    }
  },
  [savePlan]
);

const handleResetSystem = useCallback(async () => {
  setIsResettingProgram(true);
  try {
    await resetProgram();
    activeWorkoutStore.clear();
    setActiveWorkout(null);
    setView(VIEWS.PROFILE);
  } finally {
    setIsResettingProgram(false);
  }
}, [resetProgram]);

const handleCloseAuth = useCallback(() => {
  setShowAuth(false);
}, []);
```

- **`dataContextValue` memoization:**
  ```js
  const dataContextValue = useMemo(
    () => ({
      profile,
      plan,
      workouts,
      status,
      error,
      isSynced,
      syncError,
      retrySync,
      savePlan,
      updatePlan,
      addWorkout,
      resetProgram,
      deleteAll,
      userData,
      view,
      setView,
      activeWorkout,
      setActiveWorkout,
      clearStorage,
      handleSavePlan,
      handleResetSystem,
    }),
    [
      profile,
      plan,
      workouts,
      status,
      error,
      isSynced,
      syncError,
      retrySync,
      savePlan,
      updatePlan,
      addWorkout,
      resetProgram,
      deleteAll,
      userData,
      view,
      activeWorkout,
      clearStorage,
      handleSavePlan,
      handleResetSystem,
    ]
  );
  ```
- **Key isolation invariants:**
  1. Toggling `showAuth` (`setShowAuth(true)` / `setShowAuth(false)`) MUST NOT change `dataContextValue`'s reference.
  2. Mutating any `DataContext` field (`plan`, `profile`, `workouts`, `status`, `error`, `isSynced`, `syncError`, `view`, `activeWorkout`) MUST NOT change `authContextValue`'s reference.
  3. Toggling local `isSavingPlan` or `isResettingProgram` alone MUST NOT change `authContextValue`'s reference (and only changes `dataContextValue` when underlying `plan`/`profile`/`view`/`activeWorkout` state actually changes).
  4. `Object.keys(authContextValue)` and `Object.keys(dataContextValue)` MUST be strictly disjoint (`intersection === []`), contain all 25 legacy keys across both contexts, and NEVER expose `setUserData`.

### 3.5 Distinct Async / Sync State Contract (Never Mask Errors as Loading)

Splitting contexts MUST preserve the exact three-way sync state distinction across `App.jsx`, `useWorkout.js`, `ProfileScreen.jsx`, `ProfileSetupForm.jsx`, `PlanDashboard.jsx`, and `DayDetailModal.jsx`:

| State | Condition (`AuthContext` + `DataContext`) | UI Contract | Write Guard Contract |
|---|---|---|---|
| **Sync Ready** | `!user` OR `(user && isSynced && !syncError)` (`status === "ready"`) | No sync banner; action buttons enabled | Writes permitted |
| **Sync Pending (Loading)** | `Boolean(user && !isSynced && !syncError)` (`status === "loading"`) | `role="status"` + `aria-live="polite"` banner (`"Syncing your cloud data..."` / `"Still syncing your cloud data..."`); destructive/write triggers disabled; NO `role="alert"` and NO `Retry Sync` button | Rejects with `"Still syncing your data from the cloud. Please try again in a moment."` |
| **Sync Failed (Error)** | `Boolean(user && !isSynced && syncError)` (`status === "error"`) | `role="alert"` banner with `.alert-error`, displaying `syncError?.message \|\| "Failed to sync your cloud data."` and a `"Retry Sync"` button invoking `retrySync()`; NO `"Syncing..."` status banner (errors are NEVER masked as loading) | Rejects with distinct sync-failed error message (`handleSavePlan`, `handleResetSystem`, `useWorkout`) |

---

## 4. Declarative View Registry (`src/views.js`)

### 4.1 Module Path & Exports

- **Path:** `src/views.js` (plain `.js` module beside `src/App.jsx`; no JSX syntax, zero `react-refresh` warnings, zero router dependency).
- **Exports:**
  1. `VIEWS` — frozen enum of canonical view identifiers:
     ```js
     export const VIEWS = Object.freeze({
       WELCOME: "welcome",
       PLAN: "plan",
       LOGS: "logs",
       PROFILE: "profile",
       ACTIVE: "active",
     });
     ```
  2. `DEFAULT_VIEW = VIEWS.WELCOME`
  3. `VIEW_REGISTRY` — frozen map keyed by `VIEWS.*` values.
  4. `isValidView(view)` — prototype-safe check:
     ```js
     export function isValidView(view) {
       return (
         typeof view === "string" &&
         Object.prototype.hasOwnProperty.call(VIEW_REGISTRY, view)
       );
     }
     ```
  5. `getViewConfig(view)` — returns `VIEW_REGISTRY[view]` when `isValidView(view)` is true, otherwise returns `VIEW_REGISTRY[DEFAULT_VIEW]`.

### 4.2 Registry Entry Shape

Every entry in `VIEW_REGISTRY` MUST be frozen and implement the exact shape:

```js
{
  id: string,                    // Canonical VIEWS.* key
  useLayout: boolean,            // Wrap view inside <Layout> chrome?
  showNav: boolean,              // Render .bottom-nav and .content-area.has-nav inside <Layout>?
  wrapperClassName: string|null, // null = no wrapper div; "" = bare <div>; "view-container" = <div className="view-container">
  component: ComponentType,      // Primary static imported React component
  setupComponent?: ComponentType,// Secondary static component (VIEWS.PROFILE -> ProfileSetupForm)
  resolveComponent: (state) => ComponentType | null,
}
```

### 4.3 Complete Registry Mapping Table

| `VIEWS` Key | String Value | `useLayout` | `showNav` | `wrapperClassName` | `component` | `resolveComponent({ plan, isSavingPlan, isResettingProgram, activeWorkout } = {})` |
|---|---|---|---|---|---|---|
| `VIEWS.WELCOME` | `"welcome"` | `false` | `false` | `null` | `WelcomeScreen` | `() => WelcomeScreen` |
| `VIEWS.PLAN` | `"plan"` | `true` | `true` | `null` | `PlanDashboard` | `() => PlanDashboard` |
| `VIEWS.LOGS` | `"logs"` | `true` | `true` | `"view-container"` | `LogsScreen` | `() => LogsScreen` |
| `VIEWS.PROFILE` | `"profile"` | `true` | `true` | `"view-container"` | `ProfileScreen` (`setupComponent: ProfileSetupForm`) | `({ plan, isSavingPlan, isResettingProgram } = {}) => (Boolean(plan) \|\| isResettingProgram) && !isSavingPlan ? ProfileScreen : ProfileSetupForm` |
| `VIEWS.ACTIVE` | `"active"` | `true` | `false` | `""` | `ActiveWorkout` | `({ activeWorkout } = {}) => (activeWorkout ? ActiveWorkout : null)` |

### 4.4 How `src/App.jsx` Resolves and Renders Views

`src/App.jsx` MUST contain **zero** `view ===` JSX rendering branches:

```jsx
const activeViewConfig = getViewConfig(view);
const ActiveViewComponent = activeViewConfig.resolveComponent({
  plan,
  isSavingPlan,
  isResettingProgram,
  activeWorkout,
});

const viewElement = ActiveViewComponent
  ? createElement(ActiveViewComponent)
  : null;

const renderedView =
  viewElement && activeViewConfig.wrapperClassName !== null ? (
    <div className={activeViewConfig.wrapperClassName || undefined}>
      {viewElement}
    </div>
  ) : (
    viewElement
  );

return (
  <AuthContext.Provider value={authContextValue}>
    <DataContext.Provider value={dataContextValue}>
      <div className="app-container">
        {activeViewConfig.useLayout ? (
          <Layout>{renderedView}</Layout>
        ) : (
          renderedView
        )}
      </div>

      <Modal
        isOpen={showAuth}
        onClose={handleCloseAuth}
        title="LOGIN OR SIGNUP"
      >
        <AuthModal onClose={handleCloseAuth} />
      </Modal>
    </DataContext.Provider>
  </AuthContext.Provider>
);
```

- **Why `createElement(ActiveViewComponent)`:** `eslint-plugin-react-hooks@7.0.1` (`react-hooks/static-components`) can flag `<DynamicComp />` when `DynamicComp` is returned by a helper function during render. Calling `createElement(ActiveViewComponent)` on a top-level imported component reference returned by `resolveComponent(...)` is 100% compliant with React 19 reconciliation (preserving component identity and state across renders) and passes `npx eslint src api` with zero warnings and zero `eslint-disable` comments.
- **Note on `handleSyncComplete`:** The single non-render comparison `currentView === VIEWS.WELCOME` inside `handleSyncComplete`'s `setView` functional updater is a state-transition guard (preventing live cloud snapshots from hijacking navigation once the user has left the welcome screen), not a JSX rendering branch.

### 4.5 Interaction with Gates & Edge Cases

1. **Auth gate & logout:**
   - Unauthenticated startup initializes `view` to `DEFAULT_VIEW` (`VIEWS.WELCOME`), resolving `WelcomeScreen` with `useLayout: false` (full-screen).
   - `AuthModal` stays mounted at shell level inside `<Modal isOpen={showAuth} onClose={handleCloseAuth} title="LOGIN OR SIGNUP">`, accessible via `AuthContext.setShowAuth`.
   - On logout or anonymous auto-sign-out (`handleLogoutEvent`), `clearStorage()` resets data/activeWorkout/pinning flags and `setView(VIEWS.WELCOME)` returns cleanly to `WelcomeScreen`.
2. **Initial sync / loading gate:**
   - While initial Firestore sync is pending (`status === "loading"`), `view` remains `VIEWS.WELCOME` until `useUserData` invokes `onSyncComplete(hasPlan)`.
   - On sync completion (or initial sync failure calling `onSyncComplete(false)`), `handleSyncComplete` transitions `VIEWS.WELCOME` -> `VIEWS.PLAN` (`hasPlan === true`) or `VIEWS.PROFILE` (`hasPlan === false`), without altering `view` if the user is already on another screen.
   - Mid-session live snapshots or errors never reset `view`.
3. **Optimistic-transition view pinning (Phase 4 Group 2):**
   - `VIEWS.PROFILE`'s `resolveComponent` evaluates `(Boolean(plan) || isResettingProgram) && !isSavingPlan`:
     - During in-flight `handleSavePlan`: `isSavingPlan === true` keeps `ProfileSetupForm` mounted even while optimistic `plan` is non-null; if save rejects, rollback restores `plan = null` and `isSavingPlan = false` keeps `ProfileSetupForm` mounted; if save resolves, `setView(VIEWS.PLAN)` navigates to `PlanDashboard`.
     - During in-flight `handleResetSystem`: `isResettingProgram === true` keeps `ProfileScreen` mounted even while optimistic `plan` is `null`; if reset rejects, rollback restores `plan` and `isResettingProgram = false` keeps `ProfileScreen` mounted; if reset resolves, `isResettingProgram = false` with `plan === null` transitions cleanly to `ProfileSetupForm`.
4. **Active workout guard:**
   - `VIEWS.ACTIVE` resolves `ActiveWorkout` only when `Boolean(activeWorkout)` is truthy; if `activeWorkout` is `null`, `resolveComponent` returns `null` inside `<Layout>` (no nav bar, no crash).
5. **Layout chrome & bottom navigation (`src/components/layout/Layout.jsx`):**
   - `Layout` reads `{ view, setView }` from `useDataContext()` and `{ showNav } = getViewConfig(view)`.
   - Bottom nav items are driven from `VIEWS.PLAN`, `VIEWS.LOGS`, `VIEWS.PROFILE` with identical icons (`Calendar`, `Dumbbell`, `User`), labels (`"PLAN"`, `"LOGS"`, `"PROFILE"`), and CSS classes (`.app-container`, `.content-area`, `.has-nav`, `.bottom-nav`, `.btn-nav`, `.active`).
6. **Unknown / fallback view keys:**
   - Passing any unknown or non-own key (`"unknown"`, `""`, `null`, `undefined`, `"toString"`, `"constructor"`, `"__proto__"`) to `getViewConfig(view)` deterministically falls back to `VIEW_REGISTRY[VIEWS.WELCOME]` (`useLayout: false`, `showNav: false`, `WelcomeScreen`), preventing blank screens, crashes, or prototype-chain lookups.

---

## 5. Complete Consumer Migration Table

Every file in `src/` referencing `AppContext`, `useAppContext`, or view strings:

| File | Current Context / View Usage | Target Context / View Usage | Notes |
|---|---|---|---|
| `src/context/AppContext.jsx` | Exports `AppContext`, `useAppContext` | **DELETE** | Replaced by `AuthContext.js` + `DataContext.js` |
| `src/App.jsx` | Provides `AppContext`; `view ===` JSX branches; magic view strings | Provides `AuthContext` (outer) + `DataContext` (inner) with `useMemo`/`useCallback`; `getViewConfig(view)` + `createElement`; `VIEWS.*` | Removes direct screen imports from `App.jsx` |
| `src/features/onboarding/WelcomeScreen.jsx` | `useAppContext()` -> `{ setShowAuth }` | `useAuthContext()` -> `{ setShowAuth }` | Data-isolated: zero `DataContext` subscription |
| `src/components/layout/Layout.jsx` | `useAppContext()` -> `{ view, setView }`; hardcoded `"welcome"`, `"active"`, `"plan"`, `"logs"`, `"profile"` | `useDataContext()` -> `{ view, setView }`; `getViewConfig(view).showNav`; `VIEWS.PLAN`, `VIEWS.LOGS`, `VIEWS.PROFILE` | Auth-isolated: zero `AuthContext` subscription |
| `src/components/screens/LogsScreen.jsx` | `useAppContext()` -> `{ userData }` | `useDataContext()` -> `{ workouts, userData }` (`const history = workouts ?? userData?.history ?? []`) | Auth-isolated: zero `AuthContext` subscription |
| `src/components/screens/ProfileScreen.jsx` | `useAppContext()` -> `{ user, userData, handleResetSystem, clearStorage, deleteAll, isSynced, syncError, retrySync }` | `useAuthContext()` -> `{ user }`; `useDataContext()` -> `{ userData, handleResetSystem: onResetSystem, clearStorage, deleteAll, isSynced = true, syncError = null, retrySync }` | Preserves `useAuth({ user, clearStorage, deleteAll })` and sync banners |
| `src/features/onboarding/ProfileSetupForm.jsx` | `useAppContext()` -> `{ handleSavePlan, user, isSynced, syncError, retrySync }` | `useAuthContext()` -> `{ user = null }`; `useDataContext()` -> `{ handleSavePlan: onSavePlan, isSynced = true, syncError = null, retrySync }` | Preserves validation, generation, and sync banners |
| `src/features/dashboard/PlanDashboard.jsx` | `useAppContext()` -> `{ user, userData, isSynced, syncError, retrySync }` | `useAuthContext()` -> `{ user }`; `useDataContext()` -> `{ userData, isSynced = true, syncError = null, retrySync }` | Preserves `useWorkout()`, week clamping, modals, and sync banners |
| `src/features/workout/ActiveWorkout.jsx` | `useAppContext()` -> `{ activeWorkout, setView }`; `setView("plan")` | `useDataContext()` -> `{ activeWorkout: workout, setView }`; `setView(VIEWS.PLAN)` | Uses `useWorkout()` internally (which reads both contexts) |
| `src/hooks/useWorkout.js` | `useAppContext()` -> `{ user, status, isSynced, syncError, userData, plan, profile, workouts, updatePlan, addWorkout, setView, setActiveWorkout }`; magic strings `"plan"`, `"active"`, `"logs"` | `useAuthContext()` -> `{ user }`; `useDataContext()` -> `{ status, isSynced, syncError, userData, plan: ctxPlan, profile: ctxProfile, workouts: ctxWorkouts, updatePlan, addWorkout, setView, setActiveWorkout }`; `VIEWS.PLAN`, `VIEWS.ACTIVE`, `VIEWS.LOGS` | Preserves sync guards and optimistic/paused workout flows |
| `src/App.test.jsx` | Imports `useAppContext`; tests 25 `AppContext` keys | Imports `useAuthContext`, `useDataContext`, `VIEWS`; tests 4 + 21 disjoint split, memo stability, re-render isolation, and registry views/fallback | Preserves all existing sync, optimistic pinning, reset, logout, and anonymous tests |
| `src/features/onboarding/WelcomeScreen.test.jsx` | `AppContext.Provider` | `AuthContext.Provider` only | Proves `WelcomeScreen` does not require `DataContext` |
| `src/components/layout/Layout.test.jsx` | `AppContext.Provider` | `DataContext.Provider` only | Proves `Layout` does not require `AuthContext`; adds `VIEWS.WELCOME` & unknown view nav-hiding checks |
| `src/components/screens/LogsScreen.test.jsx` | `AppContext.Provider` | `DataContext.Provider` only | Proves `LogsScreen` does not require `AuthContext` |
| `src/components/screens/ProfileScreen.test.jsx` | `AppContext.Provider` | `AuthContext.Provider` + `DataContext.Provider` | Splits `user` into `AuthContext`, data/sync/actions into `DataContext` |
| `src/features/onboarding/ProfileSetupForm.test.jsx` | `AppContext.Provider` | `AuthContext.Provider` + `DataContext.Provider` | Splits `user` into `AuthContext`, data/sync/actions into `DataContext` |
| `src/features/dashboard/PlanDashboard.test.jsx` | `AppContext.Provider` | `AuthContext.Provider` + `DataContext.Provider` | Updates both `renderDashboard` and `StatefulDashboardHarness` |
| `src/features/workout/ActiveWorkout.test.jsx` | `AppContext.Provider` | `AuthContext.Provider` + `DataContext.Provider` | Splits `user` into `AuthContext`, workout/data/navigation into `DataContext` |
| `src/hooks/useWorkout.test.jsx` | `AppContext.Provider` | `AuthContext.Provider` + `DataContext.Provider` | Updates `renderUseWorkout` wrapper |

**Confirmed untouched (no `AppContext` or view-string usage):** `AuthModal.jsx`, `DeleteAccountModal.jsx`, `Schedule.jsx`, `DayDetailModal.jsx`, `FeedbackModal.jsx`, `WorkoutCard.jsx`, `RestTimer.jsx`, `Button.jsx`, `Modal.jsx`, `NavIcon.jsx`, `TextInput.jsx`, `Slider.jsx`, `DisplayStep.jsx`, `InputStep.jsx`, `SliderStep.jsx`, `useAuth.js`, `useAuthObserver.js`, `useUserData.js`, and all `src/css/*` files.

---

## 6. Styling & Accessibility Contract

### Styling
- No new CSS classes, inline styles, or `:root` token changes are introduced (`Styler required: no`).
- All existing semantic classes remain identical: `.app-container`, `.content-area`, `.has-nav`, `.bottom-nav`, `.view-container`, `.btn-nav`, `.active`, `.card`, `.alert-error`, `.button`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-muted`.
- Components MUST NOT import CSS files (`main.jsx` owns `src/css/index.css`).

### Accessibility & Interaction
- `Layout` bottom navigation MUST render real `<button>` elements (via `NavIcon` -> `Button`) with accessible names `"PLAN"`, `"LOGS"`, `"PROFILE"` and hide them completely on `VIEWS.WELCOME`, `VIEWS.ACTIVE`, and unknown fallback views.
- Auth modal MUST continue using `Modal` with `role="dialog"`, `aria-modal="true"`, `aria-label="LOGIN OR SIGNUP"`, and close button `aria-label="Close modal"`.
- Sync pending banners MUST use `role="status"` and `aria-live="polite"`; sync failure and action error banners MUST use `role="alert"` with interactive `"Retry Sync"` / `"Retry"` buttons.
- All interactive disabled/busy states (`disabled`, `aria-busy`) across `ProfileScreen`, `ProfileSetupForm`, `PlanDashboard`, `DayDetailModal`, and `ActiveWorkout` MUST remain unchanged.

---

## 7. Acceptance Criteria & Red-Phase Test Plan for `tester`

### Falsifiable Acceptance Criteria
- **AC-1 (Clean context split & deletion):** `src/context/AppContext.jsx` is deleted; `src/context/AuthContext.js` and `src/context/DataContext.js` exist as plain `.js` modules; zero references to `AppContext` or `useAppContext` remain anywhere in `src/`.
- **AC-2 (Strict context guards):**
  - Calling `useAuthContext()` outside `AuthContext.Provider` (or with `value={null}`) throws `"useAuthContext must be used within an AuthContext.Provider"`.
  - Calling `useDataContext()` outside `DataContext.Provider` (or with `value={null}`) throws `"useDataContext must be used within a DataContext.Provider"`.
- **AC-3 (Exact disjoint key partition):**
  - `AuthContext` exposes strictly the 4 keys `["setShowAuth", "setUser", "showAuth", "user"]`.
  - `DataContext` exposes strictly the 21 keys `["activeWorkout", "addWorkout", "clearStorage", "deleteAll", "error", "handleResetSystem", "handleSavePlan", "isSynced", "plan", "profile", "resetProgram", "retrySync", "savePlan", "setActiveWorkout", "setView", "status", "syncError", "updatePlan", "userData", "view", "workouts"]`.
  - Zero key overlap; `setUserData` remains absent (`undefined`).
- **AC-4 (Memoized provider value stability & re-render isolation):**
  - Toggling `showAuth` via `setShowAuth(true)` / `setShowAuth(false)` updates `AuthContext` value identity while keeping `DataContext` value reference strictly identical (`===`), causing 0 extra renders in a `React.memo` `DataContext`-only consumer.
  - Updating `DataContext` state (`setView`, `setActiveWorkout`, live `plan`/`profile`/`workouts` snapshot updates) updates `DataContext` value identity while keeping `AuthContext` value reference strictly identical (`===`), causing 0 extra renders in a `React.memo` `AuthContext`-only consumer.
  - Standalone `WelcomeScreen` renders with ONLY `AuthContext.Provider`; standalone `Layout` and `LogsScreen` render with ONLY `DataContext.Provider`.
- **AC-5 (Declarative `src/views.js` registry & zero `view ===` render branching in `App.jsx`):**
  - `src/views.js` exports frozen `VIEWS`, `DEFAULT_VIEW`, frozen `VIEW_REGISTRY`, `isValidView`, and `getViewConfig`.
  - `src/App.jsx` contains zero `view ===` JSX rendering branches and delegates layout, wrapper, and component resolution to `getViewConfig(view)`.
  - `src/components/layout/Layout.jsx` derives nav visibility from `getViewConfig(view).showNav` and uses `VIEWS.*` constants.
  - All 5 views (`welcome`, `plan`, `logs`, `profile` with/without plan & during optimistic save/reset pinning, `active` with/without `activeWorkout`) render identically to baseline.
  - Unknown / malformed / prototype-property view keys (`"nonexistent"`, `""`, `null`, `undefined`, `"toString"`, `"constructor"`, `"__proto__"`) fall back to `VIEW_REGISTRY[VIEWS.WELCOME]` (`WelcomeScreen`, no `<Layout>`, no crash).
- **AC-6 (Zero regressions & clean gates):**
  - All existing behavior tests (sync pending vs. error distinction, optimistic save/reset pinning & rollback, live Firestore snapshot propagation, account deletion, logout hygiene, anonymous auto-sign-out, paused workout conflict resolution, week-tab non-jumping, immutable exercise swap) pass.
  - `npx eslint src api` exits 0 with 0 errors and 0 warnings.
  - `npm test` exits 0.
  - `npm run build` exits 0.

### Red-Phase Test Plan for `tester`
Per `.memory/knowledge/testing.md`, provide contexts through real providers (`AuthContext.Provider`, `DataContext.Provider`) — do not mock `useAuthContext` or `useDataContext`.

1. **New `src/context/AuthContext.test.jsx`:**
   - Throws exact guard message when `useAuthContext()` is called with no provider and when `value={null}`.
   - Returns provided value inside `AuthContext.Provider`.
2. **New `src/context/DataContext.test.jsx`:**
   - Throws exact guard message when `useDataContext()` is called with no provider and when `value={null}`.
   - Returns provided value inside `DataContext.Provider`.
3. **New `src/views.test.js`:**
   - Asserts `VIEWS` keys/values and immutability (`Object.isFrozen`).
   - Asserts every `Object.values(VIEWS)` has a frozen entry in `VIEW_REGISTRY` with expected `id`, `useLayout`, `showNav`, `wrapperClassName`, `component`, and `resolveComponent`.
   - Exhaustively tests `VIEW_REGISTRY[VIEWS.PROFILE].resolveComponent` across all 8 `(plan, isSavingPlan, isResettingProgram)` combinations.
   - Tests `VIEW_REGISTRY[VIEWS.ACTIVE].resolveComponent` returns `ActiveWorkout` when `activeWorkout` is present and `null` when absent.
   - Tests `isValidView` and `getViewConfig` for all valid keys plus invalid/edge inputs (`"unknown"`, `""`, `null`, `undefined`, `42`, `"toString"`, `"constructor"`, `"__proto__"`).
4. **Updated `src/App.test.jsx`:**
   - Migrate harness to `useAuthContext` + `useDataContext` and assert the exact 4-key / 21-key disjoint split.
   - Add a **memoization & re-render isolation test** using `React.memo` probes (an Auth-only probe counting renders and capturing `authCtx` reference, and a Data-only probe counting renders and capturing `dataCtx` reference):
     - Toggle `showAuth`: Auth probe re-renders and `authCtx` reference changes; Data probe render count stays unchanged and `dataCtx` reference is strictly `===`.
     - Trigger data/view updates (`setView`, `setActiveWorkout`, live Firestore snapshot): Data probe re-renders and `dataCtx` reference changes; Auth probe render count stays unchanged and `authCtx` reference is strictly `===`.
   - Add **declarative view registry & fallback tests** in `App`:
     - Renders `WelcomeScreen` without `<Layout>` on `VIEWS.WELCOME`.
     - Renders `PlanDashboard`, `LogsScreen` (inside `.view-container`), `ProfileScreen` / `ProfileSetupForm` (inside `.view-container`), and `ActiveWorkout` (only when `activeWorkout` is truthy; renders no `ActiveWorkout` when `activeWorkout` is `null`) inside `<Layout>`.
     - Setting `view` to an unknown key (e.g., `"nonexistent"` or `"toString"`) falls back cleanly to `WelcomeScreen` without `<Layout>` and without throwing.
   - Retain all existing sync-guard, optimistic pinning/rollback, live snapshot, reset, logout, and anonymous sign-out tests.
5. **Updated consumer test suites (8 files):**
   - `WelcomeScreen.test.jsx` -> `AuthContext.Provider` only.
   - `Layout.test.jsx` -> `DataContext.Provider` only (+ tests that `VIEWS.WELCOME` and an unknown view hide bottom nav).
   - `LogsScreen.test.jsx` -> `DataContext.Provider` only.
   - `ProfileScreen.test.jsx`, `ProfileSetupForm.test.jsx`, `PlanDashboard.test.jsx`, `ActiveWorkout.test.jsx`, `useWorkout.test.jsx` -> nested `AuthContext.Provider` + `DataContext.Provider` matching the exact key split.
