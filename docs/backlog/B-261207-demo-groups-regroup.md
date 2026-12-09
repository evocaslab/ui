---
id: B-261207-demo-groups-regroup
status: todo
requested: 2026-12-07
area: docs
priority: 4
size: s
---

# Demo groups: split "Feedback" and give the security pieces their own group

From `docs/improvements-ranked.md` (rows 2 and 3). "Feedback" holds 13 pages and "Forms and inputs" 13; a banner is
found among tooltips and error pages, and `credentials`, `second-factor`, `recovery-codes`, `totp-setup`,
`new-password` and `security-panel` sit beside plain fields. Not breaking: groups only order the demo and the docs.

## Done when

- `DemoGroup` in `demo/registry.ts` has "Notices and status" and "Help and guidance" in place of "Feedback", and
  "Account and security" for the six pieces above; every page keeps its slug.
- `just demo-docs` is run; `tests/demo.test.ts` passes; the visual baselines are untouched (slugs unchanged).
