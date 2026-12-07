# Spec: Phase 4 Group 3 — Onboarding Folder Cleanup & Onboarding/Auth TypeScript Migration

**Run ID:** `phase4-group3-onboarding-auth-2026-12-04`  
**Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 4 (Group 3 of 4)  
**Scope Boundary:** Move onboarding-only step components (`DisplayStep`, `InputStep`, `SliderStep`, `Slider`) out of `src/components/ui/` into `src/features/onboarding/components/` as `.tsx`; convert all remaining production files in `src/features/onboarding/` and `src/features/auth/` to `.ts`/`.tsx`; adopt shared `SyncStatusBanner` and `getErrorMessage` where duplicated; migrate and trim colocated tests to `.test.ts`/`.test.tsx`. Leave `src/features/dashboard/Schedule.jsx`, remaining `src/components/ui/*` primitives (`Button`, `Modal`, `TextInput`, `Toast`, `ToastProvider`), `src/components/layout/*`, `src/hooks/*`, `src/views.js`, `src/App.jsx`, and `src/main.jsx` untouched for Phase 4 Group 4.  
**Data Shape Impact:** None. All persisted Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) and `localStorage` (`fitgen:active:v1`) schemas remain 100% unchanged.  
**Stage 6 (`styler`) Requirement:** **N/A — no CSS changes are required.** All components use existing semantic classes and `:root` design tokens from `src/css/index.css` and `src/css/utils.css`.

---

## 1. File Inventory (Create, Edit, Delete)

### 1.1 Production Files to Create (11 files, Stage 5 — `implementer`)

| New Path | Replaces | Role / Target LOC |
| --- | --- | --- |
| `src/features/onboarding/components/Slider.tsx` | `src/components/ui/Slider.jsx` | Onboarding range slider primitive (~25 LOC) |
| `src/features/onboarding/components/SliderStep.tsx` | `src/components/ui/SliderStep.jsx` | Labeled slider step with live unit readout (~35 LOC) |
| `src/features/onboarding/components/DisplayStep.tsx` | `src/components/ui/DisplayStep.jsx` | Single/multi-select toggle button step (~40 LOC) |
| `src/features/onboarding/components/InputStep.tsx` | `src/components/ui/InputStep.jsx` | Optional text input step with `"No <label>"` shortcut (~35 LOC) |
| `src/features/onboarding/helpers/toggleDay.ts` | `src/features/onboarding/helpers/toggleDay.js` | Pure weekday toggle helper (~15 LOC) |
| `src/features/onboarding/helpers/onboardingSteps.ts` | `src/features/onboarding/helpers/onboardingSteps.js` | Declarative 8-step config, validation, and advancement (~200 LOC) |
| `src/features/onboarding/WelcomeScreen.tsx` | `src/features/onboarding/WelcomeScreen.jsx` | Unauthenticated welcome screen (~30 LOC) |
| `src/features/onboarding/ProfileSetupForm.tsx` | `src/features/onboarding/ProfileSetupForm.jsx` | Multi-step profile setup wizard adopting `SyncStatusBanner` & `getErrorMessage` (~160 LOC) |
| `src/features/auth/AuthModeSwitch.tsx` | `src/features/auth/AuthModeSwitch.jsx` | Mode-switching buttons for `login` / `signup` / `reset` (~55 LOC) |
| `src/features/auth/AuthModal.tsx` | `src/features/auth/AuthModal.jsx` | Auth form with distinct pending vs error UI, double-submit guard, and `getErrorMessage` (~150 LOC) |
| `src/features/auth/DeleteAccountModal.tsx` | `src/features/auth/DeleteAccountModal.jsx` | Account deletion confirmation modal adopting `getErrorMessage` (~140 LOC) |

### 1.2 Existing Callers Audit (No Production Edits Needed)

