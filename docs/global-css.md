# How an app writes global CSS

An app's rule for a bare element (`button`, `input`, `a`, `h1`) reaches the library's parts too. The library draws many
plain `<button>` and `<input>` elements styled by one class, so a rule such as `button:not(.v-btn)` is stronger than the
part's own and repaints it. Cascade layers end that: an unlayered rule beats every layered one, whatever the
specificity, and the library's CSS is unlayered.

## Do this

1. Import the layer order **first**, before Vuetify's styles and every other stylesheet:

   ```ts
   import "@evocaslab/ui/layers.css";
   import "vuetify/styles";
   import "./styles/app.css";
   ```

2. Put every element rule in `app-base`:

   ```css
   @layer app-base {
     button:not(.v-btn) { border-radius: 0.5rem; }
     a { color: var(--ui-primary-text); }
   }
   ```

3. Keep the rest as it was: a rule for the app's own class (`.orders-card`) or in a scoped block stays unlayered.

## What wins over what

Lowest first: Vuetify's reset and base (with `look.css`), **`app-base`**, Vuetify's components, overrides and utility
classes, then everything unlayered (the library, the app's own classes).

- A layer only loses where a part declares something. `layers.css` holds the rest of the usual paint at the browser's
  default on the library's controls (`box-shadow`, `min-height`, `text-shadow`, `text-transform`, `letter-spacing`, and
  a link's background, padding, border and font, a checkbox's or radio's background). A property neither declares (`margin`, `width`, `outline`) is still taken from the element
  rule.
- A plain `<input>` or `<button>` with no class of yours inside a part of the library (in a slot) is held the same way:
  give it a class and style the class.
- A Vuetify component (`v-btn`, `v-text-field`) also wins over `app-base`.
- Vuetify 3 has no layers, so its CSS wins over `app-base` too.

## Changing a part of the library

Do not write a rule on a `.ui-*` class or an element rule that reaches one. Take the first way that fits:

| You want | The allowed way |
| --- | --- |
| Another colour, corner, font or spacing everywhere | a brand token (`@evocaslab/ui/brand.css`, `tokens.json`) |
| Another size or look of one part | the part's variable (`--ui-control-radius`, `--ui-list-row-height`) |
| Other words, content or behaviour | a prop or a slot of the part |
| Something none of these gives | a library task: ask for it, and the library gets it |

An exception kept while the task is open is written on the line, with its reason and the task ([look rules](look-lint.md)).

## Check it

- [`@evocaslab/ui/lint`](look-lint.md): `no-app-wide-style` reports an element rule outside a layer and `--fix` moves it
  into `app-base`; `no-kit-override` reports any rule on a `.ui-*` class and offers to remove it.
- The [page walk](usage.md) (`@evocaslab/ui/testing/page-walk`) reports `repainted`: a library control whose colours an
  element rule has changed, with the rule's selector.

Look at the pages after moving a rule: what it painted over a part of the library goes back to the part's own look.
