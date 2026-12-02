# Red Proof — `phase1-group2-dedup-helpers-2026-11-29`

- command: `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- exitCode: 1
- summary: Test Files 3 failed | 46 passed (49); Tests 81 failed | 815 passed (896)

## Failing Test Files

failed: src/shared/validation.test.js (39 failed)
failed: src/shared/parseRestSeconds.test.js (30 failed)
failed: src/shared/formatRetryWait.test.js (12 failed)

All 81 failures are clean Vitest `AssertionError` failures against the unimplemented `src/shared/*.js` modules and remaining consumer duplicates (no syntax errors, no unhandled import errors, and all 46 existing test files pass with 0 regressions).

## Frozen Test Files

frozen:
| sha1 | path |
| --- | --- |
| `4d6af5472c154391449acd60b908a3b88a581595` | `src/shared/validation.test.js` |
| `9b9524cf0947d54c8f7c246792cc2f1879329125` | `src/shared/parseRestSeconds.test.js` |
| `824da6bed8fee01736cd141754610cbd01d7cb85` | `src/shared/formatRetryWait.test.js` |
