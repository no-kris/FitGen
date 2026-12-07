# Phase 3 UI Specification: Welcome Screen, Auth Modal & Onboarding Wizard

**Run ID:** `redesign-phase3-2026-12-06`  
**Plan Reference:** `REDESIGN_PLAN.md` — Phase 3  
**Design System:** `.memory/knowledge/design-system.md` (Phase 1 & Phase 2 tokens, typography, and shared primitives)  
**Coding Standards:** `.memory/knowledge/coding-standards.md`

---

## 1. Summary & Scope

Elevate the first-run, authentication, and 8-step onboarding flows to the **matte obsidian + precision amber** visual language established in Phases 1 and 2, while upgrading Steps 7 (`Constraints`) and 8 (`Priorities`) from single-line inputs to multi-line `TextArea` fields with the shared `MAX_TEXT_INPUT_LENGTH = 500` cap and character counter.

### Non-Negotiable Guardrails
- **Zero glow:** Remove `pulse` animation and any `drop-shadow` / halo effects on `.logo-icon`, emblem, option cards, buttons, and slider thumbs.
- **Uniform `1px` borders:** All cards, emblems, inputs, textareas, and toggle rows use `1px solid var(--border-color)` (or `var(--primary)` when focused/selected, `var(--danger-border)` on errors). No side accent rails.
- **Zero inline styles:** No `style={{ ... }}` attributes anywhere. Use native `<progress value={step} max={TOTAL_STEPS} className="progress-bar" />` for wizard progress.
- **Token-only styling:** All colors, fonts, radii, and safe areas use existing `:root` custom properties from `src/css/utils.css` (no hardcoded colors outside `:root`, no new `:root` tokens required, no CSS imports in components).
- **Mobile & Capacitor safe areas:** Preserve `--safe-top` and `--safe-bottom`, avoid `100vh` scroll containers, and maintain `>= 4.4rem` (44px) interactive touch targets across all buttons, mode-switch links, password toggle, option cards, and range sliders.
- **No data-shape or API changes:** Zero changes to `ProfileFormData`, `onboardingSteps.ts`, Firestore schemas, `localStorage`, hooks, or API contracts.

---

## 2. File Ownership Matrix

### A. `implementer` (JSX structure, component swaps, props, copy, ARIA)
| File | Changes |
| :--- | :--- |
| `src/features/onboarding/WelcomeScreen.tsx` | Wrap `<Activity size={36} ... aria-hidden="true" />` inside a matte rounded-square emblem container; group emblem/title/subtitle in hero wrapper and `Initialize Account` button in bottom action wrapper; change shouting all-caps subtitle literal to calm sentence-case copy (`"Advanced hypertrophy algorithms. Personalized plans. Adaptive training."`). |
| `src/features/auth/AuthModal.tsx` | Change field labels `"EMAIL"` → `"Email"` and `"PASSWORD"` → `"Password"`; change email placeholder `"USER@MAIL.COM"` → `"user@mail.com"`; add `autoComplete` (`"email"`, `mode === "signup" ? "new-password" : "current-password"`); wrap email/password in field containers and render `<label htmlFor="password">` above a dedicated wrapper containing `<TextInput>` (without internal label) + `.btn-show-password` (`iconSize={18}`). Keep all async pending (`role="status"`), error (`role="alert"`), `SUBMIT_LABELS`, `PENDING_LABELS`, validation messages, and double-submit guard intact. |
| `src/features/onboarding/ProfileSetupForm.tsx` | Wrap header row (`Setup` + `STEP {step}/{TOTAL_STEPS}`) and a new native `<progress value={step} max={TOTAL_STEPS} aria-label={...} className="progress-bar" />` inside a header container; reduce `<Settings>` icon size from `24` to `20`. Keep `SyncStatusBanner`, validation/generation `role="alert"`, `Retry`, `Back`, `Next`, `INITIATE PLAN`, `Generating...`, and all step logic intact. |
| `src/features/onboarding/components/DisplayStep.tsx` | Remove redundant per-option wrapper `<div>`; render `<Button>` directly inside option list container with `<span>{option.toUpperCase()}</span>` and a decorative `aria-hidden="true"` check indicator (`<Check size={16} />` when selected). Keep `aria-pressed={selected}` and uppercase button accessible names unchanged for test compatibility. |
| `src/features/onboarding/components/InputStep.tsx` | Replace `TextInput` with `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}`, `showCounter`, omitting hardcoded `id` so `TextArea`'s `useId()` wires `<label>`, `<textarea>`, and `aria-describedby` counter); wrap `TextArea` and `No ${label}` button in a flex container. |
| `src/features/onboarding/components/SliderStep.tsx` | Wrap header, `<Slider />`, and a new decorative `aria-hidden="true"` min/max bounds row (`{options.min}` and `{options.max}`, without repeating `{options.unit}`) inside a container `<div>`. |

