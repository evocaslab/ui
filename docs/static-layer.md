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
pay for it: `chart.js` (about 35 KB raw, under the 36 KB number in `tests/staticChart.test.ts`; most of it is the chart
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

More on `<ui-chart>` (all optional, all by attribute or markup, no script of your own):

- Time-range switch: put `<button data-range="30">` (days back from the last point) and `<button data-range="all">` in
  the `<ui-chart>`; the pressed one gets `aria-pressed="true"`. They are hidden without script and on a chart with no
  time axis (a bar chart is a category axis).
- `data-table="sr"`: the data table is moved out of the `<details>` into a visually hidden block (`.ui-chart-sr`), so a
  screen reader reads the table and sighted users see no fold.
- Tap, click, Enter or Space on a point or bar shows its value and selects it (the same again clears). With
  `data-list="#id"` the items of that list whose `data-period` starts with the selected x value stay and the others get
  `hidden`; a bubbling `ui-chart-select` event carries `{ period, row, shown }`.
- The chart core writes `style="fill:…"` and `style="stroke:…"` attributes into the SVG. A strict CSP therefore needs
  `style-src-attr 'unsafe-inline'` for a page with a chart (`style-src 'self'` stays for stylesheets); `demo/static-parts.html`
  sets exactly that.
- `chart.js` is now about 35 KB raw (36 KB number in `tests/staticChart.test.ts` and `tests/entryBudgets.json`).

## Tokens, card, badge with tooltip and filter chips

Another opt-in pair for HTML-only pages, no Vue: `tokens.css` (the brand colour roles as `--ui-*` custom properties for
light and dark, from `brand/generated/tokens.css`; a test keeps them equal; dark follows the system or
`data-theme="dark"`), `parts.css` and `parts.js`.

```html
<link rel="stylesheet" href="node_modules/@evocaslab/ui/src/static/tokens.css" />
<link rel="stylesheet" href="node_modules/@evocaslab/ui/src/static/parts.css" />
<script src="node_modules/@evocaslab/ui/src/static/parts.js" defer></script>

<article class="ui-card"><h3 class="ui-card__title">Docs</h3><p class="ui-card__body">Text</p></article>

<ui-badge>
  <button type="button" class="ui-badge" aria-describedby="tip">Beta</button>
  <span role="tooltip" id="tip">Still changing</span>
</ui-badge>

<ui-chips data-target="#list" data-status="#status" data-status-text="{n} of {total} shown">
  <div role="group" aria-label="Filter by kind">
    <button type="button" class="ui-chip" data-filter="all" aria-pressed="true">All</button>
    <button type="button" class="ui-chip" data-filter="web" aria-pressed="false">Web</button>
  </div>
</ui-chips>
<ul id="list"><li data-tags="web">…</li></ul>
```

- Badge tooltip: shown on hover, on keyboard focus and by a touch tap; Escape closes it (and keeps it closed until the
  pointer or focus leaves); a tap elsewhere closes it. It is `role="tooltip"` described-by the button.
- Chips: buttons with `aria-pressed`; several chips add up, All resets; items of `data-target` carry `data-tags`
  (space separated) and get `hidden` when no pressed chip matches; `data-status` names a `role="status"` element that
  gets the count; a bubbling `ui-chips-change` event carries `{ tags, shown, total }`. Without script the chips are
  hidden and every item shows.
- `class="ui-chip"` works without `<ui-chips>` for a page with its own filter script: the look and the `aria-pressed`
  state only.
- Motion is only inside `prefers-reduced-motion: no-preference`; forced-colours and print rules are included.
- Sizes: `parts.js` about 5.4 KB (6.1 KB number), `parts.css` and `tokens.css` under their numbers in
  `tests/entryBudgets.json`.
- `demo/static-parts.html` (with `demo/static-parts.css`) is a working page: a strict CSP (`script-src 'self'`,
  `style-src 'self'`, no inline script or style, no third-party request); `e2e/static-parts.spec.ts` checks it in a
  browser (axe light and dark, 320 px, touch, keyboard, reduced motion, CSP).

## Display preferences: `prefs.js` and `prefs.css`

An opt-in pair for generated pages, also ones opened from `file://`: the reader's clock, density and motion, stored on
the device.

```html
<html lang="en" data-time-zone="Europe/Kyiv">
  <head>
    <link rel="stylesheet" href="prefs.css" />
    <script src="prefs.js"></script><!-- in <head>, without defer or async: it acts before the first paint -->
    <script src="ui.js" defer></script><!-- only for the theme switch and the language picker -->
  </head>
```

| Choice | Values (first is the default) | What it does |
| --- | --- | --- |
| `hourCycle` | `h23`, `h12` | the clock of every `<time>` |
| `density` | `normal`, `compact`, `comfortable` | `data-density` on `<html>`; `--ui-density-space`, `-gap`, `-line` |
| `motion` | `system`, `reduce`, `full` | `data-motion` on `<html>`; see below |

- Storage: one JSON value in `localStorage` under `ui.display.v1`, written at the first choice. Bad JSON, unknown values
  and blocked storage give the defaults. No Vue component keeps these three yet; one that does uses this key and shape.
- Density: the variables change, your page's rules spend them (`demo/static-prefs.css`).
- Motion: `reduce` turns off animations, transitions and smooth scrolling; `system` does so under
  `prefers-reduced-motion: reduce`, as does a page whose script did not run; `full` lifts only this file's rule.
- Times: write `<time datetime="...">` with readable text inside. With `Z` or an offset it is an instant, shown in
  `data-time-zone` of `<html>` (default `Europe/Kyiv`; `auto` is the device zone). A date stays that date, and a time
  without an offset shows as written. A month, a week, an invalid value or an unknown zone keeps your text. The language
  is `<html lang>`; every English tag shows as `en-GB` (day-month-year), whatever the browser's language. They are
  formatted when the document is parsed, after a choice and on the `ui-language` event; script that adds a `<time>`
  later fires that event.
- Without script the text you wrote shows and the control is hidden; print leaves the control out.

The control is a native popover (Escape or an outside click closes it, focus returns to the button). Every label is your
markup, so translate it there; the radio groups are matched by `data-pref`, the `name`s are yours. Put the existing
`ui-theme-switch` and [language picker](static-language-picker.md) inside to reuse them and their keys (`ui.theme.v1`,
`ui-lang`); both are optional.

```html
<ui-display>
  <button type="button" popovertarget="display-panel">Display</button>
  <div id="display-panel" popover>
    <fieldset data-pref="hourCycle">
      <legend>Clock</legend>
      <label><input type="radio" name="ui-hour-cycle" value="h23" />24-hour</label>
      <label><input type="radio" name="ui-hour-cycle" value="h12" />12-hour</label>
    </fieldset>
    <fieldset data-pref="density">…compact, normal, comfortable…</fieldset>
    <fieldset data-pref="motion">…system, reduce, full…</fieldset>
    <ui-theme-switch>…</ui-theme-switch>
    <nav class="ui-lang" data-ui-lang aria-label="Language">…</nav>
  </div>
</ui-display>
```

- The theme is applied by `ui.js`, which is deferred: for no flash of the other theme also put `themeInitScript()`'s
  output in `<head>` (a strict CSP needs its sha256).
- `demo/static-prefs.html` is a working page under a strict CSP; `e2e/static-prefs.spec.ts` checks it (390 and 360 px,
  axe light and dark, keyboard, CSP, and `file://` where the browser can read the checkout, so not under
  `pw-image.sh`). `prefs.js` stays under 3 KB (`tests/staticPrefs.test.ts`).

## Pin and check a vendored copy

`@evocaslab/ui/static/manifest.json` lists the sha256 and byte size of `ui.js`, `ui.css`, `language-picker.js`,
`language-picker.css`, `chart.js`, `chart.css`, `parts.js`, `parts.css`, `tokens.css`, `prefs.js` and `prefs.css` at each tag. Vendor by tag, then compare `sha256sum` of your copy with the manifest of that tag.
`just release-static-manifest` regenerates it (`check` fails when stale); `tests/staticManifest.test.ts` fails in the
gate when a static file changed without it. Before the element is defined, `ui-copy:not(:defined)` stays hidden (a copy
button does nothing without script).

## Language picker

`ui.js` and `ui.css` also carry the language picker, byte for byte the code of `language-picker.js` and
`language-picker.css` (a test keeps them equal). With `ui.js` loaded you need no second script; markup and behaviour:
[static-language-picker.md](static-language-picker.md). Loading `language-picker.js` as well is harmless.
