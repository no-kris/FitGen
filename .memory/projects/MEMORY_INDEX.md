# Memory Index

Index of everything under `.memory/`. Read this first, then open only what the
task needs. Entries are newest first within each section.

## Read order for a new session

1. `.memory/SCOPE.md` - the rules for this memory
2. this file - what exists
3. `.memory/knowledge/coding-standards.md` - before touching code
4. `.memory/knowledge/design-system.md` - before designing or styling UI
5. `.memory/knowledge/testing.md` - before adding or changing tests

## Knowledge

| Path | Covers | Status | Updated |
| --- | --- | --- | --- |
| `knowledge/coding-standards.md` | Style, domain contract, Definition of Done, refactor protocol | active | 2026-12-04 |
| `knowledge/design-system.md` | CSS tokens, typography scale, utility/component classes, Capacitor safe areas | active | 2026-11-27 |
| `knowledge/testing.md` | Runner, layout, lean suites, required cases, isolation, CI | active | 2026-11-27 |

## Projects

| Path | Covers | Status | Updated |
| --- | --- | --- | --- |
| `projects/` | _(no project entries yet)_ | - | - |

## Decisions

| ID | Title | Status | Date |
| --- | --- | --- | --- |
| [ADR-001](decisions/001-file-deletions-handled-by-human.md) | File deletions handled by human or primary agent | active | 2026-12-03 |

## References

| Path | Covers | Status | Updated |
| --- | --- | --- | --- |
| `references/shared-utilities.md` | Existing reusable helpers in `src/utils/` and `src/shared/` (incl. `getErrorMessage`) | active | 2026-12-04 |

## How to add an entry

1. Create the file with the front matter defined in `SCOPE.md`.
2. Add one row to the matching section above.
3. If it replaces something, mark the old entry `superseded` and link the successor.
