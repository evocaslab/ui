---
id: B-261128-forced-colours-more-pages
status: todo
requested: 2026-11-28
area: quality
priority: -5
size: s
---

# Forced colours: browser checks for the remaining selected states

Found in the kit audit (R-2611282300-1053). 0.57.0 gave every tinted selected state a forced-colors rule
(`tests/forcedColors.test.ts` reads the CSS), but `e2e/forced-colors.spec.ts` checks only the tab bar, tabs and the
theme choice in a real browser. The nav rail, chips, chart range buttons, the calendar's selected day and today, and
the data table's selected row have no browser check. The accordion's header keys are left to the collapsible's own
work.

Done when:

- `e2e/forced-colors.spec.ts` has a case for each of those pages (selected paints `SelectedItem`, or an outline for
  the table row; an unselected sibling does not), each shown failing on the pre-0.57.0 CSS first.
