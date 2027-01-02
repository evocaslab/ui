# Look rules for an app's own files

The kit's parts look right; most repeated visual faults sit in the app's own CSS. `@evocaslab/ui/lint` is a set of ESLint
rules that find them in `.vue` and `.css` files before a person does. It needs ESLint 9.24 or newer.

## Set up

Give the rules their own config file, so that they do not mix with the app's typed rules (those cannot read CSS):

```js
// eslint.look.config.js
import { readFileSync } from "node:fs";
import vueParser from "vue-eslint-parser";
import { lookConfig } from "@evocaslab/ui/lint";

export default lookConfig({ vueParser, tokens: readFileSync("src/styles/tokens.css", "utf8") });
```

```bash
eslint -c eslint.look.config.js --fix src
```

`--fix` makes the repairs. Look at the pages after it: a value one pixel off the scale moves to its step.

## Text classes

Vuetify 4 dropped these classes and nothing fails when one is used: the text takes the browser's size and margins. Use the
classes of [`@evocaslab/ui/look.css`](entry-points.md) (`ui-text-title`, `ui-text-section`, `ui-text-group`, `ui-text`,
`ui-text-small`) instead. The rule is on unless the config says `vuetify: 3`. `eslint src` also reads the app's `.ts` and
`.js` files for it.

## Old findings only go down

```bash
eslint -c eslint.look.config.js --suppressions-location look-debt.json --suppress-all src
```

This writes the count per file and rule to `look-debt.json`; commit it. From then on the same command without
`--suppress-all` fails when a file has more findings than its count. It also fails when a file has fewer, until
`--prune-suppressions` lowers the count, so the number never grows back. This is also the count of an app's overrides:
the recorded ones pass and a new one fails.

## Rules

| Rule | Finds | Repairs itself |
| --- | --- | --- |
| `columns-shrink` | `1fr` columns, and a grid with no columns, which a long word or field pushes wider than a phone | yes: `minmax(0, 1fr)` |
| `phone-width` | a width over 288 px that does not shrink, `100vw` | no: `100%` of the small box around a popover is a few pixels |
| `no-raw-colour` | a colour written as a value, which stays the same in dark mode | no: it names the token when `tokens` holds that colour once; text and its ground change together |
| `no-faded-text` | text at under 80 % opacity, or an ink mixed under 75 % with transparent | no |
| `spacing-scale` | margin, padding and gap written as a value | within 1 px of a step; the app's own steps come first |
| `radius-token` | a corner written as a value | a pill only |
| `focus-ring` | an own focus ring, or none | an own ring becomes `var(--focus-ring, …)` |
| `no-app-wide-style` | an unscoped style on an element (`button`, `button:not(.v-btn)`, `nav a`) outside a cascade layer, or on a one-word class, which also reaches other parts | an element rule moves into `@layer app-base` ([global CSS](global-css.md)); the look changes where it painted a part of the kit |
| `no-autofocus` | `autofocus`, except on the only field of a dialog | no |
| `no-own-control` | an own `<select>`, `<table>`, `<dialog>` or a `<button>` that only says a fixed word, naming the kit part to use instead | no |
| `no-local-twin` | a local `.vue` component or function (in `.vue`, `.ts`, `.js`) named like a `@evocaslab/ui` export, unless the file imports `@evocaslab/ui` or has `look-ok: why` | no |
| `no-unchecked-previous-data` | `.previousData` read in `.vue`, `.ts` or `.js` in a file that names none of `isPrevious`, `isPlaceholderData`, `UiLoadSection`, `inert` or `aria-busy` | no |
| `no-kit-override` | any rule on a `.ui-` class that sets more than variables | no: it offers to remove the rule (an editor suggestion, never `--fix`) |
| `no-dropped-text-class` | `text-h1` to `h6`, `text-subtitle-*`, `text-body-1`/`2`, `text-caption`, `text-button`, `text-overline` in `.vue`, `.ts` and `.js`, which Vuetify 4 no longer has | no: which size is meant is a choice |

A repair keeps the old value as the `var()` fallback unless the app names its own token, so a page still looks right
where a token file is not imported. A custom property is where a value gets its name, so its definition is not reported.

## When the rule is wrong

Lines drawn over a photo or the colours of a game board are meant to stay. Say why, on the line or the line above:

```css
stroke: #fff; /* look-ok: drawn over a photo */
```

In a template: `<!-- look-ok: the page's only field -->`. Without a reason it does not count.

To keep a rule that paints over a part of the kit (`no-kit-override`, or an element rule of `no-app-wide-style`), the
reason also names the library task that will make it unnecessary (`B-260101-slug` or `ui#12`):

```css
.ui-list__row { height: 3rem; } /* look-ok: the map needs tall rows until ui#12 */
```

`eslint-disable` comments do nothing in this config.

## What it cannot see

A missing gap, a cut title in a longer language, contrast between two tokens, or a kit variable the app forgot to map.
Those need the page in a browser.