*Unchanged structurally:*
- `src/features/onboarding/components/Slider.tsx` — already renders `<input type="range" ... className="slider" />` with full accessible attributes; no JSX edits required.
- `src/features/auth/AuthModeSwitch.tsx` — no structural or copy edits required (`styler` updates button `className` only).
- `src/features/onboarding/helpers/onboardingSteps.ts` — untouched (`InputValueChangeEvent` is already structurally compatible with `ChangeEvent<HTMLTextAreaElement>`).

### B. `styler` (`src/css/index.css` & JSX `className` assignments)
| File | Changes |
| :--- | :--- |
| `src/css/index.css` | Update `.logo-icon`, `.btn-show-password`, `.btn-toggle`, `.btn-selected`, `.slider`, `.field-label`, and `@media (prefers-reduced-motion: reduce)`; add Phase 3 component classes for Welcome, Auth Modal, AuthModeSwitch, Onboarding header/card/actions, option list/indicator, InputStep, and SliderStep. |
| `src/components/ui/TextInput.tsx` | Replace `<label>` `className="text-lg font-bold text-muted uppercase"` with `className="field-label"` so labels match `TextArea` (calm title case, `--text-secondary`, `1.3rem`, `font-weight: 600`) across both `AuthModal` and `DeleteAccountModal`. |
| `src/features/onboarding/WelcomeScreen.tsx` | Apply `.welcome-screen`, `.animate-fade-in`, `.welcome-hero`, `.welcome-emblem`, `.logo-icon`, `.welcome-title`, `.text-primary`, `.welcome-subtitle`, `.welcome-actions`, `.btn-primary`, `.welcome-cta`. |
| `src/features/auth/AuthModal.tsx` | Apply `.auth-form`, `.auth-status`, `.alert-error`, `.auth-fields`, `.auth-field`, `.field-label`, `.input` (removing legacy `text-primary` and redundant `input-bordered`), `.password-input-wrap`, `.btn-show-password`, `.auth-mode-switch`, `.btn-primary`, `.auth-submit`. |
| `src/features/auth/AuthModeSwitch.tsx` | Replace `className="text-primary"` on all four mode-switch `<Button>` instances with `className="auth-mode-link"`. |
| `src/features/onboarding/ProfileSetupForm.tsx` | Apply `.onboarding-screen`, `.onboarding-header`, `.onboarding-header-row`, `.onboarding-title`, `.badge badge-amber onboarding-step-counter`, `.progress-bar`, `.onboarding-error-text`, `.card onboarding-card`, `.onboarding-step-title` (removing phantom `border-color` / `pb-2` classes), `.onboarding-actions`, `.btn-secondary onboarding-nav-btn`, `.btn-primary onboarding-nav-btn`. |
| `src/features/onboarding/components/DisplayStep.tsx` | Apply `.option-list`, `.btn-toggle` / `.btn-toggle btn-selected`, `.btn-toggle-indicator`. |
| `src/features/onboarding/components/InputStep.tsx` | Apply `.input-step`, `.btn-secondary input-step-skip`. |
| `src/features/onboarding/components/SliderStep.tsx` | Apply `.slider-step`, `.slider-step-header`, `.field-label`, `.slider-value`, `.slider-bounds`. |

### C. `tester` (Targeted — Required, NOT Cosmetic-Only Mode)
| File | Changes |
| :--- | :--- |
| `src/features/auth/AuthModal.test.tsx` | Update case-sensitive label queries `"EMAIL"` → `"Email"` and `"PASSWORD"` → `"Password"` (lines 80, 84, 114, 117, 133, 134, 157, 186, 189, 212, 215) to reflect the intentional label casing change. |
| `src/features/onboarding/ProfileSetupForm.test.tsx` | Update `getByLabelText<HTMLInputElement>("Constraints" \| "Priorities")` generic type parameters to `<HTMLTextAreaElement>`, and add targeted functional assertions for: (1) native `<progress>` (`role="progressbar"`) reflecting current `step` and `max={8}` across navigation, and (2) Steps 7 & 8 rendering `<textarea>` with `rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}` (`500`), and live `{value.length} / 500` counter wired via `aria-describedby`. |

