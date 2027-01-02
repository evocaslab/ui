---
name: ui
version: 1
source: brand/brand.yaml
tokens:
  colors: [paper, surface, surface-sunken, ink, muted, border-strong, primary, on-primary, primary-text, focus]
  font: Inter (Latin and Cyrillic, self-hosted), fallback system-ui
  radius: --ui-field-radius, --ui-card-radius, --ui-chip-radius
  sizes: --ui-field-height, --ui-list-control-h, --ui-shell-bar-h, --ui-shell-gutter
  elevation: --ui-card-shadow, --ui-shadow-raised, --ui-shadow-overlay, --ui-scrim
---

# Design: ui

Read this before any UI edit in an app that uses `@evocaslab/ui`. Token values are not copied here: the colour roles
(light and dark pairs, contrast-tested) live in `brand/brand.yaml`; component variables are the `--ui-*` names in
`docs/components.md`.

The tokens, voice words and do's and don'ts as one machine-readable file, generated from `brand.yaml`:
[brand/generated/DESIGN.md](brand/generated/DESIGN.md). This page keeps the design rules.

## Overview

- **Product.** Shared screen parts for evocaslab apps: a screen that works in one app is never written twice.
- **Character.** Plain, exact, quiet. A tool for people doing work, not a showcase.
- **World.** Ukrainian and English business apps: lists, forms, dialogs, a left rail and a top bar.
- **Moments.** Finding a row, saving a form, confirming a risky action, recovering from an error.
- **Signature.** One amber accent (`primary`) on neutral paper and surface; everything else is ink and borders.

## Colors

Use the role names, never a hex value: `paper` (page), `surface` (cards, inputs), `surface-sunken`, `ink` (body),
`muted` (secondary), `border-strong` (control borders), `primary` (the one accent), `on-primary`, `primary-text`
(links, accent labels), `focus` (keyboard ring), `danger` (errors). Both themes are tested pairs; a new pair is added to
`brand.yaml` first.

