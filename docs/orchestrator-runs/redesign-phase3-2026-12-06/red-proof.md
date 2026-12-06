# Red Proof — redesign-phase3-2026-12-06

- **Command:** `npm test` (via `fitgen-dev-tools-tester:run_tests`)
- **Exit code:** `1`
- **Summary:**
  - Test Files: `2 failed | 69 passed (71)`
  - Tests: `6 failed | 1078 passed (1084)`

## Failing Files

failed: src/features/auth/AuthModal.test.tsx (4 failed)
failed: src/features/onboarding/ProfileSetupForm.test.tsx (2 failed)

### Failure Breakdown

1. `src/features/auth/AuthModal.test.tsx` (4 failed): Case-sensitive label queries `"Email"` and `"Password"` fail cleanly against current `"EMAIL"` / `"PASSWORD"` labels in `AuthModal.tsx`.
2. `src/features/onboarding/ProfileSetupForm.test.tsx` (2 failed):
   - Native `<progress>` (`role="progressbar"`) not yet rendered in `ProfileSetupForm.tsx`.
   - Step 7 (`Constraints`) renders `INPUT` instead of `TEXTAREA` (`rows={4}`, `maxLength={500}`, live counter via `aria-describedby`).

## Frozen Test Files

frozen:
| File | SHA-1 (`git hash-object`) |
| :--- | :--- |
| `src/features/auth/AuthModal.test.tsx` | `3191b610716bfcf8a51db74449f602cfc97aa473` |
| `src/features/onboarding/ProfileSetupForm.test.tsx` | `43cd81ae56baf72b26138a61de039e2580946251` |
