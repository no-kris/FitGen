# Red Proof — `phase5-group2-api-validation-prompts-ts-2026-12-04`

- **Command:** `npm test` (via `fitgen-dev-tools-tester:run_tests`)
- **Exit Code:** `1`
- **Summary:** Test Files: `6 failed | 62 passed (68)` · Tests: `27 failed | 1038 passed (1065)`
- **Failure Verification:** All 27 failures are clean assertion failures proving that the Stage 4/5 split `.ts` modules (`api/_promptFormatters.ts`, `api/_prompts.ts`, `api/_validatePlanOptions.ts`, `api/_validatePlanWeek.ts`, `api/_validatePlan.ts`, `api/_requestFieldValidators.ts`, `api/_validateGenerateWeekBody.ts`, `api/_requestValidation.ts`) do not exist yet and the legacy `.js` files have not yet been removed. Zero syntax, transform, or collection errors occurred.

## Failing Test Files

failed: tests/api/_promptFormatters.test.ts (12 failed)
failed: tests/api/_requestValidation.test.ts (7 failed)
failed: tests/api/_validatePlanHelpers.test.ts (5 failed)
failed: tests/api/_prompts.test.js (1 failed)
failed: tests/api/_validatePlan.test.js (1 failed)
failed: src/shared/formatRetryWait.test.js (1 failed)

## Frozen Test File Hashes

frozen:
| File | SHA-1 (`git hash-object`) |
| --- | --- |
| `tests/api/_prompts.test.js` | `1846a99ef97aa718039d43b46c611612b136a28c` |
| `tests/api/_validatePlan.test.js` | `cf08b07502fadf5fcf164489fbad9b24037b1cca` |
| `src/shared/formatRetryWait.test.js` | `712024bae947a16235afa847a683afa101c86a1b` |
| `tests/api/_promptFormatters.test.ts` | `ad08c0e12a84ef211975f786f66bf1621b88dfdb` |
| `tests/api/_validatePlanHelpers.test.ts` | `1aec2d251d9456a49a17a1dcee0fdb3fa1899dbe` |
| `tests/api/_requestValidation.test.ts` | `7bb5a385d26429a22d1600d56f278b05d9714372` |

### Human-Authorized Hygiene Amendment
- `tests/api/_requestValidation.test.ts`: re-frozen from `dacd0b4dc791829e16168e9aad663abb473a55cf` → `7bb5a385d26429a22d1600d56f278b05d9714372` after human-authorized 1-line TypeScript narrowing fix on line 225 (`if (!invalid.ok)` → `if (invalid.ok === false)`) required for `tsc --noEmit` discriminated-union narrowing under `strict: false` (zero assertion or behavioral changes).
