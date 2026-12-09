---
id: B-261105-sync-status-badge
status: later
requested: 2026-11-05
changed: 2026-11-26
area: product
size: s
priority: -5
---

# ui: sync status badge (not signed in, n changes waiting, synced)

Found while auditing where Optiomni hand-rolls what `ui` could own (HQ request R-2611051120-7c37). The header shows "Not signed in" or "2 changes waiting" next to the page title; tapping it opens sign-in or the sync details. Optiomni builds it itself from the outbox count and the session. Wanted in `ui`: a `UiSyncBadge` with `state` (`local` | `waiting` | `syncing` | `synced` | `failed`), a `count`, positive copy for each state and a click event, so every offline-first app in the family shows sync the same way.

Where it lives now: optiomni `web/src/App.vue` header, `web/src/sync/SyncProgress.vue`.

## Research (2026-11-26, R-2611260912-1084)

- **Premise holds, but for one app only.** A search of every registry clone for an outbox, `pendingCount` or a sync
  status finds only `evocaslab/optiomni`. [docs/boundaries.md](../boundaries.md) says a need only one app has stays in
  that app until a second app wants it, so this waits: `later`, not `todo`.
- **The real state set is bigger than the five above.** Optiomni's `web/src/sync/reach.ts` `syncStatus()` derives one
  of nine: `checking | signedOut | syncing | expired | offline | failed | refused | pending | synced`, from
  `signedIn`, `checkingServer`, `syncing`, the last round's `reason`, and the `refused` and `pending` counts. The
  derivation (a pure function) belongs with the badge, since it guarantees that a stale spinner cannot outlive its request.
- **Overlap in `ui`:** `UiOfflineBanner` (browser offline) and `useOnline` already cover the connection part; the
  badge would add the session and outbox parts and should reuse `useShellText` for its copy.

Pick it up when a second offline-first app (one with a local outbox) adopts `ui`. Then:

**Done when.**

- `UiSyncBadge` (a button) shows each of the nine states with positive copy from the shell text, `count` in
  `pending`/`refused`, and emits `click`; `syncStatus()` is exported as a pure helper.
- The status change is announced politely (a `role=status` region, as `UiOfflineBanner` does), and the `syncing` state
  has no animation under reduced motion.
- Optiomni's header chip is replaced by it (a `review` item in optiomni), and its `reach.ts` `syncStatus` is removed.

Test list: one component test per state (label + count), click emits, axe, keyboard (Enter/Space activate), the
announce region always in the page, a property test of `syncStatus()` precedence.

## Progress

Proposed by an Optiomni session; no work started in `ui`. Research pass 2026-11-26: parked as `later` (one consumer).
