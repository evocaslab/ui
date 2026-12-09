# What to improve next, ranked

Written 2026-12-07 from the demo registry (`demo/registry.ts`, 8 groups, 78 pages), `docs/assortment-gaps.md`, the open
backlog and the changelog. Nothing here was run in a browser; each entry is a claim to check when its item is built.
Value is for the apps that consume the kit; cost is s (under a day), m (a day or two), l (more).
A **breaking** entry changes the public API and needs a Migration line.

## Ranked

| # | Improvement | Value | Cost | Breaking | Item |
| --- | --- | --- | --- | --- | --- |
| 1 | Generated `tokens.css`, `tokens.json` and `base.css` entries: the one gap in the modular entry points, and what a generated page or a Rust tool needs | high | m | no | `B-261206-ui-tokens-and-base-entries` |
| 2 | Split the demo's "Feedback" group (13 pages) into notices and status vs help and guidance, so a reader finds a banner without scanning tooltips and error pages | medium | s | no | `B-261207-demo-groups-regroup` |
| 3 | Give the account-security pieces their own group: `credentials`, `second-factor`, `recovery-codes`, `totp-setup`, `new-password` and `security-panel` sit under "Forms and inputs" (13 pages) next to plain fields | medium | s | no | `B-261207-demo-groups-regroup` (same change) |
| 4 | Decide `UiCollapsible`, `UiAccordion` and `UiDisclosure`: three Layout pages for one pattern. Either state in each "Why" record when to pick which, or merge two | medium | m | merge: yes | `B-261207-collapsible-accordion-disclosure` |
| 5 | Lists and data holds 17 pages, 11 of them `list-*`: add an index page that orders them by task (show rows, filter, save a view, export) | medium | s | no | `B-261207-list-pages-index` |
| 6 | Touch gestures and the phone pass (already filed) | medium | m | no | `B-261206-polish-touch-gestures` |
| 7 | Static chart element and list filter builder (already filed) | medium | m | no | `B-261206-ui-chart-static-element`, `B-261126-list-filter-builder` |
| 8 | Demo-page alignment pass at 1280 and 360 px (already filed) | low | m | no | `B-261206-polish-demo-pages-pass` |

## Grouping, in one place

- "App shell" (17 pages) mixes the frame (`app-shell`, `nav`, `tab-bar`, `page-header`), look (`theme`, `theme-panel`,
  `locale`) and app state (`start-page`, `pins`, `version`, `choice-storage`). A split into "Frame", "Look" and "App
  state" would help, but the shell v2 adoption is in flight in the apps, so leave it until that lands.
- "Helpers" (3) and "Layout" (3) are small and fine.
- Removing a component needs a second signal (an app that has not used it in a release); none is recorded, so nothing
  is proposed for removal.

## Not proposed

- Adding components: `docs/assortment-gaps.md` already decides each seen need (stale-tab notice and security panel are
  built).
- Renaming demo slugs: the visual baselines and e2e specs key on them.