Verified all existing callers across `src/` use extensionless imports and resolve seamlessly to the new `.tsx` files:
- `src/views.js` imports `./features/onboarding/WelcomeScreen` and `./features/onboarding/ProfileSetupForm` (extensionless).
- `src/App.jsx` imports `./features/auth/AuthModal` (extensionless).
- `src/features/profile/ProfileScreen.tsx` imports `../auth/DeleteAccountModal` (extensionless).
- `src/App.test.jsx` and `src/views.test.js` mock/import `./features/onboarding/WelcomeScreen`, `./features/onboarding/ProfileSetupForm`, and `./features/auth/AuthModal` (extensionless).
- `DisplayStep`, `InputStep`, `SliderStep`, and `Slider` were imported exclusively by `onboardingSteps.js` (and `SliderStep.jsx`) plus `onboardingSteps.test.js` — zero other callers exist in `src/`.
- After Group 3, `src/components/ui/` holds only domain-agnostic primitives (`Button.jsx`, `Modal.jsx`, `TextInput.jsx`, `Toast.jsx`, `ToastProvider.jsx`, `SyncStatusBanner.tsx`).

### 1.3 Test Files to Create (7 files, Stage 3 — `tester`)

| New Test Path | Replaces | Scope & Soft Budget |
| --- | --- | --- |
| `src/features/onboarding/components/OnboardingStepComponents.test.tsx` | *(new)* | Focused jsdom tests for moved `DisplayStep`, `InputStep`, `SliderStep`, `Slider` (~95 LOC) |
| `src/features/onboarding/helpers/onboardingSteps.test.ts` | `src/features/onboarding/helpers/onboardingSteps.test.js` | Updated `../components/*` imports, `toggleDay`, frozen metadata, clamping, `it.each` validation (~230 LOC, trimmed from 351 LOC) |
| `src/features/onboarding/WelcomeScreen.test.tsx` | `src/features/onboarding/WelcomeScreen.test.jsx` | Typed `AuthContextValue`, stale dead mocks removed (~45 LOC) |
| `src/features/onboarding/ProfileSetupForm.test.tsx` | `src/features/onboarding/ProfileSetupForm.test.jsx` | Trimmed, typed `AuthContextValue`/`DataContextValue` suite covering validation, string defaults, async generation/retry, `SyncStatusBanner` states, full Steps 1–8 submission (~270 LOC, trimmed from 524 LOC) |
| `src/features/auth/AuthModeSwitch.test.tsx` | `src/features/auth/AuthModeSwitch.test.jsx` | Typed mode switch + `disabled` + invalid runtime fallback (~80 LOC) |
| `src/features/auth/AuthModal.test.tsx` | `src/features/auth/AuthModal.test.jsx` | Static `ToastProvider` import, mode transitions, validation, distinct pending vs error states, signup toast, password toggle (~220 LOC) |
| `src/features/auth/DeleteAccountModal.test.tsx` | `src/features/auth/DeleteAccountModal.test.jsx` | Static `DeleteAccountModal` import (removes hardcoded `.jsx` path), dialog/password toggle, pending guard, error/fallback & retry, reset on reopen (~195 LOC) |

### 1.4 Legacy Files to Delete (ADR-001 — Handled by Human / Primary Agent)

Per ADR-001 (`.memory/projects/decisions/001-file-deletions-handled-by-human.md`), deletions are split cleanly by stage and reported in `HANDOFF`:

- **Stage 3 (`tester` — Red) legacy test deletions (6 files):**
  1. `src/features/onboarding/ProfileSetupForm.test.jsx`
  2. `src/features/onboarding/helpers/onboardingSteps.test.js`
  3. `src/features/onboarding/WelcomeScreen.test.jsx`
  4. `src/features/auth/AuthModal.test.jsx`
  5. `src/features/auth/AuthModeSwitch.test.jsx`
  6. `src/features/auth/DeleteAccountModal.test.jsx`
- **Stage 5 (`implementer`) legacy production deletions (11 files):**
  1. `src/components/ui/DisplayStep.jsx`
  2. `src/components/ui/InputStep.jsx`
  3. `src/components/ui/SliderStep.jsx`
  4. `src/components/ui/Slider.jsx`
  5. `src/features/onboarding/helpers/toggleDay.js`
  6. `src/features/onboarding/helpers/onboardingSteps.js`
  7. `src/features/onboarding/WelcomeScreen.jsx`
  8. `src/features/onboarding/ProfileSetupForm.jsx`
  9. `src/features/auth/AuthModal.jsx`
  10. `src/features/auth/AuthModeSwitch.jsx`
  11. `src/features/auth/DeleteAccountModal.jsx`

---

## 2. Component Hierarchy & Runtime Render Trees

### 2.1 Onboarding Flow

