---
status: active
updated: 2026-12-04
source: decided
---

# ADR-006: Skip `tester` Role for Pure UI & Theme Refactors

## Context

The default multi-agent workflow requires `tester` to write failing TDD red tests (Stages 3–4) before implementation and verify frozen test hashes (Stage 7) afterward. For purely cosmetic or UI-theme refactors (colors, spacing, typography, radii, layout polish, CSS tokens), running `tester` red-first forces brittle jsdom assertions on CSS classes or visual markup that add test bloat without protecting real behavior. Meanwhile, `verifier` already runs the full `npm test` suite alongside lint, typecheck, and build.

## Decision

The `tester` role is **not required** for UI-themed / pure-appearance refactors that do not change application behavior, state management, data shapes, hooks, or API contracts.

## Protocol & Boundaries

1. **Skip `tester` (Stages 3, 4, and 7)** on pure visual/CSS refactors — route through `ui` → Human Gate → `styler` (+ `implementer` if JSX markup/classes or font imports change) → `verifier` → `reviewer`.
2. **Regression safety still holds:** `verifier` runs the full `npm test` suite, `npx eslint src api tests`, `npm run typecheck`, and `npm run build` on every UI refactor round.
3. **Never write CSS/class-name unit tests:** Do not add jsdom tests asserting class names, colors, spacing, or inline styling just to satisfy a red gate.
4. **Narrow exception (intentional copy or ARIA changes):** Invoke `tester` *only* when an approved UI spec intentionally changes tested copy, labels, or accessible roles/attributes already asserted by existing tests — and limit `tester` strictly to updating those existing assertions (or verifying explicit functional input attributes like `maxLength`).
5. **Visual verification belongs to the browser/simulator:** Confirm visual appearance on mobile viewports (`390×844`, `375×667`) and iOS Simulator rather than jsdom.
