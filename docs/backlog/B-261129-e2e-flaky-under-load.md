---
id: B-261129-e2e-flaky-under-load
status: todo
requested: 2026-11-29
area: tests
size: s
priority: 0
---

# Two e2e tests fail under machine load and pass alone

Seen in the `feat/worst-case-demo` gate on 2026-11-29 (second run, on a loaded machine), tests that the branch did
not touch:

- `e2e/list-toolbar.spec.ts`, the find group edges at 1280 px, dark: the "More" box measured 299 against 318.
- `e2e/native-dialog.spec.ts`, a focus assertion.

Both passed 18/18 with `--repeat-each=3` run alone, and the next full gate passed. Likely a layout or focus read taken
before fonts or the transition settle.

**Done when.** Each test waits on the condition it measures (fonts ready, the element's final box, focus event), not
on time, and passes 20 runs in a row with `--repeat-each=20` while another gate runs on the machine; or the cause is
named here if it is not the test.
