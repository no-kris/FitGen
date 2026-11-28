# Phase 6 Group 2 Spec: Auth Mode Switch Component & Declarative Onboarding Steps Config (Items 6.3 & 6.4)

- **Run ID:** `phase-6-group-2-auth-mode-and-onboarding-steps-2026-11-28`
- **Phase Objective (`REFACTOR_PLAN.md` Phase 6):** "Clearer structure and fewer unnecessary re-renders."
- **Source Plan:** `REFACTOR_PLAN.md` lines 201–202 (Items 6.3 & 6.4)
- **Styler required: no** (all existing CSS classes, design tokens, and DOM structure in `src/css/index.css` and `src/css/utils.css` are preserved with zero visual or stylesheet changes)

---

## 1. Goal, Scope & Explicit Non-Goals

### In Scope (Phase 6 Group 2)
1. **Item 6.3 — Move `src/utils/handleModeChange.jsx` into `src/features/auth/` as a React component:**
   - `src/utils/` is reserved for pure functions without React (`.memory/knowledge/coding-standards.md`), whereas `handleModeChange.jsx` renders JSX `<Button>` elements for switching authentication modes (`"login"`, `"signup"`, `"reset"`).
   - Create `src/features/auth/AuthModeSwitch.jsx` (`export default function AuthModeSwitch({ mode, onModeChange })`) following `PascalCase.jsx` component conventions and `onX` callback prop naming.
   - Update its sole caller, `src/features/auth/AuthModal.jsx`, to render `<AuthModeSwitch mode={mode} onModeChange={setMode} />`.
   - Delete `src/utils/handleModeChange.jsx`.
2. **Item 6.4 — Turn `src/features/onboarding/helpers/renderStep.jsx` into a declarative config array of `{ title, component, validate }` and merge in `src/features/onboarding/helpers/handleNextStep.js`:**
   - Replace the two parallel `switch (step)` blocks in `renderStep.jsx` and `handleNextStep.js` (plus the nested ternary heading in `renderStep.jsx`) with a single frozen declarative step-configuration module: `src/features/onboarding/helpers/onboardingSteps.js`.
   - Each step entry in `ONBOARDING_STEPS` carries `{ id, title, component, getProps, validate }`, keeping step count (`TOTAL_STEPS`), titles, UI primitive mapping (`DisplayStep`, `SliderStep`, `InputStep`), and validation rules in one place.
   - Merge `handleNextStep.js`'s validation + error-clearing + clamped step-advancement logic into `onboardingSteps.js` (`validateStep` and `advanceStep`).
   - Update `src/features/onboarding/ProfileSetupForm.jsx` to drive step count, heading, component rendering (`createElement`), validation, and next-step progression from `onboardingSteps.js`.
   - Delete `src/features/onboarding/helpers/renderStep.jsx` and `src/features/onboarding/helpers/handleNextStep.js` (and replace `src/features/onboarding/helpers/handleNextStep.test.js` with `src/features/onboarding/helpers/onboardingSteps.test.js`).
   - Preserve 100% of Phase 3 Group 4 invariants (error clearing on valid step progression and Back navigation, conditional `role="alert"` error display, `exclusions: ""` / `priorities: ""` string defaults, Step 8 generation pending/retry/`useRef` double-submit guards, and distinct cloud-sync pending vs. failed banners).

