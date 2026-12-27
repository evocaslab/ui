# Static language picker (no framework)

For HTML-only artifacts (reports, brand books, atlases, generated sites). Why this shape:
[decision 0001](decisions/0001-language-picker.md#html-only-artifacts-static-sites-reports-atlases). Live example:
`demo/static-language-picker.html` (2, 5 and 20 languages).

## Include

```html
<link rel="stylesheet" href="node_modules/@evocaslab/ui/src/static/language-picker.css" />
<script src="node_modules/@evocaslab/ui/src/static/language-picker.js" defer></script>
```

The script is under 2 KB, has no dependencies and makes no network call. `defer` is fine: it runs after the markup.

## Markup

Mark every picker with `data-ui-lang`. Each choice shows the language's own name (autonym) with its own `lang`, and
`dir="rtl"` for right-to-left languages. Put `aria-current="true"` on the one the page starts in; the script keeps it
current.

| Languages | Markup |
| --- | --- |
| 2 to 4 | `<div class="ui-lang" data-ui-lang role="group" aria-label="Language">` with `<button type="button" lang="en">English</button>` items, or `<a>` items |
| 5 or more | `<select class="ui-lang__select" data-ui-lang aria-label="Language">` with `<option value="en" lang="en">English</option>` |

- A `<button>` (or an `<a>` whose address starts with `#`) switches in the page. An `<a>` with a real address (such as
  `/uk/`) still navigates (the choice is stored first), for multi-page sites.
- The code is read from `data-lang`, else `lang`, else `value`.
- The choice is kept in `localStorage` (`ui-lang`) and written to `<html lang>` and `<html dir>`; a stored choice that
  is not offered is ignored. Without storage (private mode) the choice lasts for the page.
- The script fires `ui-language` on `document` (`detail.lang`): switch your text in that handler (or with `:lang()` CSS).
- Flags are off by default: a language is not a country. Where a country is really meant, inline
  `flagSvg("UA")` (`@evocaslab/ui/static/flags`) inside the item, never instead of the name.
- On load, a stored choice whose item is a link with a real address is not applied: that language has its own page, so
  this page keeps its `<html lang>` and `dir`.

## Generator

```ts
import { flagSvg } from "@evocaslab/ui/static/flags";
```

Copy the two files, or link them from the package, with the one-line include above.
