---
id: B-261201-docs-section-links-and-search
status: todo
requested: 2026-12-01
request: R-2612011241-a810
area: docs
priority: 0
size: s
---

# Docs site: copy a link to a section, search props and guides

Left from the docs-site branch `docs/docs-site-improvements`, which gave each page's sections ids (`example-N`, `api`,
`keyboard`, `accessibility`) and made `#/<slug>#<id>` scroll there:

- A visible "#" link (or a Copy link button, `UiCopyButton`) beside each section heading, so a reader can share a link
  to the keyboard notes without guessing the id. Needs a name per link ("Link to Keyboard") and a focus ring.
- The home search (`demo/search.ts`) matches page titles, summaries and exports only: also match prop and event names
  from the catalog and the guide pages (`demo/site.ts` `guides`), so "headingLevel" finds UiCollapsible.

Done when: each section heading on a component page has a named link to itself, tested in `tests/demoSite.test.ts`;
a search for a prop name lists its page, tested in `tests/demoHome.test.ts`.
