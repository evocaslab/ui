# Static layer (no framework)

For generated pages (reports, brand books, sites) that cannot run Vue. Two rules: **no-JS first** (each element
enhances markup that already works without script) and **one spec** (the static element and its Vue twin keep the same
storage key, `data-theme` result and CSS tokens). Live example: `demo/static-layer.html`. The language picker is a
separate older part: [static-language-picker.md](static-language-picker.md).

## Include

```html
<link rel="stylesheet" href="node_modules/@evocaslab/ui/src/static/ui.css" />
<script src="node_modules/@evocaslab/ui/src/static/ui.js" defer></script>
```

`ui.js` is ES2019, has no dependencies, no `eval`, no inline handlers and no network call; storage is in `try/catch`.
`tests/staticLayer.test.ts` holds it under its written size number (12 KB raw): growth needs a new number there and here.
A strict CSP allows it as a same-origin script; vendor it by tag and check its sha256.

## `ui-theme-switch`

Radio inputs named as you like, with values `light`, `dark` and `system`. Without script they are plain radios; with it,
the stored choice is checked at start, a change sets `data-theme` and `color-scheme` on `<html>` and is kept in
`localStorage` under `ui.theme.v1` (the key of `useTheme`; `system` removes it) and `system` follows the OS.

```html
<ui-theme-switch>
  <fieldset>
    <legend>Theme</legend>
    <label><input type="radio" name="ui-theme" value="light" />Light</label>
    <label><input type="radio" name="ui-theme" value="dark" />Dark</label>
    <label><input type="radio" name="ui-theme" value="system" checked />System</label>
  </fieldset>
</ui-theme-switch>
```

Put `themeInitScript()`'s output in `<head>` to avoid a flash before the script runs.

## `ui-copy`

A `<button>` inside `<ui-copy data-target="#id">` (copies that element's text) or `data-text="..."`. For 2 s the element
carries `data-state="copied"` or `"failed"`; spans with `data-when="idle|copied|failed"` show the matching text (give the
two result spans `role="status"` so they are announced). Without script the button does nothing, so hide it
with CSS if the page must work with script off.

## `ui-about`

A `<button data-open>` and a native `<dialog>` inside `<ui-about>`. With script the button opens the dialog as a modal
(`showModal`: focus is trapped, Escape closes); a `<form method="dialog">` button closes it (needs no script), and a
click on the backdrop closes it too. Without script the dialog's content shows inline and the opener and the Close form
are hidden, so the information is still on the page. Give the dialog `aria-labelledby` and mark the Close button
`autofocus`.

```html
<ui-about>
  <button type="button" data-open>About this page</button>
  <dialog aria-labelledby="about-title">
    <h3 id="about-title">About this page</h3>
    <p>Built with the kit's static layer.</p>
    <form method="dialog"><button autofocus>Close</button></form>
  </dialog>
</ui-about>
```

## `ui-chart`

A chart drawn on the server, made interactive. It is a separate opt-in file pair, so a page without charts does not
pay for it: `chart.js` (about 31 KB raw, under the 32 KB number in `tests/staticChart.test.ts`; most of it is the chart
core, compiled from `src/chart/core.ts` by `just release-chart-build`) and `chart.css`.

```html
<link rel="stylesheet" href="node_modules/@evocaslab/ui/src/static/chart.css" />
<script src="node_modules/@evocaslab/ui/src/static/chart.js" defer></script>

<ui-chart>
  <figure>
    <figcaption>Queue length over time</figcaption>
    <div data-ui-chart-plot><!-- the SVG from renderChart(spec, rows) --></div>
    <details class="ui-chart-data"><summary>Data table</summary><!-- the table from renderChart --></details>
    <script type="application/json">{ "spec": { "…": "…" }, "rows": [ { "…": "…" } ] }</script>
  </figure>
</ui-chart>
```

Without script the figure is the SVG and its table (the table is printed open). With it the SVG is redrawn at the width
of the box, and the page gets what `UiChart` has: hover tooltip, legend buttons that show and hide a series, arrow keys
on the plot (Left and Right along a series, Up and Down between series, Home, End, Escape) with a polite live readout,
and on a time axis drag-to-zoom, `+` and `-`, Shift + arrows to pan, and Zoom in and out buttons. Attributes of
`<ui-chart>`: `data-height` (default 320), `data-zoom-in`, `data-zoom-out` and `data-plot-label` for translated texts.
`spec` and `rows` follow `src/chart/chartSpec.schema.json`; the server draws with the same core (`chart/core`, or a
port tested against `src/chart/fixtures/`), so the first paint equals the enhanced one. `demo/static-layer.html` holds a
working page.

## Pin and check a vendored copy

`@evocaslab/ui/static/manifest.json` lists the sha256 and byte size of `ui.js`, `ui.css`, `language-picker.js`,
`language-picker.css`, `chart.js` and `chart.css` at each tag. Vendor by tag, then compare `sha256sum` of your copy with the manifest of that tag.
`just release-static-manifest` regenerates it (`check` fails when stale); `tests/staticManifest.test.ts` fails in the
gate when a static file changed without it. Before the element is defined, `ui-copy:not(:defined)` stays hidden (a copy
button does nothing without script).

## Language picker

`ui.js` and `ui.css` also carry the language picker, byte for byte the code of `language-picker.js` and
`language-picker.css` (a test keeps them equal). With `ui.js` loaded you need no second script; markup and behaviour:
[static-language-picker.md](static-language-picker.md). Loading `language-picker.js` as well is harmless.