### Explicit Non-Goals (Out of Scope)
- **No persisted data-shape changes:** Firestore documents (`users/{uid}` and `users/{uid}/workouts/{workoutId}`), `profile` fields (`goal`, `level`, `selectedDays`, `equipment`, `duration`, `weeks`, `exclusions`, `priorities`), `plan`, and `localStorage` (`STORAGE_KEYS.ACTIVE_WORKOUT`) MUST remain byte-for-byte compatible.
- **Phase 6 Group 3 items (Items 6.5 & 6.7) excluded:** Do NOT introduce a `Toast` component or replace `alert()` in `useAuth.js`, do NOT extract the Reset Program modal from `ProfileScreen.jsx`, and do NOT perform unrelated unused-import or lint cleanup outside touched files.
- **No `components/ui` changes:** `Button.jsx`, `TextInput.jsx`, `Slider.jsx`, `DisplayStep.jsx`, `SliderStep.jsx`, and `InputStep.jsx` remain untouched and domain-agnostic.
- **No `toggleDay.js` changes:** `src/features/onboarding/helpers/toggleDay.js` stays untouched and continues to be used by Step 3 (`SCHEDULE`).
- **No auth-flow behavior changes in `AuthModal.jsx`:** Keep `AuthModal.jsx` edits strictly scoped to replacing `handleModeChange` with `AuthModeSwitch` (do not alter `handleSubmit`, `message` handling, or existing auth-modal known debt).
- **No CSS changes:** Do NOT modify `src/css/index.css`, `src/css/utils.css`, or `src/css/animations.css`.
- **Pre-existing out-of-band files MUST NOT be touched:** Do NOT modify `REFACTOR_PLAN.md` or any out-of-band planning files.

---

## 2. Exact File Inventory

**Styler required: no**

### Files to Create
| Path | Owner | Purpose |
|---|---|---|
| `src/features/auth/AuthModeSwitch.jsx` | `implementer` | PascalCase component replacing `src/utils/handleModeChange.jsx` |
| `src/features/onboarding/helpers/onboardingSteps.js` | `implementer` | Plain `.js` declarative step config array (`ONBOARDING_STEPS`, `TOTAL_STEPS`) + `getStepConfig`, `validateStep`, and merged `advanceStep` |
| `src/features/auth/AuthModeSwitch.test.jsx` | `tester` | Unit tests for all 3 auth modes (`"login"`, `"signup"`, `"reset"`) + invalid/unknown mode fallback |
| `src/features/auth/AuthModal.test.jsx` | `tester` | Integration tests verifying `AuthModal` mode transitions via `AuthModeSwitch` (buttons, password visibility, submit label) |
| `src/features/onboarding/helpers/onboardingSteps.test.js` | `tester` | Unit tests for `ONBOARDING_STEPS` contract, `TOTAL_STEPS`, `getStepConfig` clamping, `validateStep`, `advanceStep` (all migrated `handleNextStep` cases + edge cases), and `getProps` handlers |

### Files to Modify
| Path | Owner | Summary of Changes |
|---|---|---|
| `src/features/auth/AuthModal.jsx` | `implementer` | Replace `import handleModeChange from "../../utils/handleModeChange"` with `import AuthModeSwitch from "./AuthModeSwitch"`; replace `{handleModeChange(mode, setMode)}` with `<AuthModeSwitch mode={mode} onModeChange={setMode} />` |
| `src/features/onboarding/ProfileSetupForm.jsx` | `implementer` | Replace `renderStep` & `handleNextStep` imports and hardcoded `totalSteps = 8` with `{ TOTAL_STEPS, getStepConfig, validateStep, advanceStep }` from `./helpers/onboardingSteps`; render step card heading + `createElement(activeStep.component, { ...stepProps, key: activeStep.id })`; delegate progression/validation to `advanceStep` / `validateStep` |
| `src/features/onboarding/ProfileSetupForm.test.jsx` | `tester` | Preserve all existing Phase 3 Group 4 & Phase 6 Group 1 tests untouched; add declarative step-title progression and interactive form-field coverage across Steps 1–8 |

### Files to Delete
| Path | Owner | Reason |
|---|---|---|
| `src/utils/handleModeChange.jsx` | `implementer` | Replaced by `src/features/auth/AuthModeSwitch.jsx`; zero callers remain |
| `src/features/onboarding/helpers/renderStep.jsx` | `implementer` | Replaced by `src/features/onboarding/helpers/onboardingSteps.js` + card rendering in `ProfileSetupForm.jsx`; zero callers remain |
| `src/features/onboarding/helpers/handleNextStep.js` | `implementer` | Merged into `src/features/onboarding/helpers/onboardingSteps.js` (`validateStep` + `advanceStep`); zero callers remain |
| `src/features/onboarding/helpers/handleNextStep.test.js` | `tester` | Superseded by `src/features/onboarding/helpers/onboardingSteps.test.js` (all cases migrated) |

---

## 3. Exact Shapes, Signatures, Exports & Behavioral Contracts

