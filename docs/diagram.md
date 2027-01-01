# `ui-diagram`: one diagram interaction

One script for every diagram an [Atlas](https://github.com/evocaslab/atlas) view draws: a static page uses
`<ui-diagram>` (`static/diagram.js` and `static/diagram.css`), a Vue app uses `UiDiagram`. Both run
`src/diagram/diagramCore.js`, and `tests/diagramBehaviour.test.ts` holds them to one behaviour. Live example:
`demo/static-diagram.html` (strict CSP).

## Include (static page)

```html
<link rel="stylesheet" href="node_modules/@evocaslab/ui/src/static/diagram.css" />
<script src="node_modules/@evocaslab/ui/src/static/diagram.js" defer></script>

<ui-diagram>
  <svg data-atlas="containers" …>…</svg>
  <script type="application/json">{ "boxes": { "lib.web": { "text": "Shown in the box tooltip." } } }</script>
</ui-diagram>
```

The files are an opt-in pair like `chart.js`, so a page without diagrams does not pay for them. No dependencies, no
network, no `eval`; a strict CSP allows the script as same-origin. An inline `<style>` of the SVG needs its hash in
`style-src`; a drawing that uses `style` attributes also needs `style-src-attr 'unsafe-inline'`.

## Markup contract

Draw the SVG without Atlas's own `--interactive` script: `render <view> --format svg --id-prefix <p>`.

| In the SVG | Meaning |
| --- | --- |
| `data-atlas="<view>"` on the `<svg>` | the picture `ui-diagram` enhances (the first one in the element) |
| `data-id`, `data-n` or class `atlas-node` / `node` on a box | a box; its id is `data-atlas-id`, else `data-id`, else `data-n` |
| `data-from` and `data-to` on a `<g>` holding the line's `<path>` | a line between two box ids |
| `data-source` and `data-to="b c"` on a `<g class="trunk">` | one line with several targets (atlas C4) |
| a `<title>` or `aria-label` in the box | its name |
| a `<desc>` in the box, or `boxes.<id>.text` in the JSON block | the tooltip text (the JSON wins) |
| class `atlas-initial` on a box | where the step-through starts; without one, the boxes no line points to |

The JSON block is optional and sits inside the element, next to the SVG.

## What it does

- Hover or focus lights a box's whole upstream (`--ui-dg-up`) and downstream (`--ui-dg-down`) path and dims the rest;
  Enter, Space or a click pins it, the same again or the background lets go. A pin change sends `ui-diagram-select`
  (`detail.id`, `null` when nothing is pinned); `UiDiagram` has it as `v-model:selected`.
- Arrow keys walk: Right along a line, Left against it, Up and Down through the boxes. Escape clears.
- Previous and Next step, and Play, light the path one breadth-first step at a time. Play is not offered under reduced
  motion.
- Zoom in and out (buttons, `+` `-`, Ctrl + wheel, two fingers), pan (drag, Shift + arrows), Reset zoom (`0`) and Fit to
  screen (`f`), the keys of `UiChartFrame`. Zoom is at most 6×.
- The words are English, or Ukrainian under `lang="uk"`.
- Without script, and in print, the picture is complete and unzoomed.

Not here: Atlas's editor features (edit mode, compare with git, re-layout, filters) stay in Atlas's own page.
