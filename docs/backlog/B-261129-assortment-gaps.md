---
id: B-261129-assortment-gaps
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: components
priority: 3
size: s
---

# Assortment gap list: what the apps build locally that ui lacks

A grep of the managed apps' Vue code (2026-11-29) for local components found two kinds of gaps. Write them into
`docs/assortment-gaps.md` (apps named generically, no client app names), check each against
[docs/boundaries.md](../boundaries.md) (a need only one app has stays in that app), and file one item per real gap.

Seen in two or more apps, no ui counterpart:

- stale-tab notice (a snackbar when the tab's data is older than the server's);
- account security panel (factors, sessions, recovery in one page section);
- filtered-overview hint ("filters hide N items, clear");
- example / sample-data dialog.

Seen in one app only (stay in the app unless a second app needs them): CSV import dialog and tools, import help,
email-verify prompt, change-email dialog, typed confirm-delete dialog, notices list.

Already in ui but apps keep local copies (adoption work, not assortment; one adoption item per app, in that app):
about dialog, date and time fields, step-up dialog, confirm dialog, relative time, refresh button, recovery codes,
password field, page header, offline banner, details dialog, command palette, server-older notice, update prompt,
TOTP setup, language switch, brand mark, account menu, nav item, second-factor enrol banner.

## Done when

- `docs/assortment-gaps.md` exists with the three lists above, each entry with the apps (generic) and a decision:
  build in ui, stay in the app, or adopt.
- Each "build in ui" entry has its own backlog item with Done-when lines and a test list (TDD rule in AGENTS.md).
- Each "adopt" entry is a `review` item for the app's repo, filed in HQ.

## Progress
