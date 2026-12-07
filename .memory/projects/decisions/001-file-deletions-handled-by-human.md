---
status: active
updated: 2026-12-03
source: decided
---

# ADR-001: Required File Deletions Are Handled by the Human or Primary Agent

## Context

Subagents have no built-in `delete_file` tool, and their scoped MCP servers (`fitgen-dev-tools-<role>`) do not expose file deletion. When sandboxed `run_command` is unavailable or fails (for example, during CLI binary updates or sandbox restrictions), subagents cannot delete legacy files (such as `.jsx` files replaced by `.tsx` conversions) on their own.

## Decision

Any required file deletions during an agent run are handled by the human — who either deletes the files directly or authorizes the primary agent to delete them.

## Protocol for Subagents and Orchestrator

1. **Do not fail or panic on inability to delete a file.** Complete all file creations and edits within your role's scope first.
2. **Report pending deletions clearly in `HANDOFF`.** List the exact repo-relative paths that still need to be deleted (e.g., legacy `.jsx` files superseded by newly created `.tsx` files) in the `open` / `files` notes of your `HANDOFF` block.
3. **Orchestrator coordinates deletion with the primary agent / human** before advancing to downstream checks (`tester` red/green proof, `verifier` lint/typecheck/build, `reviewer` audit) that require the superseded files to be gone.
4. **Never work around missing deletion tools** by trying to bypass sandbox/role restrictions or emptying files without removing them unless explicitly instructed.
