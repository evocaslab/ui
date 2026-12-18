# claude/polish-touch-gestures

Backlog item B-261206-polish-touch-gestures (in HQ): which touch gestures to add.

## What changed

- `UiAppShell`: a swipe on the open drawer towards its edge closes it (Esc, the close button and the scrim still do).
- Decision [0003](../decisions/0003-touch-gestures.md): no swipe on list rows yet, no edge swipe to open.

## Tests

`tests/appShell.test.ts`: swipe on both sides, too short, wrong way, wide rail, Esc still closes.
