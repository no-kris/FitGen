# Phase 5: History & Profile Polish — UI Specification

**Run ID:** `redesign-phase5-2026-12-07`  
**Branch:** `ui-redesign`  
**Source Plan:** `REDESIGN_PLAN.md` (Phase 5: History & Profile Polish)

---

## 1. Mode & Test Impact Determination (ADR-006 / `ui-redesign` Cosmetic-Only Mode)

**Decision:** **`tester` IS required for Phase 5** (NOT pure Cosmetic-Only Mode).

Although Phase 5 makes **zero changes** to Firestore schemas, `localStorage` drafts, API contracts, hooks, or domain state management, it makes intentional copy/structure upgrades asserted by existing component tests and introduces the `TextArea` + `MAX_TEXT_INPUT_LENGTH` (`500`) + accessible counter contract on `ReportIssueModal`.

### Affected Test Files & Required Targeted Updates

| Test File | Existing Assertions Affected | Exact Targeted Updates (`tester`) |
|---|---|---|
| `src/features/logs/LogsScreen.test.tsx` | • Line 32: `getByRole("heading", { name: "DATA LOGS" })`<br>• Lines 62 & 97: `getByText(/45 minutes \/ 2 exercises/i)` and `getByText(/30 minutes \/ 1 exercises/i)`<br>• Lines 71–72: `getByText(/set 1: 135lbs x 10 reps/i)` and `queryByText(/155lbs/i)`<br>• Line 102: `getByText(/3 sets \/ 8-10 reps \/ 115 lbs/i)` | • Update heading assertion to `{ name: "Data Logs" }`.<br>• Assert separate metadata pills: `45 min` + `2 exercises` (canonical) and `30 min` + `1 exercise` (legacy singular).<br>• Assert canonical expanded set format `SET 1 · 135 lbs × 10` and update uncompleted-set negative check to `/155\s*lbs/i`.<br>• Assert legacy scalar set format `3 sets · 8-10 reps · 115 lbs`.<br>• Keep all existing `aria-expanded`, `View details` / `Hide details`, newest-first ordering, immutability, and `DataContext`-only assertions intact. |
| `src/features/profile/ProfileScreen.test.tsx` | • Line 84: `getByText(/Intermediate \/\/ 3 DAYS\/WEEK/i)`<br>• Line 85 & Lines 113–118: `"Equipment: Full Gym"`, `"Exclusions: knee pain"`, `"Priorities: legs, back"`, `"Exclusions: knee pain, shoulder"`, `"Priorities: legs, core"`<br>• Lines 86–89, 130, 145, 165, 196, 221, 249, 268: button labels `["RESET SYSTEM", "LOGOUT", "PRIVACY POLICY", "DELETE ACCOUNT", "File REPORT"]` | • Assert separate metadata pills `"Intermediate"` and `"3 days/week"` (line 155 `/0 DAYS\/WEEK/i` remains compatible with `"0 days/week"`).<br>• Assert clean key-value labels (`"Equipment"`, `"Exclusions"`, `"Priorities"`) and values (`"Full Gym"`, `"knee pain"`, `"legs, back"`, `"knee pain, shoulder"`, `"legs, core"`), while retaining `"No exclusions requested"`, `"No priorities requested"`, and `queryByText(/Exclusions:|Priorities:|undefined|null/i)` null checks.<br>• Update button names to calm title case: `"Logout"`, `"File Report"`, `"Privacy Policy"`, `"Reset Program"`, `"Delete Account"`.<br>• Assert `"Reset Program"` and `"Delete Account"` reside inside the `"Danger Zone"` region (`getByRole("region", { name: "Danger Zone" })` or heading `"Danger Zone"`). |
| `src/features/profile/ReportIssueModal.test.tsx` | • Lines 46 & 62: `HTMLInputElement` generic casts on `getByLabelText("Reason for report")` | • Update casts to `HTMLTextAreaElement`.<br>• Add targeted behavioral assertions matching `FeedbackModal.test.tsx`: element is a `TEXTAREA` with `rows === 4`, `maxLength === MAX_TEXT_INPUT_LENGTH` (`500`), initial counter `0 / 500` linked via `aria-describedby`, live counter update on input (e.g. `16 / 500`), and reset back to `0 / 500` after Cancel or Submit. |

**Rule:** Never add CSS class-name-only or styling-snapshot assertions.