---

## 3. Component Hierarchy, Markup Contracts & State Management

All existing hooks, context consumers, validation, and state management remain unchanged (plain `useState` + `useRef` double-submit guards; no `useReducer` needed). Async pending (`role="status"`) and error (`role="alert"`) UI states remain strictly distinct.

### 3.1 `WelcomeScreen` (`src/features/onboarding/WelcomeScreen.tsx`)
- **Props:** None (`useAuthContext().setShowAuth`).
- **Markup Contract:**
```tsx
<div className="welcome-screen animate-fade-in">
  <div className="welcome-hero">
    <div className="welcome-emblem">
      <Activity size={36} className="logo-icon" aria-hidden="true" />
    </div>
    <h1 className="welcome-title">
      FitGen<span className="text-primary">.AI</span>
    </h1>
    <p className="welcome-subtitle">
      Advanced hypertrophy algorithms. Personalized plans. Adaptive training.
    </p>
  </div>
  <div className="welcome-actions">
    <Button
      type="button"
      text="Initialize Account"
      onClick={() => setShowAuth(true)}
      className="btn-primary welcome-cta"
    />
  </div>
</div>
```
- **Preserved invariants:** Single `<h1>`, decorative `<svg aria-hidden="true">`, single `type="button"` CTA with exact text `"Initialize Account"` calling `setShowAuth(true)`.

### 3.2 `AuthModal` (`src/features/auth/AuthModal.tsx`) & `AuthModeSwitch` (`src/features/auth/AuthModeSwitch.tsx`)
- **Props:** Unchanged (`AuthModalProps { onClose: () => void }`, `AuthModeSwitchProps { mode, onModeChange, disabled? }`).
- **Preserved copy/behavior:** `SUBMIT_LABELS`, `PENDING_LABELS`, `AuthModeSwitch` button texts (`"CREATE ACCOUNT"`, `"FORGOT PASS?"`, `"ALREADY HAVE AN ACCOUNT?"`, `"BACK TO LOGIN"`), validation messages (`"EMAIL REQUIRED"`, `"CREDENTIALS REQUIRED"`), and `Modal` title (`"LOGIN OR SIGNUP"` in `App.tsx`) stay unchanged.
- **Updated field markup in `AuthModal.tsx`:**
```tsx
<div className="auth-form">
  {isSubmitting && (
    <div role="status" aria-live="polite" className="auth-status">
      {PENDING_LABELS[mode]}
    </div>
  )}
  {!isSubmitting && errorMessage && (
    <div role="alert" className="alert-error text-center font-semibold">
      {errorMessage}
    </div>
  )}
  <div className="auth-fields">
    <div className="auth-field">
      <TextInput
        label="Email"
        type="email"
        id="email"
        value={email}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          setEmail(e.target.value)
        }
        disabled={isSubmitting}
        className="input"
        placeholder="user@mail.com"
        autoComplete="email"
      />
    </div>
    {mode !== "reset" && (
      <div className="auth-field">
        <label htmlFor="password" className="field-label">
          Password
        </label>
        <div className="password-input-wrap">
          <TextInput
            type={showPassword ? "text" : "password"}
            id="password"
            value={password}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setPassword(e.target.value)
            }
            disabled={isSubmitting}
            className="input"
            placeholder="********"
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
          />
          <Button
            type="button"
            text=""
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={isSubmitting}
            className="btn-show-password"
            Icon={showPassword ? EyeOff : Eye}
            iconSize={18}
            aria-label={showPassword ? "Hide password" : "Show password"}
          />
        </div>
      </div>
    )}
  </div>
  <div className="auth-mode-switch">
    <AuthModeSwitch
      mode={mode}
      onModeChange={handleModeChange}
      disabled={isSubmitting}
    />
  </div>
  <Button
    type="button"
    onClick={handleSubmit}
    disabled={isSubmitting}
    aria-busy={isSubmitting}
    className="btn-primary auth-submit"
    text={SUBMIT_LABELS[mode]}
  />
</div>
```
- **Why `<label htmlFor="password">` sits outside `.password-input-wrap`:** Centering `.btn-show-password` with `top: 50%; transform: translateY(-50%)` inside `.password-input-wrap` guarantees mathematically exact vertical alignment with the `<input>` regardless of font scaling, while `padding-right: 4.8rem` on `.password-input-wrap .input` prevents text from overlapping the eye icon. The base `.btn-show-password` fallback (`top: 2.5rem`) remains compatible with `DeleteAccountModal.tsx` (out of Phase 3 scope).

