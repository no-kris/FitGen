# Red Proof — `phase-6-group-1-context-split-and-view-registry-2026-11-27`

## Test Run Summary

- **Command:** `npm test` (via `fitgen-dev-tools-tester:run_tests`)
- **Exit Code:** `1`
- **Test Files:** `12 failed | 26 passed (38)`
- **Tests:** `594 passed (594)` (all 12 failing suites fail at module resolution because the spec's new modules `src/context/AuthContext.js`, `src/context/DataContext.js`, and `src/views.js` have not been created yet; 0 syntax errors; 0 unrelated failures)

## Failing Test Files

- `failed: src/App.test.jsx (1 suite failed — missing ./context/AuthContext, ./context/DataContext, ./views)`
- `failed: src/components/layout/Layout.test.jsx (1 suite failed — missing ../../context/DataContext, ../../views)`
- `failed: src/components/screens/LogsScreen.test.jsx (1 suite failed — missing ../../context/DataContext)`
- `failed: src/components/screens/ProfileScreen.test.jsx (1 suite failed — missing ../../context/AuthContext, ../../context/DataContext)`
- `failed: src/context/AuthContext.test.jsx (1 suite failed — missing ./AuthContext)`
- `failed: src/context/DataContext.test.jsx (1 suite failed — missing ./DataContext)`
- `failed: src/features/dashboard/PlanDashboard.test.jsx (1 suite failed — missing ../../context/AuthContext, ../../context/DataContext)`
- `failed: src/features/onboarding/ProfileSetupForm.test.jsx (1 suite failed — missing ../../context/AuthContext, ../../context/DataContext)`
- `failed: src/features/onboarding/WelcomeScreen.test.jsx (1 suite failed — missing ../../context/AuthContext)`
- `failed: src/features/workout/ActiveWorkout.test.jsx (1 suite failed — missing ../../context/AuthContext, ../../context/DataContext)`
- `failed: src/hooks/useWorkout.test.jsx (1 suite failed — missing ../context/AuthContext, ../context/DataContext)`
- `failed: src/views.test.js (1 suite failed — missing ./views)`

## Frozen Test Files

```text
frozen:
37d684713c84ec0154a811d0d15b472d3204f22a  src/context/AuthContext.test.jsx
52b893c7abadd13ca0fe0d3ccb5ae16898254b87  src/context/DataContext.test.jsx
fe3282c43e43823505c1bb679a1d00e45821065b  src/views.test.js
9d5e02751c14eba0f6ab3ad58c1c49ab3ab9600b  src/App.test.jsx
8ac75fe47cd9da64cb08e3afba827dc61624a2d6  src/components/layout/Layout.test.jsx
5613e337f819404eaec3a4a62b145b7461fd603f  src/components/screens/LogsScreen.test.jsx
93566f254efc4bba836e36ce8015515f6f410edf  src/components/screens/ProfileScreen.test.jsx
092e1c31ec7ae2a911cbeba6140dedaeb033b616  src/features/dashboard/PlanDashboard.test.jsx
9906003450c1f4823116a0bcb2095bd36e6bbd10  src/features/onboarding/ProfileSetupForm.test.jsx
aa689cf72ce00b94b58038d57e9f5ac7a6fdcd39  src/features/onboarding/WelcomeScreen.test.jsx
0b7916bf63bb08a4c1764d440be8476b48fed0ee  src/features/workout/ActiveWorkout.test.jsx
ea71d9f147ccf94189a6b26b8b0554d539ee0780  src/hooks/useWorkout.test.jsx
```
