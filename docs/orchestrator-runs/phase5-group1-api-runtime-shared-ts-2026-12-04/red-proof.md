# Red Proof — `phase5-group1-api-runtime-shared-ts-2026-12-04`

- **Command:** `npm test` (via `fitgen-dev-tools-tester` MCP `run_tests`)
- **Exit Code:** `1`
- **Test Files:** `10 failed | 55 passed (65)`
- **Tests:** `37 failed | 1001 passed (1038)`
- **Spec:** `docs/orchestrator-runs/phase5-group1-api-runtime-shared-ts-2026-12-04/spec.md`

## Failing Test Files

All 37 failures are clean red-phase assertions expecting the Group 1 `.ts` modules to exist and replace their `.js` predecessors (zero syntax errors, zero import/collection crashes, zero unrelated failures). `tests/api/_prompts.test.js` and `tests/api/_validatePlan.test.js` were migrated to extensionless Vitest static imports and pass as specified in Section 6.1 (Group 2 `.js` modules stay `.js`).

- `failed: src/shared/formatRetryWait.test.js (3 failed)`
- `failed: src/shared/validation.test.js (1 failed)`
- `failed: tests/api/_aiClient.test.ts (8 failed)`
- `failed: tests/api/_extractJsonFromText.test.js (1 failed)`
- `failed: tests/api/_firebaseAuth.test.ts (10 failed)`
- `failed: tests/api/_rateLimit.test.js (1 failed)`
- `failed: tests/api/_rateLimitConfig.test.ts (10 failed)`
- `failed: tests/api/_utils.test.js (1 failed)`
- `failed: tests/api/generatePlan.test.js (1 failed)`
- `failed: tests/api/generateWeek.test.js (1 failed)`

## Frozen Test File Hashes

`frozen:`

| Test File | SHA-1 (`git hash-object`) |
| --- | --- |
| `src/shared/formatRetryWait.test.js` | `dcbbaa62d7a45e235f8a32d55b8691d122fc0f31` |
| `src/shared/validation.test.js` | `d9a18cf152bc3ffd873d7e6a062de74f67b41da5` |
| `tests/api/_aiClient.test.ts` | `66bd374017feab954cee8f3988b36e424804ff42` |
| `tests/api/_extractJsonFromText.test.js` | `b9f97adb73d374c93ad1dc38be23341b45c193a6` |
| `tests/api/_firebaseAuth.test.ts` | `fd929f0c82cc535894792eaaba737da2ef037005` |
| `tests/api/_prompts.test.js` | `05ee15f44b547b2c3503556cf8de0c1118d3d740` |
| `tests/api/_rateLimit.test.js` | `b8138e7a76faac0f067413d4956e42acc28a5cfd` |
| `tests/api/_rateLimitConfig.test.ts` | `bc4a2d24eec28dfcde11ea72eda0a37edc9b2d99` |
| `tests/api/_utils.test.js` | `31c02a6c4137e5b482a050a50d8a973050993a82` |
| `tests/api/_validatePlan.test.js` | `6dcba22017b28565e791552b0c4cefdde4aa3a43` |
| `tests/api/generatePlan.test.js` | `3ad279b8a1dd11a70ba0cd79f1f9a87c2f9f6de7` |
| `tests/api/generateWeek.test.js` | `93033a085e640b19af59ce9ffe04ed978f98e939` |

```text
HANDOFF
phase: 3
from: tester
to: orchestrator
status: done
files: docs/orchestrator-runs/phase5-group1-api-runtime-shared-ts-2026-12-04/red-proof.md, src/shared/formatRetryWait.test.js, src/shared/validation.test.js, tests/api/_aiClient.test.ts, tests/api/_extractJsonFromText.test.js, tests/api/_firebaseAuth.test.ts, tests/api/_prompts.test.js, tests/api/_rateLimit.test.js, tests/api/_rateLimitConfig.test.ts, tests/api/_utils.test.js, tests/api/_validatePlan.test.js, tests/api/generatePlan.test.js, tests/api/generateWeek.test.js
contract: All 12 test files are frozen with SHA-1 hashes recorded in red-proof.md. Implementer MUST NOT edit any test files. Implementer must satisfy all 37 red assertions by migrating src/shared/*.js and thin src/utils/*.js re-exports to .ts (zero-import, Edge-safe), splitting api/_rateLimit.js -> api/_rateLimitConfig.ts + api/_rateLimit.ts and api/_utils.js -> api/_firebaseAuth.ts + api/_utils.ts (preserving all exports and re-exported function references), converting api/_aiClient.js, api/_extractJsonFromText.js, api/generatePlan.js, and api/generateWeek.js to .ts (deleting replaced .js files), and updating ../src/shared/*.js import specifiers to extensionless in Group 2 api/{_validatePlan,_requestValidation,_prompts}.js and src/services/api/httpRetry.ts.
evidence: run_tests -> exitCode 1 (Test Files: 10 failed | 55 passed (65); Tests: 37 failed | 1001 passed (1038)); git_hash_object -> exitCode 0 (12 frozen test file hashes recorded); git_status_diff (status) -> exitCode 0 (only test files + run artifacts modified/created, zero production edits)
open: orchestrator (dispatch implementer for Stage 5)
```