```text
WelcomeScreen (reads setShowAuth from AuthContext)
└── Activity icon + FitGen.AI title + tagline + "Initialize Account" Button

ProfileSetupForm (reads user from AuthContext; handleSavePlan, status, error, retrySync from DataContext)
├── Header: Settings icon + "Setup" heading + "STEP X/8"
├── SyncStatusBanner (shared src/components/ui/SyncStatusBanner.tsx; renders alert or status)
├── Inline validation / generation error alert (role="alert", only when errorEntries.length > 0)
├── Step Card (.card)
│   ├── Step heading (<h3> activeStep.title)
│   └── Active step component (selected from ONBOARDING_STEPS via activeStep.id):
│       ├── DisplayStep (steps 1–4: goal, level, selectedDays, equipment)
│       ├── SliderStep -> Slider (steps 5–6: duration, weeks)
│       └── InputStep (steps 7–8: exclusions, priorities)
└── Footer navigation (.flex.gap-4.mt-4)
    ├── "Back" Button (btn-secondary; disabled on step 1 or while isGenerating)
    └── "Next" / "INITIATE PLAN" / "Retry" / "Generating..." Button (btn-primary)
```

### 2.2 Auth Flow

```text
AuthModal (props: { onClose }; uses useToastContext + useAuth)
├── Pending status banner (role="status" aria-live="polite", only when isSubmitting)
├── Error alert banner (role="alert", only when !isSubmitting && errorMessage)
├── Form fields
│   ├── EMAIL TextInput
│   └── PASSWORD TextInput + show/hide toggle Button (hidden when mode === "reset")
├── AuthModeSwitch (mode, onModeChange, disabled={isSubmitting})
└── Submit Button ("AUTHENTICATE" | "REGISTER IDENTITY" | "SEND RESET LINK"; disabled & aria-busy while isSubmitting)

DeleteAccountModal (props: { isOpen, onClose, onConfirmDelete })
└── Modal (title="Delete Account?")
    ├── Destructive warning copy
    ├── Confirm Password TextInput + show/hide toggle Button
    ├── Inline deleteError alert (role="alert", only when deleteError is set)
    └── "Cancel" (btn-muted) + "Confirm Delete" / "Retry" / "Deleting..." (btn-danger) Buttons
```

---

## 3. Module Contracts, Props & State Management

All TypeScript definitions follow the **Simplicity Guardrails** (plain `interface` and `type` aliases, no deep generics, no `React.` namespace, no extra state libraries, plain `useState` for independent form fields/toggles).

### 3.1 Shared Event Type for Onboarding Steps

Define and export a lightweight input change event type in `src/features/onboarding/components/Slider.tsx` (or re-export from `onboardingSteps.ts`) so both real React `ChangeEvent<HTMLInputElement>` events and synthetic `{ target: { value: "None" } }` updates typecheck cleanly without unsafe casts:

```ts
export interface InputValueChangeEvent {
  target: {
    value: string;
  };
}
```

### 3.2 `src/features/onboarding/components/Slider.tsx` (~25 LOC)

```ts
export interface InputValueChangeEvent {
  target: {
    value: string;
  };
}

export interface SliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  handleChange: (event: InputValueChangeEvent) => void;
  id?: string;
  ariaLabel?: string;
}

export default function Slider(props: SliderProps): ReactElement;
```

- Renders `<input type="range" id={id} min={min} max={max} step={step} value={value} onChange={handleChange} aria-label={ariaLabel} className="slider" />`.

### 3.3 `src/features/onboarding/components/SliderStep.tsx` (~35 LOC)

```ts
import type { InputValueChangeEvent } from "./Slider";

export interface SliderStepOptions {
  min: number;
  max: number;
  step: number;
  unit: string;
}

export interface SliderStepProps {
  value: number;
  handleChange: (event: InputValueChangeEvent) => void;
  label: string;
  options: SliderStepOptions;
}

export default function SliderStep(props: SliderStepProps): ReactElement;
```

- Generates a stable `sliderId = useId()`.
- Renders `<label htmlFor={sliderId} className="text-lg font-bold text-muted">{label}</label>` alongside `<span className="text-lg font-bold text-primary">{value} {options.unit}</span>` inside `<div className="flex justify-between">`.
- Passes `id={sliderId}`, `min={options.min}`, `max={options.max}`, `step={options.step}`, `value={value}`, and `handleChange={handleChange}` to `<Slider />`, giving the range slider an accessible name matching `label`.