### 3.1 Item 6.3 — `src/features/auth/AuthModeSwitch.jsx`

#### Component Hierarchy
```text
AuthModal (src/features/auth/AuthModal.jsx)
 ├─ message banner (conditional)
 ├─ email / password inputs
 ├─ <div className="flex items-center justify-between mt-2 text-xs font-bold">
 │   └─ <AuthModeSwitch mode={mode} onModeChange={setMode} />
 │       └─ <Button type="button" className="text-primary" ... /> (1 or 2 buttons, or null)
 └─ submit <Button />
```

#### Module Contract
- **Path:** `src/features/auth/AuthModeSwitch.jsx`
- **Export:** `export default function AuthModeSwitch({ mode, onModeChange })` (single component export; compliant with `react-refresh/only-export-components` and `.memory/knowledge/coding-standards.md`).
- **Props:**
  | Prop | Type | Required | Description |
  |---|---|---|---|
  | `mode` | `"login" \| "signup" \| "reset"` | Yes | Current auth modal mode |
  | `onModeChange` | `(nextMode: "login" \| "signup" \| "reset") => void` | Yes | Callback invoked with the target mode when a switch button is clicked |

#### Exact Render Table
| `mode` | Rendered Output | Button `type` | Button `className` | `onClick` Call |
|---|---|---|---|---|
| `"login"` | Fragment with two `<Button>` elements: `"CREATE ACCOUNT"` and `"FORGOT PASS?"` | `"button"` | `"text-primary"` | `onModeChange("signup")` / `onModeChange("reset")` |
| `"signup"` | Single `<Button>` with `text="ALREADY HAVE AN ACCOUNT?"` | `"button"` | `"text-primary"` | `onModeChange("login")` |
| `"reset"` | Single `<Button>` with `text="BACK TO LOGIN"` | `"button"` | `"text-primary"` | `onModeChange("login")` |
| Any other value (`""`, `null`, `undefined`, unknown string) | `null` | — | — | — |

#### Reference Implementation
```jsx
import Button from "../../components/ui/Button";

export default function AuthModeSwitch({ mode, onModeChange }) {
  if (mode === "login") {
    return (
      <>
        <Button
          type="button"
          onClick={() => onModeChange("signup")}
          text="CREATE ACCOUNT"
          className="text-primary"
        />
        <Button
          type="button"
          onClick={() => onModeChange("reset")}
          text="FORGOT PASS?"
          className="text-primary"
        />
      </>
    );
  }

  if (mode === "signup") {
    return (
      <Button
        type="button"
        onClick={() => onModeChange("login")}
        text="ALREADY HAVE AN ACCOUNT?"
        className="text-primary"
      />
    );
  }

  if (mode === "reset") {
    return (
      <Button
        type="button"
        onClick={() => onModeChange("login")}
        text="BACK TO LOGIN"
        className="text-primary"
      />
    );
  }

  return null;
}
```

#### Caller Update (`src/features/auth/AuthModal.jsx`)
- Replace `import handleModeChange from "../../utils/handleModeChange";` with `import AuthModeSwitch from "./AuthModeSwitch";`.
- Replace line 96 `{handleModeChange(mode, setMode)}` with `<AuthModeSwitch mode={mode} onModeChange={setMode} />` inside the existing `<div className="flex items-center justify-between mt-2 text-xs font-bold">` container.
- Leave all other lines in `AuthModal.jsx` unchanged.

---

### 3.2 Item 6.4 — `src/features/onboarding/helpers/onboardingSteps.js`

#### Module Type & ESLint Rationale
- **Path:** `src/features/onboarding/helpers/onboardingSteps.js`
- **Plain `.js` module (zero JSX):** Mirrors `src/views.js` from Phase 6 Group 1. Contains only static imports of UI primitives (`DisplayStep`, `SliderStep`, `InputStep`) and `toggleDay`, frozen configuration objects, and pure helper functions.
- **Why plain `.js` + `getProps` + `createElement`:**
  - Zero `react-refresh/only-export-components` warnings (no components declared in a config/helper module).
  - Zero `react-hooks/static-components` warnings in `eslint-plugin-react-hooks@7.0.1` when `ProfileSetupForm.jsx` renders `{createElement(activeStep.component, { ...stepProps, key: activeStep.id })}` (component references are statically imported top-level components, never constructed during render).
  - Keeps `DisplayStep`, `SliderStep`, and `InputStep` in `src/components/ui/` domain-agnostic and untouched.

