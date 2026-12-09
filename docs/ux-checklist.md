# UX review checklist

A short list to cite in a review of a screen built with `@evocaslab/ui` ("UX checklist: keyboard, small screens ok").
Check each line on the real screen, not only in tests. The look rules are in [DESIGN.md](../DESIGN.md); the components
and their keys are in [components.md](components.md).

## Keyboard

- Every action works from the keyboard: Tab reaches it, Enter or Space runs it; drag, hover and right-click are only
  shortcuts for something a button also does.
- Focus is always visible (the focus ring is never removed) and moves in reading order.
- A shortcut key never fires while the user types: not in an input, textarea, select or contenteditable, and not with
  Ctrl, Alt or Meta unless that is the shortcut. Shortcuts are listed (`UiShortcutsHelp`) and named on their buttons
  (`aria-keyshortcuts`).

## Focus

- A dialog moves focus into itself (the first field, or the safe button of a risky action), keeps Tab inside, closes
  on Esc and returns focus to the control that opened it.
- After a delete, a navigation or a closed panel, focus lands somewhere sensible, never on `<body>`.

## Small screens

- At 375 px wide nothing scrolls sideways; tables and charts scroll inside their own box or switch to cards.
- Touch targets are at least 44 px; controls in a row share one height.
- Toolbars wrap; nothing important hides behind a hover.

## States

- Empty: says what is missing and what to do next ("No orders yet. Add one."), not a blank area.
- Loading: a skeleton or a busy region (`aria-busy`), never a layout jump when the data arrives.
- Error: says what failed and offers Try again; a form error names the field and keeps the typed values.

## Text and locale

- Long text (a long name, a 60-character word, a big number) wraps or ellipsizes with the full text available; it
  never breaks the layout.
- The `uk` locale: every string is translated (`missingShellText` is empty in the app's test), Ukrainian words are
  longer and still fit, plurals use the right form (`uiPlural`), dates and numbers use the locale.

## Dark mode

- Both themes are checked: contrast, borders, focus ring, charts and images (no white boxes on a dark page).

## Motion

- Under `prefers-reduced-motion` transitions and animations are off; nothing depends on an animation to make sense.
