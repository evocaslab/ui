---
id: B-261209-nav-open-current-group-only
status: todo
requested: 2026-12-09
request: R-2612092002-78cd
area: components
size: s
priority: 0
---

# UiNav: start with the current group open and the others folded

Found while moving an app's menu to `UiNav`. The app's old menu opened only the group of the current page and folded
the rest, remembering what the user opened. `UiNav` passes `modelValue: opened[id] ?? true` to `UiCollapsible`, so every
group starts open (the controlled value wins over `reveal` and over the stored `persistKey` state). The app now shows
every group open.

Wanted: a prop (for example `initialOpen: "all" | "current"`, default `"all"` to keep today's behaviour) so a menu can
start folded with only the current group revealed, with `persistKey` memory still honoured.

Done when: a spec mounts `UiNav` with `initialOpen="current"` and sees the current group open, the others closed, and a
user-opened group remembered through `persistKey`.
