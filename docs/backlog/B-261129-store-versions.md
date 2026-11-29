---
id: B-261129-store-versions
status: todo
requested: 2026-11-29
request: R-2611271219-ef21
area: components
size: s
priority: 8
depends_on: [B-261129-pins-store-and-toggle]
outcome: a server store can refuse a stale write of pins or saved views from another device, and the composables read again instead of losing the other change
---

# Optional `version` on `SavedViewsStore` and `PinsStore` writes

Build step 5 of [docs/design/pins-and-saved-views.md](../design/pins-and-saved-views.md) (question 4).

## Done when

- `write(…, version?)` may return `{ version }`; the composables keep the last version and pass it on the next write.
- A refused write (the store throws) reads the list again and sets `error`; a store without versions behaves as today.
- No breaking change for existing stores; CHANGELOG entry.

## Test list

- the version round-trips; a stale refusal re-reads; a store without versions is unchanged.