### 3.4 `src/features/onboarding/components/DisplayStep.tsx` (~40 LOC)

```ts
import type { ProfileFormData } from "../../../types";

export type DisplayStepField = "goal" | "level" | "selectedDays" | "equipment";

export interface DisplayStepProps {
  handleClick: (option: string) => void;
  formData: ProfileFormData;
  list: readonly string[];
  item: DisplayStepField;
}

export default function DisplayStep(props: DisplayStepProps): ReactElement;
```

- Imports `Button` from `"../../../components/ui/Button"`.
- Helper `isOptionSelected(fieldValue: string | readonly string[] | undefined, option: string): boolean`: uses `Array.isArray(fieldValue) ? fieldValue.includes(option) : fieldValue === option` (cleanly narrows the union without casts).
- Renders `<div className="flex flex-col items-center justify-center gap-4">` with one `<div key={option} className="flex items-center w-full">` per option containing:
  - `<Button type="button" onClick={() => handleClick(option)} aria-pressed={selected} className={`button btn-toggle p-4 ${selected ? "btn-selected" : ""}`} text={option.toUpperCase()} />`.

### 3.5 `src/features/onboarding/components/InputStep.tsx` (~35 LOC)

```ts
import type { InputValueChangeEvent } from "./Slider";

export interface InputStepProps {
  value: string;
  handleChange: (event: InputValueChangeEvent) => void;
  label: string;
  placeholder: string;
}

export default function InputStep(props: InputStepProps): ReactElement;
```

- Imports `TextInput` from `"../../../components/ui/TextInput"` and `Button` from `"../../../components/ui/Button"`.
- Renders `<TextInput id={label} label={label} value={value} onChange={handleChange} placeholder={placeholder} className="mb-4 w-full input" />`.
- Renders `<Button type="button" onClick={() => handleChange({ target: { value: "None" } })} className="text-xl font-bold w-full p-4 text-primary" text={`No ${label}`} />`.

### 3.6 `src/features/onboarding/helpers/toggleDay.ts` (~15 LOC)

```ts
import type { Dispatch, SetStateAction } from "react";
import type { ProfileFormData, Weekday } from "../../../types";

const toggleDay = (
  day: Weekday,
  setFormData: Dispatch<SetStateAction<ProfileFormData>>,
  formData: ProfileFormData
): void => { ... };

export default toggleDay;
```

- Returns a new `formData` object via `setFormData({ ...formData, selectedDays: updatedDays })` without mutating `formData` or `formData.selectedDays`.

### 3.7 `src/features/onboarding/helpers/onboardingSteps.ts` (~200 LOC)

- Imports `DisplayStep`, `SliderStep`, and `InputStep` from `"../components/*"` and `toggleDay` from `"./toggleDay"`.
- Exports:

```ts
import type { ComponentType, Dispatch, SetStateAction } from "react";
import type { ProfileFormData } from "../../../types";
import type { DisplayStepField, DisplayStepProps } from "../components/DisplayStep";
import type { SliderStepProps } from "../components/SliderStep";
import type { InputStepProps } from "../components/InputStep";

export type OnboardingStepId =
  | DisplayStepField
  | "duration"
  | "weeks"
  | "exclusions"
  | "priorities";

export type OnboardingStepErrors = Partial<
  Record<OnboardingStepId | "error", string>
>;

export interface DisplayOnboardingStepConfig {
  id: DisplayStepField;
  title: string;
  component: ComponentType<DisplayStepProps>;
  getProps: (
    formData: ProfileFormData,
    setFormData: Dispatch<SetStateAction<ProfileFormData>>
  ) => DisplayStepProps;
  validate: (formData: Partial<ProfileFormData> | null | undefined) => OnboardingStepErrors;
}

export interface SliderOnboardingStepConfig {
  id: "duration" | "weeks";
  title: string;
  component: ComponentType<SliderStepProps>;
  getProps: (
    formData: ProfileFormData,
    setFormData: Dispatch<SetStateAction<ProfileFormData>>
  ) => SliderStepProps;
  validate: (formData: Partial<ProfileFormData> | null | undefined) => OnboardingStepErrors;
}

export interface InputOnboardingStepConfig {
  id: "exclusions" | "priorities";
  title: string;
  component: ComponentType<InputStepProps>;
  getProps: (
    formData: ProfileFormData,
    setFormData: Dispatch<SetStateAction<ProfileFormData>>
  ) => InputStepProps;
  validate: (formData: Partial<ProfileFormData> | null | undefined) => OnboardingStepErrors;
}

export type OnboardingStepConfig =
  | DisplayOnboardingStepConfig
  | SliderOnboardingStepConfig
  | InputOnboardingStepConfig;

export const INITIAL_PROFILE_FORM_DATA: Readonly<ProfileFormData>;
export const ONBOARDING_STEPS: readonly OnboardingStepConfig[];
export const TOTAL_STEPS: number; // 8

export function getStepConfig(step: number): OnboardingStepConfig;
export function validateStep(
  step: number,
  formData: Partial<ProfileFormData> | null | undefined
): OnboardingStepErrors;
export function advanceStep(
  step: number,
  formData: Partial<ProfileFormData> | null | undefined,
  setStep: Dispatch<SetStateAction<number>>,
  setErrors: Dispatch<SetStateAction<OnboardingStepErrors>>
): boolean;
```