### 3.3 `ProfileSetupForm` (`src/features/onboarding/ProfileSetupForm.tsx`)
- **Props & State:** Unchanged.
- **Header + Progress Contract:**
```tsx
<div className="onboarding-screen">
  <div className="onboarding-header">
    <div className="onboarding-header-row">
      <div className="flex items-center gap-2">
        <Settings size={20} className="text-primary" aria-hidden="true" />
        <h1 className="onboarding-title">Setup</h1>
      </div>
      <p className="badge badge-amber onboarding-step-counter">
        STEP {step}/{TOTAL_STEPS}
      </p>
    </div>
    <progress
      value={step}
      max={TOTAL_STEPS}
      aria-label={`Onboarding progress: step ${step} of ${TOTAL_STEPS}`}
      className="progress-bar"
    />
  </div>

  <SyncStatusBanner
    isSyncPending={isSyncPending}
    isSyncFailed={isSyncFailed}
    error={error}
    onRetrySync={retrySync}
  />

  {errorEntries.length > 0 && (
    <div role="alert" className="alert-error flex flex-col gap-1">
      {errorEntries.map(([key, value]) => (
        <p key={key} className="onboarding-error-text">
          {value}
        </p>
      ))}
    </div>
  )}

  <div className="card onboarding-card">
    <h3 className="onboarding-step-title">{activeStep.title}</h3>
    {renderActiveStep(activeStep, formData, setFormData)}
  </div>

  <div className="onboarding-actions">
    <Button
      type="button"
      onClick={handleBack}
      disabled={step === 1 || isGenerating}
      className="btn-secondary onboarding-nav-btn"
      text="Back"
    />
    <Button
      type="button"
      onClick={handleClickNext}
      disabled={
        isGenerating ||
        (step === TOTAL_STEPS && (isSyncPending || isSyncFailed))
      }
      aria-busy={isGenerating}
      className="btn-primary onboarding-nav-btn"
      text={/* unchanged: Generating... | Retry | INITIATE PLAN | Next */}
    />
  </div>
</div>
```

### 3.4 `DisplayStep` (`src/features/onboarding/components/DisplayStep.tsx`)
- **Props:** Unchanged (`DisplayStepProps`).
- **Markup Contract:**
```tsx
import type { ReactElement } from "react";
import { Check } from "lucide-react";
import Button from "../../../components/ui/Button";
import type { ProfileFormData } from "../../../types";
...
return (
  <div className="option-list">
    {list.map((option) => {
      const selected = isOptionSelected(fieldValue, option);
      return (
        <Button
          key={option}
          type="button"
          onClick={() => handleClick(option)}
          aria-pressed={selected}
          className={selected ? "btn-toggle btn-selected" : "btn-toggle"}
          text={
            <>
              <span>{option.toUpperCase()}</span>
              <span className="btn-toggle-indicator" aria-hidden="true">
                {selected && <Check size={14} />}
              </span>
            </>
          }
        />
      );
    })}
  </div>
);
```
- **Accessible name check:** Because `.btn-toggle-indicator` has `aria-hidden="true"`, each button's accessible name remains the exact `option.toUpperCase()` string (e.g. `"MONDAY"`, `"GAIN STRENGTH"`), and selection state is communicated via `aria-pressed={selected}`, border/tint styling, and the visual check indicator (non-color-only state cue).

