---
id: B-261129-docs-copy-snippet
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: docs
priority: 5
size: s
---

# Docs site: a copy button on every example snippet

First slice of the docs-site work (menu, highlighting, live examples, copyable snippets). `demo/src/DemoPage.vue`
shows each example's source in a plain `<pre class="snippet"><code>` with no way to copy it. The library already has
`UiCopyButton`: reuse it, no new component.

## Done when

- Every example snippet on a demo page has a copy button (`UiCopyButton`) that copies the exact source shown.
- The button is reachable by Tab, has an accessible name naming the example, and announces "Copied".
- A Vitest test mounts a demo page, clicks the button and checks the clipboard text (fake `navigator.clipboard`
  as in the Component notes of AGENTS.md); axe passes.
- Visual baselines regenerated for the pages that changed; `just q-check` passes.

## Progress
