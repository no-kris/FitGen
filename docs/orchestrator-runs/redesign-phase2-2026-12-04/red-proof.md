# Red Proof — Phase 2 (`redesign-phase2-2026-12-04`)

- **Command:** `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- **Exit code:** `1`
- **Test files:** 4 failed | 67 passed (71 total)
- **Tests:** 16 failed | 1067 passed (1083 total)

## Failing Test Files

- `failed: src/shared/inputLimits.test.ts (1 failed)` — `AssertionError: src/shared/inputLimits.ts must exist` (AC-B1)
- `failed: tests/api/_requestValidation.test.ts (1 failed)` — `AssertionError: src/shared/inputLimits.ts must exist` (AC-B2; AC-B3 `feedback` 1000-char acceptance already runs and passes)
- `failed: src/components/ui/TextArea.test.tsx (11 failed)` — `AssertionError: src/components/ui/TextArea.tsx must exist` (AC-T1 through AC-T6, zero CSS class assertions)
- `failed: src/components/layout/Layout.test.tsx (3 failed)` — `TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Plan"` (nav buttons still render `"PLAN"` / `"LOGS"` / `"PROFILE"`)

Every failure is a clean assertion written for `spec.md`; zero syntax errors, zero import errors, and zero unrelated failures.

## Frozen Test Hashes

`frozen:`

| Test File | SHA-1 (`git hash-object`) |
|---|---|
| `src/shared/inputLimits.test.ts` | `04283a571ef56d01866add6e2a4f6e5232ca9b26` |
| `tests/api/_requestValidation.test.ts` | `31e0b6254f53fc4892926d489a56877fb01248fe` |
| `src/components/ui/TextArea.test.tsx` | `350d7dbcd914fda739bb946e733e96dc2ff6c424` |
| `src/components/layout/Layout.test.tsx` | `5d23b5263b5c5af9a91d4a256514fe22508bbd52` |

```text
HANDOFF
phase: 2
from: tester
to: orchestrator
status: done
files: src/shared/inputLimits.test.ts, tests/api/_requestValidation.test.ts, src/components/ui/TextArea.test.tsx, src/components/layout/Layout.test.tsx, docs/orchestrator-runs/redesign-phase2-2026-12-04/red-proof.md
contract: Frozen Red tests cover AC-B1 (MAX_TEXT_INPUT_LENGTH === 500 safe integer), AC-B2 (strict/lenient optional profile text 500 accepted / 501 rejected using MAX_TEXT_INPUT_LENGTH), AC-B3 (validateGenerateWeekBody accepts 1000-char feedback and rejects 1001), AC-T1..AC-T6 (TextArea defaults rows=4 & maxLength=500, native prop forwarding, label/id linkage, counter omitted by default, counter text + aria-describedby merging, data-near-limit strictly at >=90%, zero inline styles, zero CSS class assertions), and Layout title-case nav labels ("Plan", "Logs", "Profile").
evidence: run_tests (npm test) -> exit 1 (4 failed | 67 passed files; 16 failed | 1067 passed tests; all failures clean spec assertions); git_hash_object -> 04283a571ef56d01866add6e2a4f6e5232ca9b26 (src/shared/inputLimits.test.ts), 31e0b6254f53fc4892926d489a56877fb01248fe (tests/api/_requestValidation.test.ts), 350d7dbcd914fda739bb946e733e96dc2ff6c424 (src/components/ui/TextArea.test.tsx), 5d23b5263b5c5af9a91d4a256514fe22508bbd52 (src/components/layout/Layout.test.tsx)
open: implementer must create src/shared/inputLimits.ts, update api/_requestFieldValidators.ts, create src/components/ui/TextArea.tsx, update src/components/layout/Layout.tsx nav labels to title case, and update src/components/ui/Modal.tsx markup per spec.md
```
