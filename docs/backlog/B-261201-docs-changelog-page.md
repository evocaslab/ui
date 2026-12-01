---
id: B-261201-docs-changelog-page
status: later
requested: 2026-12-01
request: R-2612011241-a810
area: docs
priority: -5
size: s
---

# Docs site: the changelog as a page inside the site

Split from `B-261201-docs-theme-flash-and-changelog-page` (its theme-flash half landed on `fix/docs-theme-flash`).

The "Changelog" link opens `CHANGELOG.md` on GitHub. A `#/changelog` page rendering the file (Markdown to HTML at
build time, no runtime fetch, no new runtime dependency in the package) would keep readers in the site and let "What
changed in 0.63" be a deep link. Add it to `guides` in `demo/site.ts` (or beside it) so the visual and phone-width
specs loop over it, and regenerate its baselines.

Done when: `#/changelog` shows the Unreleased and latest sections with an id per version (`#/changelog#0.63.0`),
tested in `tests/demoSite.test.ts`; the drawer's "Changelog" link points to it.
