---
id: B-261207-collapsible-accordion-disclosure
status: todo
requested: 2026-12-07
area: product
priority: 2
size: m
---

# UiCollapsible, UiAccordion, UiDisclosure: say which to pick, or merge two

From `docs/improvements-ranked.md` (row 4). Three Layout pages cover one pattern. Merging two is **breaking** (a
Migration line in `CHANGELOG.md`); stating the choice is not.

## Done when

- Each component's `.why.md` says when to use it and when to use the other two, in one sentence each.
- If two overlap fully, one is merged into the other with a Migration line; otherwise the item records the reason they
  stay apart.
