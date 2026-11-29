---
id: B-261129-sfc-style-blocks-sideeffects
status: todo
requested: 2026-11-29
area: components
priority: -10
---

# Move the four SFC `<style>` blocks into imported CSS files

Follow-up of B-261127-ui-tree-shaking-check. `package.json` `sideEffects` is `["**/*.css"]`. Vite keeps an SFC
`<style>` block regardless (its CSS plugin marks every CSS module `no-treeshake`; `tests/treeShaking.test.ts` covers
`UiTabs`), but webpack matches `sideEffects` against the resource path without the query, so
`UiTabs.vue?vue&type=style&index=0&lang.css` counts as `UiTabs.vue`, side-effect free, and its style may be dropped.
Listing `**/*.vue` would turn off tree shaking of every component, so instead move the blocks into CSS files the
components import, like the other components do: `RouteAnnouncer.vue` (scoped), `UiSetAsStartPage.vue`,
`UiTabs.vue`, `UiStartPageSetting.vue`.

Done when: no `src/**/*.vue` has a `<style>` block (a test asserts it), `tests/treeShaking.test.ts` still passes, and
the visual baselines are unchanged. Only worth doing once a webpack (or other non-Vite) consumer appears.