#### Exported Symbols
1. `export const ONBOARDING_STEPS` — `Object.freeze([...])` array of 8 frozen step config objects.
2. `export const TOTAL_STEPS = ONBOARDING_STEPS.length;` — canonical step count (`8`).
3. `export function getStepConfig(step)` — 1-based lookup returning a frozen step config object, safely clamped to `[1, TOTAL_STEPS]`.
4. `export function validateStep(step, formData)` — pure validation helper delegating to `getStepConfig(step).validate(formData)` and returning `{}` when valid or `{ [field]: message }` when invalid.
5. `export function advanceStep(step, formData, setStep, setErrors)` — merged replacement for `handleNextStep.js`.

#### Step Config Entry Shape
Every entry in `ONBOARDING_STEPS` MUST be `Object.freeze`'d and implement:
```js
{
  id: string,                                    // Canonical profile field key (unique)
  title: string,                                 // Exact card <h3> title
  component: ComponentType,                      // Static imported DisplayStep | SliderStep | InputStep
  getProps: (formData, setFormData) => Object,   // Builds exact props expected by `component`
  validate: (formData) => Record<string, string> // Returns {} when valid, or { [field]: errorMessage }
}
```

#### Complete 8-Step Declarative Mapping Table
| Step # | Index | `id` | `title` (exact) | `component` | `getProps(formData, setFormData)` | `validate(formData)` |
|---|---|---|---|---|---|---|
| 1 | 0 | `"goal"` | `"TARGET OBJECTIVE"` | `DisplayStep` | `{ list: ["build muscle", "lose weight", "gain strength"], item: "goal", formData, handleClick: (option) => setFormData((prev) => ({ ...prev, goal: option })) }` | `!formData?.goal ? { goal: "Goal is required" } : {}` |
| 2 | 1 | `"level"` | `"EXPERIENCE"` | `DisplayStep` | `{ list: ["beginner", "intermediate", "advanced"], item: "level", formData, handleClick: (option) => setFormData((prev) => ({ ...prev, level: option })) }` | `!formData?.level ? { level: "Level is required" } : {}` |
| 3 | 2 | `"selectedDays"` | `"SCHEDULE"` | `DisplayStep` | `{ list: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], item: "selectedDays", formData, handleClick: (day) => toggleDay(day, setFormData, formData) }` | `!Array.isArray(formData?.selectedDays) \|\| formData.selectedDays.length === 0 ? { selectedDays: "At least one day is required" } : {}` |
| 4 | 3 | `"equipment"` | `"EQUIPMENT"` | `DisplayStep` | `{ list: ["full gym", "home gym (basic equipment)", "bodyweight"], item: "equipment", formData, handleClick: (option) => setFormData((prev) => ({ ...prev, equipment: option })) }` | `!formData?.equipment ? { equipment: "Equipment is required" } : {}` |
| 5 | 4 | `"duration"` | `"DURATION"` | `SliderStep` | `{ value: formData.duration, handleChange: (e) => setFormData((prev) => ({ ...prev, duration: parseInt(e.target.value, 10) })), label: "Workout Duration", options: { min: 15, max: 120, step: 1, unit: "min" } }` | `typeof formData?.duration !== "number" \|\| !Number.isFinite(formData.duration) \|\| formData.duration <= 0 ? { duration: "Duration is required" } : {}` |
| 6 | 5 | `"weeks"` | `"WEEKS"` | `SliderStep` | `{ value: formData.weeks, handleChange: (e) => setFormData((prev) => ({ ...prev, weeks: parseInt(e.target.value, 10) })), label: "Program Weeks", options: { min: 2, max: 16, step: 1, unit: "weeks" } }` | `typeof formData?.weeks !== "number" \|\| !Number.isFinite(formData.weeks) \|\| formData.weeks <= 0 ? { weeks: "Weeks is required" } : {}` |
| 7 | 6 | `"exclusions"` | `"CONSTRAINTS/INJURIES (optional)"` | `InputStep` | `{ value: formData.exclusions, handleChange: (e) => setFormData((prev) => ({ ...prev, exclusions: e.target.value })), label: "Constraints", placeholder: "e.g. knee pain, back injury" }` | `() => ({})` |
| 8 | 7 | `"priorities"` | `"PRIORITIES/FOCUS (optional)"` | `InputStep` | `{ value: formData.priorities, handleChange: (e) => setFormData((prev) => ({ ...prev, priorities: e.target.value })), label: "Priorities", placeholder: "e.g. legs, back, chest" }` | `() => ({})` |

