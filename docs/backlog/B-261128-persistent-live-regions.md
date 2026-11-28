---
id: B-261128-persistent-live-regions
status: todo
requested: 2026-11-28
area: components
priority: 0
size: s
---

# UiErrorSnack and UiBanner: keep the live region in the page

Found in the kit audit (R-2611282300-1053). Both insert the element that carries `role="alert"` / `aria-live`
together with its message (`v-if`). Several screen readers announce only changes inside a region that already
existed, so the first message can be missed. `UiToastHost` already keeps its regions mounted and fills them.

Done when:

- The live region is rendered always (empty when there is nothing to say) and only its content changes; visual
  output is unchanged.
- A Vitest test per component: the region exists before the message, and the message lands inside it.
- CHANGELOG entry (behaviour change for every consumer, no API change).
