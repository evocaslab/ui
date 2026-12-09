---
id: B-261126-visual-dark-user-menu-flaky
status: blocked
requested: 2026-11-26
request: R-2611260523-fcbb
area: quality
size: s
priority: -5
outcome: the visual screenshot tier never fails a ship that changes no UI
---

# Visual: "visual, dark › user-menu" screenshot flakes under gate load

While shipping `test/use-list-properties` (tests and docs only, no UI change) on 2026-11-26, the gate failed once on
`e2e/visual.spec.ts` "visual, dark › user-menu matches the baseline": 20 446 pixels (5 % of the image) differed from
`user-menu-dark-linux.png`. Run alone, `pnpm exec playwright test e2e/visual.spec.ts -g "user-menu" --repeat-each 3`
passed 9 of 9. The phone-width dark flake was a different cause (fixed on main by waiting on the app root by locator),
so this one is still open.

Likely: the dark theme switch or the menu's open transition has not settled when the screenshot is taken while the
machine is loaded.

## Done when

- The cause is named from the diff image of a failing run (keep `test-results/` of one), the test waits for the settled
  state (theme applied, menu transition finished, or `animations: "disabled"`), and
  `pnpm exec playwright test e2e/visual.spec.ts --repeat-each 5` passes under gate load.

## Update 2026-11-26

Not reproduced: `-g "user-menu" --repeat-each 15 --workers 6` on a loaded machine passed 45 of 45, and no diff image
of the failing run survived. The expect timeout is 30 s, so the screenshot retries waited out any transient state: the
diff was stable (a missing font or theme, not a transition). The test now waits for `v-theme--dark` on the app root
(not on any element) and for `document.fonts.ready`; the full visual spec passed 186 of 186 with them. The item stays
open, priority lowered, until a failure gives a diff image: on the next failure, copy its `test-results/` folder
before another run wipes it. The same day's phone-width flake came from two Playwright runs in one checkout sharing
`demo/dist/` (AGENTS.md note); check whether that happened here too.

## Progress

- 2026-11-26 (R-2611260912-73b0): still not reproduced. With the load average around 25, the visual and phone-width
  specs ran 5 times with 16 workers, about 2 175 shots in all, with no screenshot diff. The only failure was a
  `net::ERR_NETWORK_CHANGED` host blip. A second Playwright run rebuilding `dist-demo/` in the same checkout gives a
  blank page (`.v-main` times out), not a 5 % diff, so that cause is ruled out. Hardened further: both specs open
  through `openStyled` (`e2e/styled.ts`: a styled root, one reload otherwise). The dark switch waits for the root's
  painted background (`rgb(18, 18, 18)`), not only its class. The visual spec keeps a trace on failure
  (`retain-on-failure`). Left: the cause, from the trace and diff image of the next failure.
- 2026-11-26 (R-2611261226-1f8d): blocked on an event, not on work. Two more full gates (the list-engine ship and its
  re-ship) ran the visual spec with no user-menu diff; the one visual failure there was `dashboard-parts`, an intended
  baseline change. The item bounced three claim-release cycles with nothing to do, so it waits as `blocked` until a
  gate fails on `user-menu` again: then copy that run's `test-results/` (trace and diff image), set `todo` and pick it.