---

## 2. Files to Change (Split by Role)

No changes to `src/types/*`, `src/hooks/*`, `src/services/*`, `src/context/*`, `src/shared/inputLimits.ts`, `src/css/utils.css`, `src/features/profile/ResetProgramModal.tsx`, or `src/features/auth/DeleteAccountModal.tsx`.

### `implementer` Files (JSX Structure, Props, Icons, Copy, ARIA, `TextArea` Upgrade)

| File | Responsibility |
|---|---|
| `src/features/logs/LogsScreen.tsx` | Screen header (`Data Logs`), matte empty state card, clean day title + muted focus subtitle (removing `::`), separate monospace metadata pills (`min`, `exercise(s)`, date), full-width expand/collapse toggle row with `ChevronDown` and `aria-controls` / `aria-expanded`, clean divider above expanded logs, tabular monospace set rows (`SET 1 · 185 lbs × 8`) and legacy scalar row (`3 sets · 8-10 reps · 115 lbs`). |
| `src/features/profile/ProfileScreen.tsx` | Wrap screen in `.profile-screen` container with calm `<header className="screen-header"><h1 className="screen-title">Profile</h1></header>` above `ProfileDetailsCard` and `AccountActionsSection`. Zero logic/modal changes. |
| `src/features/profile/ProfileDetailsCard.tsx` | Quiet matte rounded-square emblem around goal icon, title-case goal heading (`<h2>`), separate metadata pills for `level` and `days/week`, semantic `<dl>` key-value rows for `Equipment`, `Exclusions`, and `Priorities` with null-safe fallbacks. |
| `src/features/profile/AccountActionsSection.tsx` | Remove oversized red `RESET SYSTEM` button at top; group standard actions (`Logout`, `File Report`, `Privacy Policy`) into a uniform matte `Account` card; place `Reset Program` and `Delete Account` into a separated `Danger Zone` card with leading icons and trailing indicators; preserve logout pending/error/Retry and `SyncStatusBanner` behavior. |
| `src/features/profile/ReportIssueModal.tsx` | Replace `TextInput` with `TextArea` (`label="Reason for report"`, `rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}`, `showCounter`), calm intro copy styling, and clean equal-width `Cancel` / `Submit` action row. |

### `styler` Files (Global CSS & TSX Class Refinements)

| File | Responsibility |
|---|---|
| `src/css/index.css` | Add scoped component classes for shared screen header (`.screen-header`, `.screen-title`), Logs screen (`.logs-screen`, `.logs-empty-*`, `.logs-card*`, `.logs-toggle-*`, `.logs-details`, `.logs-exercise*`, `.logs-set-*`), Profile hero & key-value list (`.profile-screen`, `.profile-hero-*`, `.profile-emblem`, `.profile-goal-title`, `.profile-meta-*`, `.profile-details-list`, `.profile-detail-*`), Account & Danger Zone cards (`.account-actions-stack`, `.account-logout-error`, `.account-section-*`, `.account-action-*`, `.danger-zone-*`, `.danger-action-*`), Report modal (`.report-modal-*`), and add `.logs-toggle-chevron` to the existing `@media (prefers-reduced-motion: reduce)` block. |
| TSX files above (class alignment only if needed) | Verify zero inline `style={{ ... }}`, zero legacy utility leftovers (`letter-spacing-2`, `line-height-2`, `pb-2`, `pb-4`, `mt-6`, `list-none`, `text-primary` on inputs, `uppercase` on headings/buttons), and strict adherence to tokens in `src/css/utils.css`. |

### `tester` Files

| File | Responsibility |
|---|---|
| `src/features/logs/LogsScreen.test.tsx` | Update copy/pill/set-row assertions per Section 1. |
| `src/features/profile/ProfileScreen.test.tsx` | Update metadata pills, `<dl>` key-value checks, calm title-case button names, and Danger Zone grouping per Section 1. |
| `src/features/profile/ReportIssueModal.test.tsx` | Add `TextArea` (`rows={4}`, `maxLength={500}`, `aria-describedby` counter, reset behavior) assertions per Section 1. |

---

## 3. Exact Shapes, Component Markup & CSS Specifications

