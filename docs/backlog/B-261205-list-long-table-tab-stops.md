---
id: B-261205-list-long-table-tab-stops
status: todo
requested: 2026-12-05
request: R-2611291651-18d4
area: quality
priority: 0
size: m
---

# A long list table gives a keyboard user two Tab stops per row and no way past them

Found by the a11y audit (`e2e/a11y-audit.spec.ts`, keyboard walk on `list-table`). With the demo's 1000 rows per page,
each row has an actions `<summary>` and an expand button, so the paging controls after the table ("Pages", "Load
more", rows per page) are about 2000 Tab presses away. A mouse user never notices; a keyboard or switch user cannot
get past the table without a shortcut.

## Done when

- A keyboard user can leave the table in one or two key presses (for example one roving Tab stop per table with arrow
  keys between row controls, or a "Skip the table" link before it), without losing the j/k/x/Enter keys.
- The keyboard walk in `e2e/a11y-audit.spec.ts` drops its `pastTheTable` exception for `list-table` and passes.
- The registry's keyboard note for the list table says how to move through and out of the rows.
