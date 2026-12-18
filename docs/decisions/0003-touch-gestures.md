---
id: 0003-touch-gestures
status: accepted
date: 2026-12-18
reopen_when: a consuming app needs a swipe action on list rows, or a user test shows the drawer swipe fights the page scroll
---

# 0003: Touch gestures: swipe closes the shell drawer; no swipe on list rows yet

Status: accepted (backlog B-261206-polish-touch-gestures, part of the shared UI polish epic).

## Context

The library had one gesture: horizontal swipe in `UiSlideDeck` (`useSwipe`, `SwipeTracker`). The polish pass asked
which other touch gestures belong in the shared components. The rule for every gesture: it is a shortcut, never the
only way, so each one needs a keyboard equivalent that already works and a test for both.

## Considered options

| Option | Outcome |
| --- | --- |
| **Swipe the open shell drawer towards its edge to close it** (chosen) | the equivalents (Esc, the close button, the scrim) already exist; one direction only, no data is touched |
| Swipe on list rows (reveal or run a row action) | not now: see below |
| Swipe from the screen edge to open the drawer | rejected: it collides with the browser's own back and forward edge swipes, and the menu button is always visible |
| Swipe the same way in `UiNavDrawer` | later, on request: `UiAppShell` is the signed-in frame, `UiNavDrawer` is the bare variant |
| No gestures at all | rejected: a drawer on a phone that only closes by reaching the far button is the one place a swipe is expected |

## Decision

- `UiAppShell`: while the menu is the open off-canvas drawer, a horizontal drag on it towards the edge it came from
  (left for `side="start"`, right for `side="end"`, and flipped by the text direction) follows the finger and closes the
  drawer on a far or fast release. The close is `closeDrawer()`, the same path as Esc and the close button, so the focus
  returns to the menu button. A drag the other way, a short drag, and any drag on the wide rail do nothing.
  Vertical movement is left to the browser (`touch-action: pan-y` on the drawer), so the menu still scrolls. It builds
  on `useSwipe`; no new gesture code.
- No swipe on list rows. A row swipe hides an action nobody can discover, fights the horizontal scroll of a wide table,
  and tends to be wired to a destructive action. The keyboard and pointer equivalent that exists, `UiRowActions` (a
  menu) and `UiContextActions` (long press and the menu key), already serves touch. Reopen when an app has a concrete
  reversible action (archive, mark read) that it wants on a swipe: the row then gets an opt-in `swipeAction` that
  calls the same handler as the menu entry and never replaces it.

## Consequences

- Existing apps change in one way: on a phone, the open drawer can also be dismissed by a swipe. Nothing else moves; no
  prop, no new text.
- A sideways trackpad scroll over the open drawer also closes it (it goes through the same tracker); acceptable, since
  the drawer has no horizontal content.
- A drag that starts on a menu link moves the drawer and does not follow the link; a tap still does.
- Tested in `tests/appShell.test.ts` (swipe both sides, too short, wrong way, wide rail, Esc still closes).