### 3.1 Shared Guardrails (Non-Negotiable)
- **Zero inline styles:** No `style={{ ... }}` anywhere in JSX.
- **Zero hardcoded colors:** Use only `:root` variables from `src/css/utils.css`.
- **Uniform `1px` borders:** Every `.card` keeps `1px solid var(--border-color)` on all four sides (no colored side rails, no neon glow, no green/red full-card background washes).
- **Touch targets & safe areas:** All interactive controls maintain `min-height: 4.4rem` (44px) and live inside `.content-area.has-nav` (preserving `--safe-top`, `--safe-bottom`, `--nav-height`).
- **Existing state/props preservation:** No component prop interfaces or context hooks change signature.

---

### 3.2 `src/features/logs/LogsScreen.tsx`

- **Imports:** `useState` from `"react"`; `ChevronDown`, `ClipboardList` from `"lucide-react"` (removes `ArrowDown`, `ArrowUp`, and unused `Button` import).
- **State:** Unchanged `const [expandedKey, setExpandedKey] = useState<string | number | null>(null);`.
- **Data derivation per entry** (preserving `.slice().reverse()` non-mutating newest-first order and legacy `entry?.workout?.dayName / focus / date` fallbacks):
  - `entryKey = entry?.id ?? index`
  - `dayName = entry?.dayName ?? entry?.workout?.dayName`
  - `focus = entry?.focus ?? entry?.workout?.focus`
  - `completedAt = entry?.completedAt ?? entry?.workout?.date`
  - `durationMinutes = Math.floor((entry?.duration || 0) / 60)`
  - `exerciseCount = entry?.logs?.length || 0`
  - `exerciseLabel = `${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"}``
  - `formattedDate = completedAt ? new Date(completedAt).toLocaleDateString() : ""`
  - `detailsId = `log-details-${String(entryKey)}``
  - `isExpanded = expandedKey === entryKey`

**Exact JSX Structure:**
```tsx
return (
  <div className="logs-screen">
    <header className="screen-header">
      <h1 className="screen-title">Data Logs</h1>
    </header>

    {workouts.length === 0 ? (
      <section className="card logs-empty-card" aria-label="Empty workout history">
        <div className="logs-empty-emblem">
          <ClipboardList size={24} className="text-muted" aria-hidden="true" />
        </div>
        <p className="logs-empty-title">No entries recorded</p>
        <p className="logs-empty-subtitle">
          Completed workouts will appear here once you finish a session.
        </p>
      </section>
    ) : (
      <div className="logs-list">
        {(workouts as LogsScreenEntry[])
          .slice()
          .reverse()
          .map((entry, index) => {
            const entryKey = entry?.id ?? index;
            const dayName = entry?.dayName ?? entry?.workout?.dayName;
            const focus = entry?.focus ?? entry?.workout?.focus;
            const completedAt = entry?.completedAt ?? entry?.workout?.date;
            const durationMinutes = Math.floor((entry?.duration || 0) / 60);
            const exerciseCount = entry?.logs?.length || 0;
            const exerciseLabel = `${exerciseCount} ${
              exerciseCount === 1 ? "exercise" : "exercises"
            }`;
            const formattedDate = completedAt
              ? new Date(completedAt).toLocaleDateString()
              : "";
            const detailsId = `log-details-${String(entryKey)}`;
            const isExpanded = expandedKey === entryKey;

            return (
              <article key={entryKey} className="card logs-card">
                <div className="logs-card-header">
                  <div className="logs-card-heading">
                    {dayName && <h2 className="logs-day-name">{dayName}</h2>}
                    {focus && <p className="logs-day-focus">{focus}</p>}
                  </div>
                  <div className="logs-meta-row">
                    <span className="badge badge-muted">
                      {durationMinutes} min
                    </span>
                    <span className="badge badge-muted">{exerciseLabel}</span>
                    {formattedDate && (
                      <span className="badge badge-muted">{formattedDate}</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedKey(isExpanded ? null : entryKey)}
                  aria-expanded={isExpanded}
                  aria-controls={detailsId}
                  className="logs-toggle-btn"
                >
                  <span>{isExpanded ? "Hide details" : "View details"}</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={
                      isExpanded
                        ? "logs-toggle-chevron logs-toggle-chevron-expanded"
                        : "logs-toggle-chevron"
                    }
                  />
                </button>

                {isExpanded && (
                  <div id={detailsId} className="logs-details">
                    {entry?.logs && entry.logs.length > 0 ? (
                      entry.logs.map((log, logIndex) => {
                        const completedSets = Array.isArray(log.sets)
                          ? log.sets.filter((s) => s.completed)
                          : [];

                        return (
                          <div key={logIndex} className="logs-exercise">
                            <h3 className="logs-exercise-name">
                              {log.name || log.exercise}
                            </h3>
                            {Array.isArray(log.sets) ? (
                              completedSets.length > 0 ? (
                                <ul className="logs-set-list">
                                  {completedSets.map((s, i) => (
                                    <li key={i} className="logs-set-row">
                                      SET {i + 1} · {s.weight || 0} lbs ×{" "}
                                      {s.reps || 0}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="logs-empty-sets">
                                  No completed sets
                                </p>
                              )
                            ) : (
                              <p className="logs-set-row">
                                {log.sets} sets · {log.reps} reps ·{" "}
                                {log.weight} lbs
                              </p>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <p className="logs-empty-sets">No exercises recorded</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
      </div>
    )}
  </div>
);
```

---

### 3.3 `src/features/profile/ProfileScreen.tsx`

- Wrap the returned fragment in `<div className="profile-screen">` and add `<header className="screen-header"><h1 className="screen-title">Profile</h1></header>` at the top.
- All hooks, sync flags (`isSyncPending`, `isSyncFailed`), modal state (`activeModal`), and child props remain unchanged.

**Exact JSX Structure (top-level return):**
```tsx
return (
  <div className="profile-screen">
    <header className="screen-header">
      <h1 className="screen-title">Profile</h1>
    </header>

    <ProfileDetailsCard profile={profile} />
    <AccountActionsSection
      isSyncPending={isSyncPending}
      isSyncFailed={isSyncFailed}
      syncError={error}
      onRetrySync={retrySync}
      onLogout={handleLogout}
      onOpenReset={() => setActiveModal("reset")}
      onOpenDeleteAccount={() => setActiveModal("delete-account")}
      onOpenReport={() => setActiveModal("report")}
    />

    {/* Existing DeleteAccountModal, ResetProgramModal, ReportIssueModal unchanged */}
  </div>
);
```

---

### 3.4 `src/features/profile/ProfileDetailsCard.tsx`

- **Props signature:** Unchanged (`ProfileDetailsCardProps { profile: UserProfile | null }`).
- **Icon mapping:** Unchanged (`Dumbbell` for `"build muscle"`, `Scale` for `"lose weight"`, `Weight` otherwise).
- **Text normalization:** Unchanged (`normalizeProfileText(profile?.exclusions)`, `normalizeProfileText(profile?.priorities)`).
- **Derived labels:**
  - `daysLabel = `${selectedDaysCount} ${selectedDaysCount === 1 ? "day" : "days"}/week``
  - `exclusionsText = exclusions !== "None" ? exclusions : "No exclusions requested"`
  - `prioritiesText = priorities !== "None" ? priorities : "No priorities requested"`

**Exact JSX Structure:**
```tsx
return (
  <section className="card profile-hero-card" aria-label="Training profile">
    <div className="profile-hero-top">
      <div className="profile-emblem">
        <Icon size={28} className="text-primary" aria-hidden="true" />
      </div>
      {goal && <h2 className="profile-goal-title">{goal}</h2>}
      <div className="profile-meta-pills">
        {level && (
          <span className="badge badge-muted profile-meta-pill">{level}</span>
        )}
        <span className="badge badge-muted">{daysLabel}</span>
      </div>
    </div>

    <dl className="profile-details-list">
      <div className="profile-detail-row">
        <dt className="profile-detail-label">Equipment</dt>
        <dd
          className={
            equipment
              ? "profile-detail-value profile-detail-value-cap"
              : "profile-detail-value profile-detail-value-muted"
          }
        >
          {equipment || "Not specified"}
        </dd>
      </div>
      <div className="profile-detail-row">
        <dt className="profile-detail-label">Exclusions</dt>
        <dd
          className={
            exclusions !== "None"
              ? "profile-detail-value"
              : "profile-detail-value profile-detail-value-muted"
          }
        >
          {exclusionsText}
        </dd>
      </div>
      <div className="profile-detail-row">
        <dt className="profile-detail-label">Priorities</dt>
        <dd
          className={
            priorities !== "None"
              ? "profile-detail-value"
              : "profile-detail-value profile-detail-value-muted"
          }
        >
          {prioritiesText}
        </dd>
      </div>
    </dl>
  </section>
);
```

---

### 3.5 `src/features/profile/AccountActionsSection.tsx`

- **Props signature, refs, state, and `handleLogoutClick` logic:** 100% unchanged.
- **Icons (`lucide-react`):** `ChevronRight`, `ExternalLink`, `Flag`, `Loader2`, `LogOut`, `RotateCcw`, `Shield`, `Trash2`. All icons include `aria-hidden="true"`.
- **Distinct async/sync UI states preserved:**
  - `SyncStatusBanner`: renders `role="status"` (`aria-live="polite"`) when `isSyncPending` and `role="alert"` + `Retry Sync` when `isSyncFailed`.
  - `logoutError`: renders `role="alert"` inline banner with `.btn-secondary.sync-banner-retry` `"Retry"` button (never masked by loading state).
  - `isLoggingOut`: disables Logout button, sets `aria-busy={true}`, swaps `LogOut` for spinning `Loader2`, label `"Logging out..."`.
- **Action hierarchy:**
  1. **Standard `Account` card (`<section className="card account-section-card" aria-labelledby="account-actions-heading">`)**:
     - Heading: `<h2 id="account-actions-heading" className="account-section-label">Account</h2>`
     - Uniform matte rows (`.btn-secondary.account-action-btn`):
       - `Logout` (`LogOut` / `Loader2` + `ChevronRight`)
       - `File Report` (`Flag` + `ChevronRight`)
       - `Privacy Policy` (`Shield` + `ExternalLink`, opens `PRIVACY_POLICY_URL` with `"_blank", "noopener,noreferrer"`)
  2. **Separated `Danger Zone` card (`<section className="card account-section-card danger-zone-card" aria-labelledby="danger-zone-heading">`)**:
     - Uniform `1px solid var(--border-color)` `.card` border (no loud red card outline or side rail).
     - Header: `<h2 id="danger-zone-heading" className="danger-zone-label">Danger Zone</h2>` + `<p className="danger-zone-description">Reset your active plan or permanently delete your account.</p>`
     - Understated destructive rows (`.btn-danger-subtle.account-action-btn`):
       - `Reset Program` (`RotateCcw` + `ChevronRight`, calls `onOpenReset`)
       - `Delete Account` (`Trash2` + `ChevronRight`, calls `onOpenDeleteAccount`)

**Exact JSX Structure:**
```tsx
return (
  <div className="account-actions-stack">
    <SyncStatusBanner
      isSyncPending={isSyncPending}
      isSyncFailed={isSyncFailed}
      error={syncError}
      onRetrySync={onRetrySync}
    />

    {logoutError && (
      <div role="alert" className="alert-error account-logout-error">
        <span className="sync-banner-message">{logoutError}</span>
        <Button
          type="button"
          text="Retry"
          onClick={() => void handleLogoutClick()}
          disabled={isLoggingOut}
          className="button btn-secondary sync-banner-retry shrink-0"
        />
      </div>
    )}

    <section
      className="card account-section-card"
      aria-labelledby="account-actions-heading"
    >
      <h2 id="account-actions-heading" className="account-section-label">
        Account
      </h2>
      <div className="account-action-list">
        <Button
          type="button"
          onClick={() => void handleLogoutClick()}
          disabled={isLoggingOut}
          aria-busy={isLoggingOut}
          className="btn-secondary account-action-btn"
          text={
            <>
              <span className="account-action-main">
                {isLoggingOut ? (
                  <Loader2
                    className="animate-spin account-action-icon"
                    size={18}
                    aria-hidden="true"
                  />
                ) : (
                  <LogOut
                    className="account-action-icon"
                    size={18}
                    aria-hidden="true"
                  />
                )}
                <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
              </span>
              {!isLoggingOut && (
                <ChevronRight
                  className="account-action-trailing"
                  size={16}
                  aria-hidden="true"
                />
              )}
            </>
          }
        />
        <Button
          type="button"
          onClick={onOpenReport}
          className="btn-secondary account-action-btn"
          text={
            <>
              <span className="account-action-main">
                <Flag
                  className="account-action-icon"
                  size={18}
                  aria-hidden="true"
                />
                <span>File Report</span>
              </span>
              <ChevronRight
                className="account-action-trailing"
                size={16}
                aria-hidden="true"
              />
            </>
          }
        />
        <Button
          type="button"
          onClick={() =>
            window.open(PRIVACY_POLICY_URL, "_blank", "noopener,noreferrer")
          }
          className="btn-secondary account-action-btn"
          text={
            <>
              <span className="account-action-main">
                <Shield
                  className="account-action-icon"
                  size={18}
                  aria-hidden="true"
                />
                <span>Privacy Policy</span>
              </span>
              <ExternalLink
                className="account-action-trailing"
                size={16}
                aria-hidden="true"
              />
            </>
          }
        />
      </div>
    </section>

    <section
      className="card account-section-card danger-zone-card"
      aria-labelledby="danger-zone-heading"
    >
      <div className="danger-zone-header">
        <h2 id="danger-zone-heading" className="danger-zone-label">
          Danger Zone
        </h2>
        <p className="danger-zone-description">
          Reset your active plan or permanently delete your account.
        </p>
      </div>
      <div className="account-action-list">
        <Button
          type="button"
          onClick={onOpenReset}
          className="btn-danger-subtle account-action-btn"
          text={
            <>
              <span className="account-action-main">
                <RotateCcw
                  className="danger-action-icon"
                  size={18}
                  aria-hidden="true"
                />
                <span>Reset Program</span>
              </span>
              <ChevronRight
                className="danger-action-trailing"
                size={16}
                aria-hidden="true"
              />
            </>
          }
        />
        <Button
          type="button"
          onClick={onOpenDeleteAccount}
          className="btn-danger-subtle account-action-btn"
          text={
            <>
              <span className="account-action-main">
                <Trash2
                  className="danger-action-icon"
                  size={18}
                  aria-hidden="true"
                />
                <span>Delete Account</span>
              </span>
              <ChevronRight
                className="danger-action-trailing"
                size={16}
                aria-hidden="true"
              />
            </>
          }
        />
      </div>
    </section>
  </div>
);
```

---

### 3.6 `src/features/profile/ReportIssueModal.tsx`

- **Props signature, `handleClose`, `handleSubmit`, `mailto:` construction:** 100% unchanged.
- **Imports:** Replace `TextInput` with `TextArea` (`../../components/ui/TextArea`) and import `MAX_TEXT_INPUT_LENGTH` from `../../shared/inputLimits`.
- **Event type:** `ChangeEvent<HTMLTextAreaElement>`.

**Exact JSX Structure:**
```tsx
return (
  <Modal isOpen={isOpen} onClose={handleClose} title="File Report">
    <div className="report-modal-body">
      <p className="report-modal-intro">
        Describe the issue you are experiencing. This will open your default
        email client.
      </p>
      <TextArea
        label="Reason for report"
        placeholder="Describe what happened..."
        value={reportReason}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
          setReportReason(e.target.value)
        }
        rows={4}
        maxLength={MAX_TEXT_INPUT_LENGTH}
        showCounter
      />
      <div className="report-modal-actions">
        <Button
          type="button"
          text="Cancel"
          onClick={handleClose}
          className="btn-secondary report-modal-btn"
        />
        <Button
          type="button"
          text="Submit"
          onClick={handleSubmit}
          disabled={!reportReason.trim()}
          className="btn-primary report-modal-btn"
        />
      </div>
    </div>
  </Modal>
);
```

---

### 3.7 CSS Specification (`src/css/index.css`)

Add the following section to `src/css/index.css` **above** the final `@media (prefers-reduced-motion: reduce)` block, and add `.logs-toggle-chevron` to the reduced-motion transition reset at the bottom. All tokens come strictly from `src/css/utils.css`.

```css
/*
 * Shared Screen Header
 */
.screen-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
}

.screen-title {
  font-family: var(--font-display);
  font-size: 2.4rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--text-main);
}

/*
 * Logs Screen
 */
.logs-screen {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.logs-empty-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.8rem;
  padding: 3.2rem 2rem;
}

.logs-empty-emblem {
  width: 4.8rem;
  height: 4.8rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  margin-bottom: 0.4rem;
}

.logs-empty-title {
  font-family: var(--font-display);
  font-size: 1.7rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text-main);
}

.logs-empty-subtitle {
  font-size: 1.3rem;
  line-height: 1.5;
  color: var(--text-muted);
  max-width: 28rem;
}

.logs-list {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.logs-card {
  display: flex;
  flex-direction: column;
  padding: 1.8rem 2rem;
}

.logs-card-header {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid var(--border-subtle);
}

.logs-card-heading {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.logs-day-name {
  font-family: var(--font-display);
  font-size: 1.8rem;
  font-weight: 600;
  line-height: 1.25;
  color: var(--text-main);
}

.logs-day-focus {
  font-size: 1.3rem;
  font-weight: 500;
  line-height: 1.35;
  color: var(--text-muted);
}

.logs-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.logs-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  width: 100%;
  min-height: 4.4rem;
  margin-top: 0.4rem;
  padding: 0.8rem 0.2rem;
  border-radius: var(--radius-sm);
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-secondary);
  transition: color 0.15s ease;
}

.logs-toggle-btn:hover:not(:disabled) {
  color: var(--text-main);
}

.logs-toggle-chevron {
  color: var(--text-muted);
  flex-shrink: 0;
  transition:
    transform 0.18s ease,
    color 0.15s ease;
}

.logs-toggle-btn:hover:not(:disabled) .logs-toggle-chevron {
  color: var(--text-main);
}

.logs-toggle-chevron-expanded {
  transform: rotate(180deg);
}

.logs-details {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  margin-top: 0.4rem;
  padding-top: 1.4rem;
  border-top: 1px solid var(--border-subtle);
}

.logs-exercise {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.logs-exercise + .logs-exercise {
  padding-top: 1.2rem;
  border-top: 1px solid var(--border-subtle);
}

.logs-exercise-name {
  font-size: 1.4rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-main);
}

.logs-set-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.logs-set-row {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.25rem;
  font-weight: 500;
  line-height: 1.5;
  color: var(--text-secondary);
}

.logs-empty-sets {
  font-family: var(--font-mono);
  font-size: 1.2rem;
  line-height: 1.4;
  color: var(--text-muted);
}

/*
 * Profile Screen & Hero Card
 */
.profile-screen {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.profile-hero-card {
  display: flex;
  flex-direction: column;
  gap: 1.8rem;
}

.profile-hero-top {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1rem;
  padding-bottom: 1.8rem;
  border-bottom: 1px solid var(--border-subtle);
}

.profile-emblem {
  width: 5.6rem;
  height: 5.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: 12px;
}

.profile-goal-title {
  font-family: var(--font-display);
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  text-transform: capitalize;
  color: var(--text-main);
}

.profile-meta-pills {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.8rem;
}

.profile-meta-pill {
  text-transform: capitalize;
}

.profile-details-list {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.profile-detail-row {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.profile-detail-row + .profile-detail-row {
  padding-top: 1.2rem;
  border-top: 1px solid var(--border-subtle);
}

.profile-detail-label {
  font-family: var(--font-mono);
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.profile-detail-value {
  font-size: 1.4rem;
  font-weight: 500;
  line-height: 1.5;
  color: var(--text-main);
  overflow-wrap: break-word;
}

.profile-detail-value-cap {
  text-transform: capitalize;
}

.profile-detail-value-muted {
  color: var(--text-muted);
  font-weight: 400;
}

/*
 * Account Actions & Danger Zone
 */
.account-actions-stack {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.account-logout-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
}

.account-section-card {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.account-section-label {
  font-family: var(--font-mono);
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.account-action-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.account-action-btn {
  width: 100%;
  min-height: 4.8rem;
  justify-content: space-between;
  padding: 1.2rem 1.4rem;
  font-size: 1.4rem;
  font-weight: 600;
}

.account-action-main {
  display: inline-flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
}

.account-action-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.account-action-trailing {
  color: var(--text-muted);
  flex-shrink: 0;
}

.danger-zone-header {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.danger-zone-label {
  font-family: var(--font-mono);
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--danger);
}

.danger-zone-description {
  font-size: 1.3rem;
  line-height: 1.45;
  color: var(--text-muted);
}

.danger-action-icon,
.danger-action-trailing {
  color: var(--danger);
  flex-shrink: 0;
}

/*
 * Report Issue Modal
 */
.report-modal-body {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.report-modal-intro {
  font-size: 1.4rem;
  font-weight: 400;
  line-height: 1.5;
  color: var(--text-muted);
}

.report-modal-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
}

.report-modal-btn {
  flex: 1;
  font-size: 1.4rem;
  font-weight: 600;
}
```

And inside the bottom `@media (prefers-reduced-motion: reduce)` block in `src/css/index.css`:
```css
  .progress-bar::-webkit-progress-value,
  .rest-timer-ring-progress,
  .logs-toggle-chevron {
    transition: none;
  }
```

---

## 4. Acceptance Criteria

### Visual & Layout
1. **Logs Screen:**
   - Displays `Data Logs` in `.font-display` (`--text-main`) without all-caps shouting.
   - Empty state renders inside a uniform `1px solid var(--border-color)` matte `.card` with quiet emblem and `"No entries recorded"` copy.
   - Workout log cards replace `::` concatenation with a clean day title (`<h2>`) + muted focus subtitle (`<p>`) and render duration (`45 min`), exercise count (`2 exercises` / `1 exercise`), and localized date (when present) as separate `.badge.badge-muted` monospace pills.
   - Expand/collapse trigger is a full-width subtle row (`min-height: 4.4rem`) with a rotating `ChevronDown` icon and a `1px solid var(--border-subtle)` divider above expanded exercise logs.
   - Expanded set logs render in tabular monospace (`SET 1 · 185 lbs × 8`) and legacy scalar logs render as `3 sets · 8-10 reps · 115 lbs`.
2. **Profile Hero Card:**
   - Goal icon sits inside a quiet matte rounded-square emblem (`5.6rem × 5.6rem`, `--bg-elevated`, `1px solid var(--border-color)`, `12px` radius, zero glow).
   - Goal heading uses `.font-display` title case (`text-transform: capitalize`), with separate `.badge.badge-muted` pills for `level` and `days/week`.
   - `Equipment`, `Exclusions`, and `Priorities` render as clean `<dl>` key-value rows (muted uppercase monospace label on top, crisp `--text-main` value or muted fallback copy below) separated by `1px solid var(--border-subtle)` inside a uniform `1px` `.card`.
   - Null profile renders safely without `"undefined"` or `"null"` text and without empty pills/headings.
3. **Account Actions & Danger Zone:**
   - Oversized red `RESET SYSTEM` button is removed from the top of the stack.
   - Standard actions (`Logout`, `File Report`, `Privacy Policy`) are grouped into a uniform matte `Account` card using `.btn-secondary.account-action-btn` rows (`min-height: 4.8rem`).
   - Destructive actions (`Reset Program`, `Delete Account`) are separated into a quiet `Danger Zone` `.card` (uniform `1px solid var(--border-color)`) using `.btn-danger-subtle.account-action-btn` rows.
   - Sync pending (`role="status"`), sync failed (`role="alert"` + `Retry Sync`), logout pending (`aria-busy="true"`, disabled, `"Logging out..."`), and logout failed (`role="alert"` + `Retry`) states remain distinct and functional.
4. **Report Issue Modal:**
   - Uses reusable `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}` = `500`, `showCounter`) with visible `<label>` `"Reason for report"`.
   - Displays quiet right-aligned `{reportReason.length} / 500` monospace counter linked via `aria-describedby`, turning `--primary` at `>= 450` characters.
   - Submit remains disabled for blank/whitespace input, builds the same encoded `mailto:` link, and clears input/counter on Submit or Cancel.
5. **Design-System Compliance:**
   - Zero inline `style={{ ... }}`, zero hardcoded hex/rgb values outside `:root`, zero glow, zero colored card side rails, all interactive targets `>= 4.4rem`, Capacitor safe areas preserved.

### Accessibility
- All screens have proper heading hierarchy (`<h1>` screen title → `<h2>` card/section headings → `<h3>` exercise titles).
- All decorative icons have `aria-hidden="true"`.
- Logs toggle button uses `type="button"`, `aria-expanded`, and `aria-controls`.
- `Account` and `Danger Zone` sections use `aria-labelledby` landmarks.
- `ReportIssueModal` textarea has a programmatic `<label>` (`"Reason for report"`) and `aria-describedby` pointing to the live character counter.
- Chevron rotation respects `@media (prefers-reduced-motion: reduce)`.

### Verification Gates
- `npx eslint src api tests` exits `0`
- `npm run typecheck` exits `0`
- `npm test` exits `0`
- `npm run build` exits `0`