#### Helper Function Contracts
```js
export function getStepConfig(step) {
  const numericStep = Number.isInteger(step) ? step : 1;
  const clampedIndex = Math.min(
    Math.max(numericStep - 1, 0),
    ONBOARDING_STEPS.length - 1
  );
  return ONBOARDING_STEPS[clampedIndex];
}

export function validateStep(step, formData) {
  const stepConfig = getStepConfig(step);
  const errors = stepConfig.validate(formData);
  return errors && typeof errors === "object" ? errors : {};
}

export function advanceStep(step, formData, setStep, setErrors) {
  const stepErrors = validateStep(step, formData);
  const hasErrors = Object.values(stepErrors).some(Boolean);

  if (hasErrors) {
    setErrors(stepErrors);
    return false;
  }

  setErrors({});
  setStep((prevStep) => Math.min(TOTAL_STEPS, prevStep + 1));
  return true;
}
```

- **Key behavioral guarantees:**
  1. `getStepConfig(step)` maps `1..8` to indices `0..7`; any non-integer (`null`, `undefined`, `NaN`, string, float) defaults to Step 1 (`index 0`); integers `< 1` clamp to Step 1 (`index 0`); integers `> TOTAL_STEPS` clamp to Step 8 (`index 7`).
  2. `validateStep(step, formData)` is pure and never mutates `formData`.
  3. `advanceStep(step, formData, setStep, setErrors)`:
     - When invalid: calls `setErrors(stepErrors)` once, does NOT call `setStep`, and returns `false`.
     - When valid: calls `setErrors({})` strictly BEFORE `setStep((prevStep) => Math.min(TOTAL_STEPS, prevStep + 1))`, and returns `true`.

---

### 3.3 Updated `src/features/onboarding/ProfileSetupForm.jsx`

#### Component Hierarchy
```text
ProfileSetupForm (AuthContext + DataContext)
 ├─ Header: <Settings /> + <h1>Setup</h1> + "STEP {step}/{TOTAL_STEPS}"
 ├─ Sync Failed Banner (isSyncFailed): role="alert" .alert-error + "Retry Sync" button
 ├─ Sync Pending Banner (isSyncPending): role="status" aria-live="polite" + Loader2 + "Syncing your cloud data..."
 ├─ Error Banner (errorEntries.length > 0): role="alert" .alert-error + error messages
 ├─ Step Card:
 │   <div className="card">
 │     <h3 className="text-primary mb-4 text-xl font-bold border-b border-color pb-2 uppercase">
 │       {activeStep.title}
 │     </h3>
 │     {createElement(activeStep.component, { ...stepProps, key: activeStep.id })}
 │   </div>
 └─ Footer Buttons:
     ├─ Back <Button /> (disabled={step === 1 || isGenerating})
     └─ Next / INITIATE PLAN / Retry / Generating... <Button />
```

#### Changes in `ProfileSetupForm.jsx`
1. Remove imports of `./helpers/renderStep` and `./helpers/handleNextStep`.
2. Import `{ createElement, useRef, useState }` from `"react"` and `{ TOTAL_STEPS, getStepConfig, validateStep, advanceStep }` from `"./helpers/onboardingSteps"`.
3. Remove hardcoded `const totalSteps = 8;` and replace references with `TOTAL_STEPS`.
4. Compute active step config and props:
   ```js
   const activeStep = getStepConfig(step);
   const stepProps = activeStep.getProps(formData, setFormData);
   ```
