# Red Proof — Phase 6 Group 2 (Auth Mode Switch & Declarative Onboarding Steps)

- **Run ID:** `phase-6-group-2-auth-mode-and-onboarding-steps-2026-11-28`
- **Command:** `npm test` (via `fitgen-dev-tools-tester.run_tests`)
- **Exit code:** `1`

## Summary

- **Test Files:** 3 failed | 37 passed (40)
- **Tests:** 3 failed | 709 passed (712)

## Failing Test Files

- failed: src/features/auth/AuthModeSwitch.test.jsx (0 tests ran; suite failed to resolve `./AuthModeSwitch` — not yet implemented)
- failed: src/features/auth/AuthModal.test.jsx (3 failed — mode-switch buttons omit `type="button"` under legacy `handleModeChange`)
- failed: src/features/onboarding/helpers/onboardingSteps.test.js (0 tests ran; suite failed to resolve `./onboardingSteps` — not yet implemented)

> Note: `src/features/onboarding/ProfileSetupForm.test.jsx` passed 14/14 (12 existing Phase 3 Group 4 & Phase 6 Group 1 tests untouched + 2 new Phase 6 Group 2 AC-5 tests).
> Note: `src/features/onboarding/helpers/handleNextStep.test.js` was removed prior to this Red Proof freeze per `spec.md` Section 2 (superseded by `src/features/onboarding/helpers/onboardingSteps.test.js`).

## Frozen Test Hashes

```text
frozen:
ce7db438edd0e8c5869747ac473ab8899495b6e0  src/features/auth/AuthModeSwitch.test.jsx
adbda157a2ca94626d7ddcd7684c319af8706603  src/features/auth/AuthModal.test.jsx
7df577ed0c0dc3e1036b502991631dfdf43c6ebe  src/features/onboarding/helpers/onboardingSteps.test.js
77850c5b2db3d24009fd2df6387a2ad4d3753512  src/features/onboarding/ProfileSetupForm.test.jsx
```