- Preserves exact frozen `ONBOARDING_STEPS` array and frozen step objects with exact 5 keys (`id`, `title`, `component`, `getProps`, `validate`), exact 8 step titles, exact option lists, slider ranges, placeholders, and validation error strings.
- `getStepConfig` clamps non-integer or `< 1` values to index `0` and `> TOTAL_STEPS` to index `TOTAL_STEPS - 1`.
- `advanceStep` clears errors (`setErrors({})`) strictly before advancing `setStep((prev) => Math.min(TOTAL_STEPS, prev + 1))`.

### 3.8 `src/features/onboarding/WelcomeScreen.tsx` (~30 LOC)

```ts
export default function WelcomeScreen(): ReactElement;
```

- Reads `setShowAuth` from `useAuthContext()`.
- Renders exact layout, `<Activity size={80} className="text-primary mb-6 logo-icon" aria-hidden="true" />`, heading `FitGen.AI`, tagline, and single `<Button type="button" text="Initialize Account" onClick={() => setShowAuth(true)} className="button btn-primary w-full font-bold text-lg uppercase p-4 letter-spacing-2" />`.

### 3.9 `src/features/onboarding/ProfileSetupForm.tsx` (~160 LOC)

```ts
export default function ProfileSetupForm(): ReactElement;
```

- **State (plain `useState` + double-submit `useRef`):**
  - `step: number` (initial `1`)
  - `formData: ProfileFormData` (cloned from `INITIAL_PROFILE_FORM_DATA`, with `selectedDays: [...INITIAL_PROFILE_FORM_DATA.selectedDays]` so initial state is never shared across mounts)
  - `isGenerating: boolean` (initial `false`)
  - `errors: OnboardingStepErrors` (initial `{}`)
  - `isGeneratingRef = useRef<boolean>(false)`
- **Shared utilities & components adopted:**
  - Replaces inline sync-failed / sync-pending JSX with `<SyncStatusBanner isSyncPending={isSyncPending} isSyncFailed={isSyncFailed} error={error} onRetrySync={retrySync} />` from `"../../components/ui/SyncStatusBanner"`.
  - Replaces `error?.message || "..."` in `handleGenerate` `catch` with `getErrorMessage(err, "Failed to generate plan. Please try again.")` from `"../../utils/getErrorMessage"`.
- **Typed step rendering:** Uses a small helper `renderActiveStep(activeStep, formData, setFormData)` switching on `activeStep.id` and rendering `<StepComponent key={activeStep.id} {...activeStep.getProps(formData, setFormData)} />` so TypeScript checks every step's component/props pair strictly with zero `any` or `createElement` casts.
- **Buttons:** Both `Back` and `Next`/`INITIATE PLAN`/`Retry`/`Generating...` buttons explicitly pass `type="button"`.
- **Sync guard & pending behavior (unchanged contract):**
  - Steps 1–7 remain navigable during `isSyncPending` or `isSyncFailed`.
  - Step 8 submit is disabled (`disabled={isGenerating || (step === TOTAL_STEPS && (isSyncPending || isSyncFailed))}`) and guarded inside `handleGenerate`.
  - While `isGenerating`: `Back` and submit are disabled, submit shows `<Loader2 className="animate-spin" size={16} aria-hidden="true" /> Generating...` with `aria-busy={isGenerating}`, double-submit is ignored.
  - On failure: renders `role="alert"` with extracted error message, switches Step 8 button label to `"Retry"`, clears stale errors immediately on retry or `Back`.

