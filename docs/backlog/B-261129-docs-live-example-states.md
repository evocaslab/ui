---
id: B-261129-docs-live-example-states
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: docs
priority: 1
size: m
---

# Docs site: live examples for every component state

Every `Ui*` export already has one live example. Many have states that no example shows (busy, error, disabled,
empty, long text). Add the missing state examples and a check that keeps the coverage.

## Done when

- `demo/registry.ts` lists the states each component supports; `tests/demo.test.ts` fails when a listed state has no
  example in `demo/examples/`.
- Examples added for the states missing today; `just demo-docs` regenerated `docs/examples.md`.
- Each new example passes axe, the worst-case and phone-width specs; visual baselines regenerated.
- `just q-check` passes.

## Progress