5. Update `handleClickNext`:
   ```js
   const handleClickNext = () => {
     if (step === TOTAL_STEPS) {
       const stepErrors = validateStep(step, formData);
       if (Object.values(stepErrors).some(Boolean)) {
         setErrors(stepErrors);
         return;
       }
       handleGenerate();
     } else {
       advanceStep(step, formData, setStep, setErrors);
     }
   };
   ```
6. Render the active step card directly in JSX:
   ```jsx
   <div className="card">
     <h3 className="text-primary mb-4 text-xl font-bold border-b border-color pb-2 uppercase">
       {activeStep.title}
     </h3>
     {createElement(activeStep.component, {
       ...stepProps,
       key: activeStep.id,
     })}
   </div>
   ```
7. **Preserved state & invariants (DO NOT alter):**
   - `formData` initial state keeps `exclusions: ""` and `priorities: ""` (string defaults).
   - `handleGenerate` keeps `isGeneratingRef.current || isSyncPending || isSyncFailed` guard, clears errors before calling `generateInitialPlan(formData)` and `await onSavePlan(plan, formData)`, sets fallback error message `"Failed to generate plan. Please try again."` on failure, and resets `isGeneratingRef.current` + `isGenerating` in `finally`.
   - `handleBack` keeps `isGeneratingRef.current || isGenerating` guard, clears `setErrors({})`, and decrements `step` clamped to `1`.
   - Distinct async & sync-guarded UI states remain strictly separated:
     - **Sync Ready:** no sync banner, Step 8 submit enabled.
     - **Sync Pending (`isSyncPending`):** `role="status"` + `aria-live="polite"` + `"Syncing your cloud data..."` + spinner (`aria-hidden="true"`); Steps 1–7 navigable; Step 8 submit disabled; NO `role="alert"`.
     - **Sync Failed (`isSyncFailed`):** `role="alert"` + `.alert-error` + `syncError?.message || "Failed to sync your cloud data."` + `"Retry Sync"` calling `retrySync?.()`; Steps 1–7 navigable; Step 8 submit disabled; NEVER masked by `"Syncing..."` status.
     - **Generation Pending (`isGenerating`):** Submit disabled + `aria-busy="true"` + spinner (`aria-hidden="true"`) + `"Generating..."`; `"Back"` disabled; double-clicks blocked via `isGeneratingRef`.
     - **Generation Failed (`errors.error`):** `role="alert"` + `.alert-error`; Submit re-enabled as `"Retry"`; `"Back"` re-enabled (and clears error, restoring `"INITIATE PLAN"` on return to Step 8).

---

## 4. Styling Assessment

**Styler required: no**

### Justification
- All existing CSS classes in `AuthModal.jsx`, `AuthModeSwitch.jsx`, and `ProfileSetupForm.jsx` are preserved verbatim:
  - `src/css/utils.css`: `.text-primary`, `.flex`, `.flex-col`, `.items-center`, `.justify-between`, `.justify-center`, `.gap-2`, `.gap-3`, `.gap-4`, `.mt-2`, `.mt-4`, `.mb-4`, `.p-2`, `.p-3`, `.p-4`, `.w-full`, `.shrink-0`, `.text-xs`, `.text-base`, `.text-lg`, `.text-xl`, `.text-2xl`, `.font-bold`, `.uppercase`, `.letter-spacing-2`, `.border-b`, `.text-muted`, `.text-error`.
  - `src/css/index.css`: `.card`, `.alert-error`, `.button`, `.btn-primary`, `.btn-secondary`, `.btn-toggle`, `.btn-selected`, `.animate-spin`, `.input`, `.input-bordered`, `.slider`.
- Zero new CSS classes, zero `:root` token edits, zero inline `style={{ ... }}` attributes, zero hardcoded hex colors, and zero CSS imports in components.
- `src/css/index.css`, `src/css/utils.css`, and `src/css/animations.css` remain untouched.

