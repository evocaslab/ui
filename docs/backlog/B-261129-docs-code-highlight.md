---
id: B-261129-docs-code-highlight
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: docs
priority: 3
size: s
---

# Docs site: syntax highlighting for example snippets

The demo shows example sources as plain text. Highlight Vue SFC, TypeScript and CSS at build time (for example
Shiki in the Vite build), so the demo ships no highlighter at runtime.

## Done when

- Snippets on every demo page are highlighted; the copy button (B-261129-docs-copy-snippet) still copies plain text.
- Colours meet WCAG AA contrast in light and dark and stay readable in forced colours (an `e2e` axe spec with
  `color-contrast` over two pages).
- No new runtime dependency in the published package (`package.json` `dependencies` unchanged; the highlighter is a
  dev dependency of the demo only).
- `just q-check` passes, visual baselines regenerated.

## Progress
