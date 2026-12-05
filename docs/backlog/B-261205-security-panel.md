---
id: B-261205-security-panel
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: components
priority: 2
size: m
depends_on: B-261204-user-panel-v2
outcome: a `UiSecurityPanel` that lays out sign-in factors, sessions and recovery codes as one settings section
---

# UiSecurityPanel

From [assortment-gaps](../assortment-gaps.md): two apps build the same account-security section from the parts `ui`
already has. Check [B-261204-user-panel-v2](B-261204-user-panel-v2.md) first: if the user panel already hosts it, fold
this item into that one.

## Done when

- `UiSecurityPanel` composes `UiSettingsCard` sections with slots `factors`, `sessions` and `recovery` (defaults:
  `UiCredentialList`, a sessions list, `UiRecoveryCodes`), takes data as props and emits events; it never fetches.
- A section without data shows an empty state, not a blank card; the second-factor banner shows above when required.
- Catalog entry and example (`just demo-docs`), CHANGELOG entry, export in `src/index.ts` and `demo/registry.ts`.

## Tests

Each slot renders and can be replaced; empty states; events bubble from the parts; keyboard order follows the visual
order; axe; phone width (`e2e/worst-case.spec.ts`).
