# One control system: two variants to choose from

Design pictures for B-270102-one-control-system-and-plain-elements, step 1, 2027-01-02. Nothing in `src/` changes until
the maintainer chose. The pictures come from `mock.html` (drawn on the library's tokens, not the real components);
`node docs/design/one-control-system/render.mjs` makes them again and fails when a control has another height, a second
primary button shows or the page scrolls sideways.

## Recommendation

Take **Soft**. A field you type in has a line and a control you press has a tone, so the two are told apart at a glance;
in Outline the search box, the buttons and the selects are all the same white box. It is also the shorter way: the
toolbar's buttons already have a tone without a line (`src/lists/lists.css`), and only the selects, the pager and the row
buttons still differ. Its cost is the sheet around the list, a box inside a box when a page puts the list in a block, so
the list drops its own frame there; and in forced colours, where tones vanish, each control needs a real border. Choose
Outline if the list should lie on the page without a frame.

## The same in both

- Three weights: primary (one per screen), quiet (filters, selects, pager) and plain (columns, row actions).
- One height: 40 px, and 44 px on a phone, for the search box, buttons, selects, pager and row buttons.
- "Sort by" and "Rows per page" look like the buttons beside them.
- The toolbar has no FIND, VIEWS and LAYOUT boxes; the labels stay for screen readers.

## Outline

| 1280 px, light | 1280 px, dark |
| --- | --- |
| ![Outline, light, wide](outline-light-1280.png) | ![Outline, dark, wide](outline-dark-1280.png) |

| 360 px, light | 360 px, dark |
| --- | --- |
| ![Outline, light, phone](outline-light-360.png) | ![Outline, dark, phone](outline-dark-360.png) |

## Soft

| 1280 px, light | 1280 px, dark |
| --- | --- |
| ![Soft, light, wide](soft-light-1280.png) | ![Soft, dark, wide](soft-dark-1280.png) |

| 360 px, light | 360 px, dark |
| --- | --- |
| ![Soft, light, phone](soft-light-360.png) | ![Soft, dark, phone](soft-dark-360.png) |