### Accessibility & Interaction Contract
1. `AuthModeSwitch` renders native `<button type="button">` elements (via `Button`) with explicit accessible labels (`"CREATE ACCOUNT"`, `"FORGOT PASS?"`, `"ALREADY HAVE AN ACCOUNT?"`, `"BACK TO LOGIN"`).
2. `ProfileSetupForm` preserves:
   - Zero empty `role="alert"` nodes on clean mount or after valid step progression / Back navigation.
   - `role="status"` + `aria-live="polite"` for pending cloud sync vs. `role="alert"` + `"Retry Sync"` for failed cloud sync.
   - `aria-busy={isGenerating}` and `aria-hidden="true"` on decorative `<Loader2>` spinners during Step 8 plan generation.
   - `<h3>` step card headings matching the active step's `title` and labeled inputs (`<TextInput id={label} label={label} ... />`) on Steps 7 and 8.

---

## 5. Test Strategy & Acceptance Criteria (`AC-*`)

Per `.memory/knowledge/testing.md`, component tests query by role/label/text (never by class name or `data-testid`), provide real `AuthContext.Provider` / `DataContext.Provider` wrappers, and cover failure/edge paths in addition to happy paths.

### Falsifiable Acceptance Criteria

- **AC-1 (`AuthModeSwitch` component contract — `src/features/auth/AuthModeSwitch.test.jsx`):**
  1. `mode="login"` renders exactly 2 buttons (`type="button"`): `"CREATE ACCOUNT"` (calls `onModeChange("signup")`) and `"FORGOT PASS?"` (calls `onModeChange("reset")`).
  2. `mode="signup"` renders exactly 1 button (`type="button"`): `"ALREADY HAVE AN ACCOUNT?"` (calls `onModeChange("login")`).
  3. `mode="reset"` renders exactly 1 button (`type="button"`): `"BACK TO LOGIN"` (calls `onModeChange("login")`).
  4. Unrecognized/empty/nullish modes (`"unknown"`, `""`, `null`, `undefined`) render `null` (0 buttons).

- **AC-2 (`AuthModal` integration with `AuthModeSwitch` — `src/features/auth/AuthModal.test.jsx`):**
  1. Mounts in `"login"` mode with `"AUTHENTICATE"` submit button, EMAIL + PASSWORD inputs, and `"CREATE ACCOUNT"` + `"FORGOT PASS?"` switch buttons.
  2. Clicking `"CREATE ACCOUNT"` transitions to `"signup"` mode (`"REGISTER IDENTITY"`, PASSWORD visible, `"ALREADY HAVE AN ACCOUNT?"`), and clicking `"ALREADY HAVE AN ACCOUNT?"` returns to `"login"`.
  3. Clicking `"FORGOT PASS?"` transitions to `"reset"` mode (`"SEND RESET LINK"`, PASSWORD hidden, `"BACK TO LOGIN"`), and clicking `"BACK TO LOGIN"` returns to `"login"` with PASSWORD visible again.

- **AC-3 (Declarative `ONBOARDING_STEPS` config structure & `getStepConfig` — `src/features/onboarding/helpers/onboardingSteps.test.js`):**
  1. `ONBOARDING_STEPS` is frozen (`Object.isFrozen`), has length `8`, and `TOTAL_STEPS === 8`.
  2. Every step entry is frozen and has the exact `{ id, title, component, getProps, validate }` shape with unique `id`s, exact 8 titles (`"TARGET OBJECTIVE"`, `"EXPERIENCE"`, `"SCHEDULE"`, `"EQUIPMENT"`, `"DURATION"`, `"WEEKS"`, `"CONSTRAINTS/INJURIES (optional)"`, `"PRIORITIES/FOCUS (optional)"`), and exact static component references (`DisplayStep` for Steps 1–4, `SliderStep` for Steps 5–6, `InputStep` for Steps 7–8).
  3. `getStepConfig(step)` maps `1..8` to the corresponding step entry, clamps `< 1` and non-integers (`0`, `-3`, `NaN`, `null`, `undefined`, `"2"`) to Step 1, and clamps `> 8` (`9`, `99`) to Step 8.
  4. `getProps(formData, setFormData)` for every step returns valid props and working update handlers (`goal`, `level`, `selectedDays` add/remove via `toggleDay`, `equipment`, integer-parsed `duration`, integer-parsed `weeks`, `exclusions`, `priorities`) without mutating `formData`.