### 3.5 `InputStep` (`src/features/onboarding/components/InputStep.tsx`)
- **Props:** Unchanged (`InputStepProps`). `handleChange: (event: InputValueChangeEvent) => void` is assignable to `TextArea`'s `onChange` without type changes.
- **Markup Contract:**
```tsx
import type { ReactElement } from "react";
import TextArea from "../../../components/ui/TextArea";
import Button from "../../../components/ui/Button";
import { MAX_TEXT_INPUT_LENGTH } from "../../../shared/inputLimits";
import type { InputValueChangeEvent } from "./Slider";
...
return (
  <div className="input-step">
    <TextArea
      label={label}
      value={value}
      onChange={handleChange}
      placeholder={placeholder}
      rows={4}
      maxLength={MAX_TEXT_INPUT_LENGTH}
      showCounter
    />
    <Button
      type="button"
      onClick={() => {
        handleChange({ target: { value: "None" } });
      }}
      className="btn-secondary input-step-skip"
      text={`No ${label}`}
    />
  </div>
);
```
- **Rendered DOM guarantees (via `TextArea.tsx`):** `<label htmlFor={resolvedId} className="field-label">{label}</label>`, `<textarea id={resolvedId} rows={4} maxLength={500} aria-describedby="{resolvedId}-counter" className="input textarea" />`, and `<span id="{resolvedId}-counter" className="char-counter" data-near-limit={...}>{value.length} / 500</span>`.

### 3.6 `SliderStep` (`src/features/onboarding/components/SliderStep.tsx`) & `Slider` (`src/features/onboarding/components/Slider.tsx`)
- **Props:** Unchanged.
- **Markup Contract (`SliderStep.tsx`):**
```tsx
return (
  <div className="slider-step">
    <div className="slider-step-header">
      <label htmlFor={sliderId} className="field-label">
        {label}
      </label>
      <span className="slider-value">
        {value} {options.unit}
      </span>
    </div>
    <Slider
      id={sliderId}
      min={options.min}
      max={options.max}
      step={options.step}
      value={value}
      handleChange={handleChange}
    />
    <div className="slider-bounds" aria-hidden="true">
      <span>{options.min}</span>
      <span>{options.max}</span>
    </div>
  </div>
);
```
- **Test safety note:** `.slider-bounds` displays only numeric bounds (`15` / `120` or `2` / `16`) without units, so `getByText("{value} {unit}")` remains unique even when `value === options.min` or `value === options.max`.

---

## 4. Design Tokens & CSS Specification (`src/css/index.css`)

All rules live in `src/css/index.css` using only existing `:root` tokens from `src/css/utils.css`.

### 4.1 Welcome Screen & `.logo-icon`
```css
/* Replace existing .logo-icon rule (remove pulse animation & any glow) */
.logo-icon {
  color: var(--primary);
  background-color: transparent;
}

/*
 * Welcome Screen
 */
.welcome-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  flex: 1;
  width: 100%;
  height: 100%;
  padding: calc(var(--safe-top) + 2.4rem) 2.4rem calc(var(--safe-bottom) + 2.4rem);
  text-align: center;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.welcome-hero {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 34rem;
  gap: 1.6rem;
}

.welcome-emblem {
  width: 7.2rem;
  height: 7.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  margin-bottom: 0.8rem;
}

.welcome-title {
  font-family: var(--font-display);
  font-size: 3.6rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--text-main);
}

.welcome-subtitle {
  font-family: var(--font-family-main);
  font-size: 1.5rem;
  font-weight: 400;
  line-height: 1.6;
  color: var(--text-muted);
  max-width: 30rem;
}

.welcome-actions {
  width: 100%;
  max-width: 36rem;
  padding-top: 2.4rem;
}

.welcome-cta {
  width: 100%;
  min-height: 5.2rem;
  padding: 1.4rem 2rem;
  font-size: 1.6rem;
  font-weight: 600;
}
```

### 4.2 Auth Modal, Password Toggle & `AuthModeSwitch`
- Update `.field-label` to include `display: block;` so standalone `<TextInput>` labels compute uniform block height.
- Update `.btn-show-password` and add Auth Modal rules:
```css
.btn-show-password {
  position: absolute;
  right: 0.2rem;
  top: 2.5rem;
  min-width: 4.4rem;
  min-height: 4.4rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  background: none;
  border: none;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.btn-show-password:hover:not(:disabled) {
  color: var(--text-main);
}

/*
 * Auth Modal
 */
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.auth-status {
  padding: 1.2rem 1.4rem;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  font-size: 1.3rem;
  font-weight: 600;
  text-align: center;
  line-height: 1.4;
}

.auth-fields {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
}

.auth-field {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: 100%;
}

.auth-field .input {
  margin-top: 0;
  margin-bottom: 0;
}

.password-input-wrap {
  position: relative;
  width: 100%;
}

.password-input-wrap .input {
  padding-right: 4.8rem;
}

.password-input-wrap .btn-show-password {
  top: 50%;
  transform: translateY(-50%);
}

.auth-mode-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;
}

.auth-mode-link {
  display: inline-flex;
  align-items: center;
  min-height: 4.4rem;
  padding: 0.8rem 0.4rem;
  border-radius: var(--radius-sm);
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--primary);
  transition: color 0.15s ease;
}

.auth-mode-link:hover:not(:disabled) {
  color: var(--primary-hover);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.auth-submit {
  width: 100%;
  min-height: 4.8rem;
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}
```

