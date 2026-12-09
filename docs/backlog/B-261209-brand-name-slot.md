---
id: B-261209-brand-name-slot
status: todo
requested: 2026-12-09
request: R-2612092002-78cd
area: components
size: s
priority: 0
---

# UiBrand: let an app style the name and keep its own busy mark

An app that draws its own animated logo and sets its name in a brand typeface cannot move its header lockup to
`UiBrand` without losing both:

1. The name is plain text in a fixed span: no `name` slot and no class hook, so a wordmark in the brand font
   (a typeface, letter spacing) cannot be applied.
2. `busy` always wraps the logo in `UiLogoLoader`, so an app whose mark already breathes while the app waits (and
   exposes `aria-busy` on the mark, tested) would get two loaders. Wanted: `busy` that only sets `aria-busy` on the
   lockup, or a `loader: false` switch.

Done when: a `name` slot (default: the `name` prop), a way to turn the built-in loader off while keeping `aria-busy`,
a spec for each and a demo example.
