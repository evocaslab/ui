---
id: B-261128-relative-time-keyboard
status: todo
requested: 2026-11-28
area: components
priority: 0
size: s
---

# UiRelativeTime: show the exact time to keyboard and touch users

Found in the kit audit (R-2611282300-1053). `UiRelativeTime` renders "3 min ago" and puts the exact time only in a
`title`. A `title` shows on mouse hover alone: a keyboard or touch user, and most screen readers in browse mode, never
get the exact time. HQ `practices/accessibility.md` and `web-ux.md` (time display) ask for the exact time to be
reachable without a mouse.

Done when:

- The exact time reaches keyboard focus and touch (for example the shared `UiTooltip` on focus and long press, or a
  visually hidden text next to the relative one), and the `<time datetime>` stays.
- A Vitest test: focusing the element shows the exact time; axe stays clean.
- The demo page and `just demo-docs` are updated; CHANGELOG entry.