### 3.10 `src/features/auth/AuthModeSwitch.tsx` (~55 LOC)

```ts
export type AuthMode = "login" | "signup" | "reset";

export interface AuthModeSwitchProps {
  mode: AuthMode;
  onModeChange: (nextMode: AuthMode) => void;
  disabled?: boolean;
}

export default function AuthModeSwitch(
  props: AuthModeSwitchProps
): ReactElement | null;
```

- Preserves exact mode-switch buttons (`type="button"`, `className="text-primary"`, `disabled={disabled}`):
  - `"login"`: `"CREATE ACCOUNT"` -> `onModeChange("signup")`, `"FORGOT PASS?"` -> `onModeChange("reset")`
  - `"signup"`: `"ALREADY HAVE AN ACCOUNT?"` -> `onModeChange("login")`
  - `"reset"`: `"BACK TO LOGIN"` -> `onModeChange("login")`
  - Any unrecognized runtime mode: returns `null`.

### 3.11 `src/features/auth/AuthModal.tsx` (~150 LOC)

```ts
export interface AuthModalProps {
  onClose: () => void;
}

export default function AuthModal(props: AuthModalProps): ReactElement;
```

- **State (plain `useState` + double-submit `useRef`):**
  - `mode: AuthMode` (initial `"login"`)
  - `email: string` (initial `""`)
  - `password: string` (initial `""`)
  - `showPassword: boolean` (initial `false`)
  - `isSubmitting: boolean` (initial `false`)
  - `errorMessage: string | null` (initial `null`)
  - `isSubmittingRef = useRef<boolean>(false)`
- **Mode switching (`handleModeChange`):** Ignores changes while `isSubmittingRef.current` is true; otherwise updates `mode` and clears `errorMessage` to `null`.
- **Distinct Pending vs. Error UI (never masked):**
  - **Pending (`isSubmitting === true`):** Renders `<div role="status" aria-live="polite" className="card p-3 text-muted text-lg font-bold text-center">{pendingText}</div>` where `pendingText` is `"AUTHENTICATING..."` (`login`), `"REGISTERING..."` (`signup`), or `"SENDING RESET LINK..."` (`reset`). Disables inputs, password toggle, `AuthModeSwitch`, and submit button (`disabled={isSubmitting}`, `aria-busy={isSubmitting}`).
  - **Error (`!isSubmitting && errorMessage`):** Renders `<div role="alert" className="alert-error text-lg font-bold text-center">{errorMessage}</div>`. Submit button stays enabled so the user can fix inputs or retry immediately.
- **Validation & Submit (`handleSubmit`):**
  - Guards `if (isSubmittingRef.current) return;`.
  - `"reset"`: if `!email`, sets `errorMessage` to `"EMAIL REQUIRED"` and returns. Otherwise sets `isSubmitting`, awaits `handleResetPassword(email)`, calls `onClose()`, or catches with `getErrorMessage(err, "Failed to reset password. Please try again.")`.
  - `"login"` / `"signup"`: if `!email || !password`, sets `errorMessage` to `"CREDENTIALS REQUIRED"` and returns. Otherwise sets `isSubmitting`, clears `errorMessage`, awaits `handleLogin` / `handleSignUp`, or catches with `getErrorMessage(err, fallback)` (`"Failed to login. Try again or create an account."` / `"Failed to Sign up. Try again."`).
  - Always clears `isSubmittingRef.current = false` and `setIsSubmitting(false)` in `finally`.
- **Submit Button:** Explicit `type="button"`, `disabled={isSubmitting}`, `aria-busy={isSubmitting}`, exact labels `"AUTHENTICATE"` / `"REGISTER IDENTITY"` / `"SEND RESET LINK"`.

### 3.12 `src/features/auth/DeleteAccountModal.tsx` (~140 LOC)

```ts
import type { ModalBaseProps } from "../../types";

export interface DeleteAccountModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  onConfirmDelete: (password: string) => Promise<unknown> | void;
}

export default function DeleteAccountModal(
  props: DeleteAccountModalProps
): ReactElement;
```

