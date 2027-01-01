# What to improve next, ranked

Updated 2027-01-01 from `just q-app-copies`, the adoption of five local copies in three apps, and the changelog.
Value is for the apps that consume the kit; cost is s (under a day), m (a day or two), l (more).
A **breaking** entry changes the public API and needs a Migration line.

## Ranked

| # | Improvement | Apps that need it | Cost | Breaking | Item |
| --- | --- | --- | --- | --- | --- |
| 1 | `UiBrand` sizes its logo, wraps the tagline and stacks on a phone, so apps drop their CSS overrides | 2 | s | no | `B-270101-brand-lockup-logo-size-and-wrapping` |
| 2 | `UiSecurityPanel` hides any card and takes app blocks in slots; one app could not use it without this | 2 | s | no | `B-270101-security-panel-optional-cards-and-slots` |
| 3 | `UiIcon` for an app's own SVG path set | 3 | s | no | `B-270101-ui-icon-for-app-path-sets` |
| 4 | List filter builder (filed earlier, set to later) | none recorded | m | no | `B-261126-list-filter-builder` |

The app names are in the items. Rank 3 is last of the three although three apps need it: their own wrappers work, while
ranks 1 and 2 block or bend an adoption.

## Done since 2026-12-07

Token and base stylesheet entries, the demo's group split, the choice between `UiCollapsible`, `UiAccordion` and
`useDisclosure`, the "Lists by task" page, drawer swipe, the static chart element and the demo alignment pass.

## Not proposed

- Components without a second app: see [assortment-gaps.md](assortment-gaps.md).
- Removing a component: it needs a second signal (an app that has not used it in a release); none is recorded.
- Renaming demo slugs: the visual baselines and e2e specs key on them.