### 4.3 Onboarding Wizard, Option Cards (`DisplayStep`), `InputStep` & Custom `.slider` (`SliderStep`)
```css
/*
 * Onboarding Wizard
 */
.onboarding-screen {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.onboarding-header {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.onboarding-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
}

.onboarding-title {
  font-family: var(--font-display);
  font-size: 2.2rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-main);
}

.onboarding-step-counter {
  letter-spacing: 0.05em;
}

.onboarding-error-text {
  color: var(--danger);
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.4;
}

.onboarding-card {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.onboarding-step-title {
  font-family: var(--font-mono);
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
  padding-bottom: 1.2rem;
  border-bottom: 1px solid var(--border-subtle);
}

.onboarding-actions {
  display: flex;
  gap: 1.2rem;
  margin-top: 0.4rem;
}

.onboarding-nav-btn {
  flex: 1;
  min-height: 4.8rem;
  font-size: 1.5rem;
  font-weight: 600;
}

.option-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
}

/* Replace existing .btn-toggle & .btn-selected rules */
.btn-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  width: 100%;
  min-height: 4.8rem;
  padding: 1.3rem 1.6rem;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  color: var(--text-secondary);
  font-size: 1.4rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-align: left;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    transform 0.12s ease;
}

.btn-toggle:hover:not(:disabled) {
  border-color: var(--text-muted);
  color: var(--text-main);
}

.btn-toggle:active:not(:disabled) {
  transform: scale(0.985);
}

.btn-toggle-indicator {
  width: 2rem;
  height: 2rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-color);
  background-color: var(--bg-input);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.btn-selected {
  background-color: var(--primary-tint);
  border-color: var(--primary);
  color: var(--primary);
}

.btn-selected:hover:not(:disabled) {
  border-color: var(--primary);
  color: var(--primary);
}

.btn-selected .btn-toggle-indicator {
  background-color: var(--primary);
  border-color: var(--primary);
  color: var(--text-dark);
}

.input-step {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  width: 100%;
}

.input-step-skip {
  width: 100%;
  font-size: 1.4rem;
  font-weight: 600;
}

.slider-step {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  width: 100%;
}

.slider-step-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1.2rem;
}

.slider-value {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 2.4rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary);
}

.slider-bounds {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.1rem;
  color: var(--text-muted);
}

/* Replace existing .slider rule */
.slider {
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;
  width: 100%;
  height: 4.4rem;
  background: transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.slider::-webkit-slider-runnable-track {
  width: 100%;
  height: 4px;
  background-color: var(--border-color);
  border-radius: var(--radius-pill);
  border: none;
}

.slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 2.2rem;
  height: 2.2rem;
  margin-top: -0.9rem;
  border-radius: var(--radius-pill);
  background-color: var(--primary);
  border: 2px solid var(--bg-card);
  transition:
    background-color 0.15s ease,
    transform 0.12s ease;
}

.slider:hover::-webkit-slider-thumb {
  background-color: var(--primary-hover);
}

.slider:active::-webkit-slider-thumb {
  background-color: var(--primary-hover);
  transform: scale(1.08);
}

.slider::-moz-range-track {
  width: 100%;
  height: 4px;
  background-color: var(--border-color);
  border-radius: var(--radius-pill);
  border: none;
}

.slider::-moz-range-progress {
  height: 4px;
  background-color: var(--primary);
  border-radius: var(--radius-pill);
}

.slider::-moz-range-thumb {
  width: 2.2rem;
  height: 2.2rem;
  border-radius: var(--radius-pill);
  background-color: var(--primary);
  border: 2px solid var(--bg-card);
  box-sizing: border-box;
  transition:
    background-color 0.15s ease,
    transform 0.12s ease;
}

.slider:hover::-moz-range-thumb {
  background-color: var(--primary-hover);
}

.slider:active::-moz-range-thumb {
  background-color: var(--primary-hover);
  transform: scale(1.08);
}
```