- Preserves all existing state (`password`, `showPassword`, `isDeleting`, `deleteError`, `isDeletingRef`), close guard during deletion, state reset on close/success, `aria-invalid={Boolean(deleteError)}`, `aria-busy={isDeleting}`, and button labels (`"Confirm Delete"` / `"Retry"` / `"Deleting..."`).
- Replaces `error?.message || "..."` with `getErrorMessage(error, "Failed to delete account. Please try again.")` from `"../../utils/getErrorMessage"`.

---

## 4. Design System & Styling Conformance

- **Global CSS only:** Zero CSS imports inside components; zero `style={{ ... }}` inline styles; zero hardcoded hex/rgb colors.
- **Stage 6 (`styler`) N/A:** Every class used already exists in `src/css/index.css` or `src/css/utils.css`:
  - Structural/semantic: `.card`, `.alert-error`, `.button`, `.btn-primary`, `.btn-secondary`, `.btn-muted`, `.btn-danger`, `.btn-toggle`, `.btn-selected`, `.btn-show-password`, `.input`, `.input-bordered`, `.slider`, `.logo-icon`, `.animate-spin`.
  - Utilities: `.flex`, `.flex-col`, `.items-center`, `.justify-center`, `.justify-between`, `.gap-2`, `.gap-3`, `.gap-4`, `.w-full`, `.h-full`, `.max-w-xs`, `.relative`, `.shrink-0`, `.p-2`, `.p-3`, `.p-4`, `.p-6`, `.mt-2`, `.mt-4`, `.mb-2`, `.mb-4`, `.mb-6`, `.border-b`, `.text-center`, `.text-xs`, `.text-base`, `.text-lg`, `.text-xl`, `.text-2xl`, `.text-4xl`, `.font-bold`, `.uppercase`, `.letter-spacing-2`, `.text-primary`, `.text-muted`, `.text-error`, `.opacity-50`.
- **AuthModal banner cleanup:** Replaces non-existent `bg-card border` classes with existing `.alert-error` (error state) and `.card p-3` (pending status state) from `src/css/index.css`.

---

## 5. Accessibility & Interaction Acceptance Criteria