- **AC-4 (Merged step validation & progression — `src/features/onboarding/helpers/onboardingSteps.test.js`):**
  1. `validateStep(step, formData)` rejects all invalid cases for Steps 1–6 with exact error objects:
     - Step 1 (`goal`: `""`, `null`) -> `{ goal: "Goal is required" }`
     - Step 2 (`level`: `""`) -> `{ level: "Level is required" }`
     - Step 3 (`selectedDays`: `[]`, `null`, `undefined`, `"Monday"`) -> `{ selectedDays: "At least one day is required" }`
     - Step 4 (`equipment`: `""`) -> `{ equipment: "Equipment is required" }`
     - Step 5 (`duration`: `0`, `-15`, `null`, `NaN`, `Infinity`) -> `{ duration: "Duration is required" }`
     - Step 6 (`weeks`: `0`, `-2`, `undefined`, `NaN`) -> `{ weeks: "Weeks is required" }`
  2. `validateStep(step, formData)` returns `{}` for valid Steps 1–8 (including Step 7 with `exclusions: ""` and Step 8 with `priorities: ""`).
  3. `advanceStep(step, formData, setStep, setErrors)`:
     - On invalid Steps 1–6: returns `false`, calls `setErrors(expectedError)` once, and NEVER calls `setStep`.
     - On valid Steps 1–7 (including Step 7 with `exclusions: ""`): returns `true`, calls `setErrors({})` strictly BEFORE `setStep(updater)`, and `updater` increments `prevStep` clamped to `TOTAL_STEPS` (`updater(step) === Math.min(8, step + 1)` and `updater(8) === 8`).

- **AC-5 (`ProfileSetupForm` declarative step rendering & Phase 3 Group 4 regression invariants — `src/features/onboarding/ProfileSetupForm.test.jsx`):**
  1. Stepping from Step 1 through Step 8 displays all 8 exact step titles (`TARGET OBJECTIVE` through `PRIORITIES/FOCUS (optional)`) with `STEP 1/8` through `STEP 8/8`, and user interactions on Steps 1–8 update the submitted `formData`.
  2. All existing Phase 3 Group 4 tests pass unchanged: clean mount with zero `role="alert"`, Step 3 validation failure -> fix -> Next clears alert and advances, Back clears validation/generation errors, untouched `exclusions`/`priorities` default to `""` (strings, not arrays), Step 8 `Generating...` + `aria-busy` + Back disabled + double-submit blocked, Step 8 error + `Retry` recovery, and distinct cloud-sync pending (`role="status"`) vs. failed (`role="alert"` + `"Retry Sync"`, never masked as syncing).

- **AC-6 (Obsolete files removed & clean gates):**
  1. `src/utils/handleModeChange.jsx`, `src/features/onboarding/helpers/renderStep.jsx`, `src/features/onboarding/helpers/handleNextStep.js`, and `src/features/onboarding/helpers/handleNextStep.test.js` are deleted.
  2. Zero code references to `handleModeChange`, `renderStep`, or `handleNextStep` remain in `src/`.
  3. `npx eslint src api` exits `0` (0 errors, 0 warnings).
  4. `npm test` exits `0`.
  5. `npm run build` exits `0`.

---

## 6. Static & Regression Verification Checklist

- [ ] `src/utils/handleModeChange.jsx` deleted; `grep -rn "handleModeChange" src/` returns 0 matches.
- [ ] `src/features/onboarding/helpers/renderStep.jsx` deleted; `grep -rn "renderStep" src/` returns 0 matches.
- [ ] `src/features/onboarding/helpers/handleNextStep.js` and `src/features/onboarding/helpers/handleNextStep.test.js` deleted; `grep -rn "handleNextStep" src/` returns 0 matches.
- [ ] Zero CSS files modified (`src/css/*` untouched).
- [ ] Zero persisted Firestore or `localStorage` data shapes changed.
- [ ] `npx eslint src api` exits `0` with 0 errors and 0 warnings.
- [ ] `npm test` exits `0` with all new and existing suites passing (all frozen test hashes `HOLD`).
- [ ] `npm run build` exits `0`.