### 4.4 Reduced Motion (`src/css/index.css` bottom `@media (prefers-reduced-motion: reduce)` block)
- Remove `.logo-icon` from the `animation: none;` selector list (since `.logo-icon` no longer animates).
- Add `.btn-toggle:active:not(:disabled)`, `.slider:active::-webkit-slider-thumb`, and `.slider:active::-moz-range-thumb` to the `transform: none;` rule.

---

## 5. Test Strategy & Cosmetic-Only Mode Determination

**Cosmetic-Only Mode:** **OFF (Targeted `tester` required)** for Phase 3.

**Rationale (per `REDESIGN_PLAN.md` Execution Notes):**
1. **Intentional label casing update:** `AuthModal.tsx` updates `"EMAIL"` / `"PASSWORD"` to calm title-case `"Email"` / `"Password"`. Existing `src/features/auth/AuthModal.test.tsx` queries case-sensitively with `getByLabelText("EMAIL")` and `getByLabelText("PASSWORD")` and must be updated cleanly.
2. **Behavioral/DOM upgrade on Onboarding Steps 7 & 8 + `<progress>`:** `InputStep.tsx` upgrades from `<input type="text">` (`TextInput`) to `<textarea rows={4} maxLength={500}>` (`TextArea` with `showCounter`), and `ProfileSetupForm.tsx` adds a native `<progress value={step} max={TOTAL_STEPS} />`. Per `REDESIGN_PLAN.md`, `tester` should add concise functional assertions in `ProfileSetupForm.test.tsx` covering `<progress>` step progression and `TextArea` (`rows={4}`, `maxLength={500}`, `{value.length} / 500` counter, `aria-describedby`).
3. **Strict boundary:** `tester` MUST NOT write CSS, class-name, or computed-style tests.

---

## 6. Accessibility & User Interaction Acceptance Criteria

1. **Welcome Screen:**
   - Emblem frames decorative `Activity` SVG (`aria-hidden="true"`) with matte `--bg-card`, `1px solid var(--border-color)`, `12px` radius, zero pulse animation, zero drop-shadow/glow.
   - `FitGen.AI` renders in Space Grotesk title case (`FitGen` `--text-main`, `.AI` `--primary`); subtitle renders in calm sentence-case Inter (`--text-muted`).
   - `Initialize Account` button (`type="button"`, `min-height: 5.2rem`) sits cleanly near the bottom respecting `--safe-bottom` and opens the Auth modal on click.
2. **Auth Modal & `AuthModeSwitch`:**
   - `Email` and `Password` inputs use recessed `--bg-input` styling, `--text-main` text, uniform `1px solid var(--border-color)` resting border, and focus-only amber border; labels are properly associated via `htmlFor`/`id`.
   - `.btn-show-password` (`>= 4.4rem` target) stays vertically centered inside the password input with `4.8rem` right text clearance and accurate `aria-label` (`"Show password"` / `"Hide password"`), without regressing `DeleteAccountModal`.
   - `AuthModeSwitch` buttons maintain `>= 4.4rem` tap height, clear keyboard `:focus-visible` outline, and disable cleanly during submission.
   - Pending (`role="status"`, `aria-live="polite"`) and failed (`role="alert"`) states remain visually and semantically distinct.
3. **Onboarding Wizard:**
   - Native `<progress value={step} max={TOTAL_STEPS} className="progress-bar" />` renders beneath `Setup` / `STEP X/8` with accessible label and zero inline styles, updating as steps change.
   - `DisplayStep` option rows render as `>= 4.8rem` matte cards (`--bg-elevated` resting; `--primary-tint` + `1px solid var(--primary)` + check indicator when selected; zero glow) preserving `aria-pressed` and accessible button names.
   - `InputStep` (Steps 7 `Constraints` & 8 `Priorities`) renders multi-line `TextArea` (`rows={4}`, `maxLength={500}`) with `{value.length} / 500` counter linked via `aria-describedby` and a calm matte `No Constraints` / `No Priorities` secondary button.
   - `SliderStep` / `.slider` renders custom `4px` dark track + crisp matte amber thumb across WebKit and Firefox with `4.4rem` touch height, tabular monospace value display, and non-duplicating numeric min/max bounds.
4. **Verification Gates:**
   - `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0.
   - Zero inline `style={{ ... }}` attributes, zero hardcoded colors outside `:root`, zero glow effects.