| ID | Criterion |
| --- | --- |
| **AC-1** | **Onboarding step component relocation:** `DisplayStep`, `InputStep`, `SliderStep`, and `Slider` live in `src/features/onboarding/components/*.tsx`, are removed from `src/components/ui/`, and are wired into `src/features/onboarding/helpers/onboardingSteps.ts` with zero broken imports across `src/`. |
| **AC-2** | **Moved step components behavior & a11y:** `DisplayStep` renders uppercased `type="button"` toggle options with `btn-selected` and `aria-pressed` accurately reflecting both single-select (`goal`, `level`, `equipment`) and multi-select (`selectedDays`) state; `InputStep` associates `<TextInput>` with its label and sets `"None"` via `"No <label>"`; `SliderStep` associates `<label htmlFor>` with `Slider`'s `<input type="range">` so sliders are queryable by accessible name (`Workout Duration`, `Program Weeks`) and display `{value} {unit}`. |
| **AC-3** | **`onboardingSteps.ts` & `toggleDay.ts` contract parity:** `ONBOARDING_STEPS` remains a frozen 8-step array (`TOTAL_STEPS === 8`) with frozen entries and exact 5 keys (`id`, `title`, `component`, `getProps`, `validate`), exact titles, `getStepConfig` clamping, `validateStep` error objects, non-mutating `getProps` / `toggleDay`, and `advanceStep` clearing errors before incrementing step. |
| **AC-4** | **`WelcomeScreen.tsx`:** Renders single `"Initialize Account"` button (`type="button"`) that calls `setShowAuth(true)` from `AuthContext`; decorative `<Activity>` icon has `aria-hidden="true"`. |
| **AC-5** | **`ProfileSetupForm.tsx` validation & defaults:** Mounts at `STEP 1/8` with no `role="alert"`; Step 3 empty `selectedDays` shows `role="alert"` (`"At least one day is required"`) which clears on fix or `Back`; Steps 7 & 8 default to `""`, support `"No Constraints"`/`"No Priorities"` (`"None"`) and custom text, and submit string values (never arrays) alongside all Steps 1–8 updates. |
| **AC-6** | **`ProfileSetupForm.tsx` async generation & `SyncStatusBanner`:** Reuses shared `SyncStatusBanner` for distinct `status: "loading"` (`role="status"`, never masked by alert) and `status: "error"` (`role="alert"` + `Retry Sync`, never masked as syncing) states; keeps Steps 1–7 navigable while disabling Step 8 submission during pending/failed sync; disables `Back` and submit with `aria-busy="true"` & `Generating...` during generation/save while blocking double-submit; extracts generation/save errors via `getErrorMessage` (including blank/whitespace fallback) with `Retry` recovery and error reset on `Back`. |
| **AC-7** | **`AuthModeSwitch.tsx`:** Renders `type="button"` switches for `"login"` (`CREATE ACCOUNT`, `FORGOT PASS?`), `"signup"` (`ALREADY HAVE AN ACCOUNT?`), and `"reset"` (`BACK TO LOGIN`), respects optional `disabled`, and returns `null` for unrecognized runtime modes. |
| **AC-8** | **`AuthModal.tsx` modes, validation, distinct pending vs. error states, & a11y:** Switches modes cleanly while clearing stale error messages; toggles password visibility via `type="button"` with `"Show password"`/`"Hide password"` accessible name; shows `role="alert"` for missing credentials/email without calling `authService`; shows distinct `role="status"` (`AUTHENTICATING...` / `REGISTERING...` / `SENDING RESET LINK...`) while disabling submit (`aria-busy="true"`) and blocking double-submit; surfaces errors via `getErrorMessage` in `role="alert"` without masking as loading; shows success `Toast` (`role="status"`) and closes via `onClose` on signup completion with zero `window.alert` calls. |
| **AC-9** | **`DeleteAccountModal.tsx`:** Preserves accessible dialog (`role="dialog"`), `Confirm Password` input + show/hide toggle, empty-password disable, pending `Deleting...` (`aria-busy="true"`) with close & double-submit blocking, failure `role="alert"` + `aria-invalid="true"` + `Retry` using `getErrorMessage` (including blank/whitespace fallback), and full state reset on close/reopen. |
| **AC-10** | **Type safety, zero data-shape changes, & verification gates:** All new/migrated production and test files compile cleanly under `npm run typecheck` (`tsc --noEmit`) using domain types from `src/types/`; `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0; zero legacy `.js`/`.jsx` files remain in `src/features/onboarding/`, `src/features/auth/`, or the 4 removed `src/components/ui/` step files. |

---

## 6. Test Plan (Stage 3 — `tester`)

- All `.test.ts` and `.test.tsx` fixtures MUST satisfy `tsc --noEmit` domain types from `src/types/` (`ProfileFormData`, `WorkoutPlan`, `AuthContextValue`, `DataContextValue`, `User`).
- Opt into jsdom via `// @vitest-environment jsdom` only for component test files; keep `onboardingSteps.test.ts` in the default node environment.
- Query by role, label, or visible text (never class names or `data-testid`); wrap components with real `AuthContext.Provider`, `DataContext.Provider`, and `ToastProvider`.
- Keep every test file within the ~300 LOC soft cap using compact typed factories and `it.each(...)` tables:
  1. `src/features/onboarding/components/OnboardingStepComponents.test.tsx`: covers AC-1, AC-2.
  2. `src/features/onboarding/helpers/onboardingSteps.test.ts`: covers AC-1, AC-3 (replaces `onboardingSteps.test.js`).
  3. `src/features/onboarding/WelcomeScreen.test.tsx`: covers AC-4 (replaces `WelcomeScreen.test.jsx`).
  4. `src/features/onboarding/ProfileSetupForm.test.tsx`: covers AC-5, AC-6 (replaces 524 LOC `ProfileSetupForm.test.jsx`, target <= ~280 LOC).
  5. `src/features/auth/AuthModeSwitch.test.tsx`: covers AC-7 (replaces `AuthModeSwitch.test.jsx`).
  6. `src/features/auth/AuthModal.test.tsx`: covers AC-8 (replaces `AuthModal.test.jsx`, using static `ToastProvider` import).
  7. `src/features/auth/DeleteAccountModal.test.tsx`: covers AC-9 (replaces `DeleteAccountModal.test.jsx`, using static `DeleteAccountModal` import).
