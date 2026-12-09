---
id: B-261126-list-filter-builder
status: later
requested: 2026-11-24
request: R-2611241643-6edf
area: components
size: l
priority: -10
outcome: a list can filter by any combination of conditions when quick filters and is / is not are not enough
---

# List engine: filter builder

Step 6 of `B-261124-list-engine-ux-features` (closed 2026-11-26 with the other steps landed), kept optional: build it
only when an app asks, because quick filters, is / is not, counts and "none" cover the common cases.

## Done when

- Add a condition (field, operator, value), AND of rows, kept in the URL and in saved views.
- Text, number, date and enum operators; unit-tested serialisation; axe and keyboard tests; demo and `just demo-docs`.

## Open

- Which app asks first, and whether it needs OR groups (default: AND only).

## Research 2026-11-26

Set to `later`: no app runs on `useList` yet (HQ web pins v0.35.0 and its adoption item
`B-261123-hq-web-adopt-list-engine` is still open; another app's is an idea). Move it back to `todo` when an adopting app
asks for conditions that quick filters and is / is not cannot express.
