---
id: B-261129-integrity-counts-expect-poll
status: todo
requested: 2026-11-29
area: tooling
priority: -5
size: s
---

# The gate-integrity check does not count `expect.poll(` as an assertion

`scripts/quality/check_gate_integrity.py` matches assertions with `\bexpect\(`, so turning a one-shot
`expect(x).toBe(y)` into `await expect.poll(() => x).toBe(y)` (the fix for a read taken too early) reads as an
assertion removed. B-261129-e2e-flaky-under-load needed a `Gate-change:` line for four such conversions, which
dilutes what that line means.

**Done when.** The pattern also counts `expect.poll(` and `expect.soft(` (and Vitest's `expect.element(` if used),
a test in `tests/` shows that a poll conversion nets zero, and the script's origin (vendored from HQ or local) gets
the same change.