An app changes the look through its brand kit only: values for colours, font, corners, density and focus colour, never a
rule on a `.ui-*` class ([what a kit may and may not set](docs/usage.md#what-a-kit-may-and-may-not-set)).

Two layers: the role names are aliases of 11-step OKLCH scales (`--ui-neutral-50` to `-950`, `--ui-brand-*`,
`--ui-red-*`). A component reads only roles, and a theme swaps only roles; `tests/tokenContrast.test.ts` keeps every
text pair at 4.5:1 and every control part at 3:1.

## Typography

Inter for everything. One body size, headings by level; the page keeps its own `h1` (the shell title is not a
heading). No decorative fonts, no letter-spacing tricks.

Import `@evocaslab/ui/look.css` once: page title, section, group, text and small (nothing below 0.875rem), no margins on
headings and paragraphs, and the gaps 4, 8, 12 and 24 px (`ui-titled`, `ui-fields`, `ui-sections`). A Vuetify text class
that Vuetify 4 dropped (`text-h6`, `text-body-2`) does nothing; the look lint fails on it.

## Layout

One gap token per component family (`--ui-list-gap`, `--ui-shell-gutter`); controls in a row share one height
(`--ui-list-control-h`). Page width: `full`, `reading` or `form` through the shell's `contentWidth`.
Phone (under 600 px): a list table shows as hairline rows, its toolbar folds to search, "Filters (n)" and More, and its
filters open as a bottom sheet with a Close button; nothing scrolls sideways. Keep a table on a phone only when its
columns are few and short (`phoneCards: false`).

## Elevation and shapes

Borders first, shadow only on cards (`--ui-card-shadow`). Radii come from the `--ui-*-radius` variables; do not mix
radii in one view. A rounded child inside a rounded box takes the concentric radius: outer radius - border - padding,
never below a floor: `max(var(--ui-inner-radius-min), calc(var(--ui-card-radius) - var(--ui-card-padding) - var(--ui-card-border-width)))`
(units on every zero, so write `0px`). Tokens: `--ui-inner-radius-min` (0.25rem), `--ui-card-padding` (0.75rem),
`--ui-card-border-width` (1px); a component that pads differently sets `--ui-card-padding` on its own box (the
confirm dialog sets 1rem, which lands on the floor). Used by the `UiCollapsible` card header, the confirm dialog
buttons, the buttons in a list card and the settings card save button (which therefore does not take `--ui-button-radius`); the CollapsibleExample demo shows tight and roomy padding. The CSS keyword for this (csswg-drafts#7707)
replaces the formula when it ships; a pill (999px) or a circle (50%) is a shape, not a nested corner, and stays as is. The count of
literal radii in `src/` only goes down (`tests/radiusLiterals.test.ts`). Floating parts take their shadow from a variable too: `--ui-shadow-raised` (tooltips, help hints,
toasts, the tab bar's action button) and `--ui-shadow-overlay` (menus, sheets, the drawer); `--ui-scrim` dims the page
behind a drawer. Each keeps its old value as the fallback, so a dark theme can deepen or drop them in one place. No raw
`#hex`, `rgb()` or `hsl()` outside a `var()` fallback (`tests/rawColours.test.ts`).

## Motion

Short height or fade transitions only, all switched off under `prefers-reduced-motion`. Every duration is a token of
`src/motion.css` (`tests/motionTokens.test.ts` fails on a literal). Practice: HQ `practices/motion-and-timing.md`.

| Tier | Parts | Token |
| --- | --- | --- |
| Instant (keyboard-started or very frequent) | command palette, menus (context, columns, saved views, nav footer chooser), tab switching, row focus and selection | none, or `--ui-motion-instant` |
| Quick (small popovers and hints) | tooltip, help hint, badge tooltip, toast, chevrons, choice hover | `--ui-motion-quick` (0.12 s) |
| Base (overlays a few times a day) | dialogs (Vuetify's own), drawers, sidebar, collapsible, diagram dimming | `--ui-motion-base` (0.2 s) |
| Slow (rare) | a slide's blocks entering | `--ui-motion-slow` (0.4 s) |

Easings: `--ui-motion-ease-enter` (ease-out) and `--ui-motion-ease-exit` (ease-in). Loops (spinner, shimmer, pulse)
have their own `--ui-motion-loop-*` tokens; the slide deck has `--ui-motion-slide` and `--ui-motion-stagger`.

## Focus

One ring for every control: import `@evocaslab/ui/focus.css` once in the app. It sets `--focus-ring` and
`--focus-offset` (outline in the `focus` role, 2 px gap, a `surface` halo; `Highlight` in forced colours); the
components read the same tokens, so change the ring there, not per control. Use `.ui-focus-inset` on a control inside a
clipped or boxed parent and `.ui-focus-within` on a chip or card label whose input is hidden. A Vuetify field rings
once, on the field, never on its inner input, so an app adds no `:focus-visible` rule for all elements. Never write a
focus outline of your own; a selected or active state is not focus and keeps its own style.

## Voice

Plain, short, exact: name what a button does ("Save", "Delete 3 rows"), name the prop or field in an error. No hype,
no exclamation marks. Ukrainian and English strings come from the component's text props or the shell texts.

## Components

Use the catalog (`docs/components.md`) before writing markup. Pick by job: `UiAppShell` the signed-in frame,
`UiListView` with `UiListToolbar` for lists, `UiFormDialog` and `UiConfirmDialog` for dialogs (`UiNativeConfirmDialog` in an app without Vuetify), `UiBanner` for notices,
`UiCollapsible` for disclosure.

## Do and don't

Review a finished screen with the [UX checklist](docs/ux-checklist.md).

| Do | Don't |
| --- | --- |
| Use a role or `--ui-*` variable | Write a hex colour or a magic pixel value |
| Keep one accent and neutral surfaces | Add a second accent, gradients or glow |
| Keep visible focus and 44 px targets | Remove outlines or shrink hit areas |
| Reuse a catalog component | Copy a component into the app |
| Ask for a missing prop in the library | Override `.ui-*` classes with `!important` |
| Cards only for grouped content | Nest cards in cards, or a card per row |
| Plain words on buttons and errors | Marketing copy, emoji as icons |
